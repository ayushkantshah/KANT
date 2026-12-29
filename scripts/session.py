#!/usr/bin/python3
"""Run a disposable GNOME 50 session. All signals target our own process group."""
import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile

from gi.repository import Gio, GLib, GLibUnix

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'extension'
DEV = ROOT / '.dev'


HEADLESS = os.getenv("KANT_HEADLESS") == "1"


def install_zip(base, env, test):
    # All user paths point into a fresh temporary directory before invoking
    # the stock installer. No dev launcher, desktop entry or theme is linked.
    from zipfile import ZipFile
    import shutil

    archive = ROOT / 'dist/kant@local.shell-extension.zip'
    env.update(HOME=str(base), PATH='/usr/bin:/bin')
    env.pop('KANT_DEV_SESSION', None)
    extensions = base / 'data_home/gnome-shell/extensions'
    installed = extensions / 'kant@local'
    if extensions.exists() or Path(env['XDG_DATA_HOME']) != base / 'data_home':
        raise RuntimeError('Expected empty private extension directory')
    subprocess.run(['dbus-run-session', '--', 'gnome-extensions', 'install', '--print-uuid', archive],
                   env=env, check=True)
    with ZipFile(archive) as bundle:
        for name in bundle.namelist():
            file = installed / name
            if file.is_symlink() or file.resolve() != file or file.read_bytes() != bundle.read(name):
                raise RuntimeError(f'Incorrect installation of {name}')
    if not (installed / 'schemas/gschemas.compiled').is_file():
        raise RuntimeError('The installer did not compile the schema')
    print(f'[ZIP] Clean install verified in {installed}', flush=True)
    if not test:
        return
    # Let GNOME watch this private directory before the app discovery test.
    (base / 'data_home/applications').mkdir(exist_ok=True)
    env['KANT_RESULT'] = str(base / 'result')
    probe = extensions / 'kant-test@local'
    probe.mkdir()
    shutil.copyfile(ROOT / 'tests/probe/metadata.json', probe / 'metadata.json')
    shutil.copyfile(ROOT / 'tests/zip.js', probe / 'extension.js')


def prepare(base, test, from_zip=False):
    env = os.environ.copy()
    display = Path(env.get('WAYLAND_DISPLAY', 'wayland-0'))
    socket = Path(env['XDG_RUNTIME_DIR']) / display
    if not HEADLESS and not socket.is_socket():
        sys.exit(f'Wayland socket unavailable: {socket}')
    for key in list(env):
        if key.startswith(('DBUS_', 'GNOME_SHELL_', 'DCONF_', 'GSETTINGS_')) or key in (
                'DISPLAY', 'WAYLAND_SOCKET', 'SESSION_MANAGER', 'XDG_SESSION_ID',
                'XDG_SESSION_PATH', 'XDG_SEAT_PATH', 'NOTIFY_SOCKET', 'INVOCATION_ID'):
            env.pop(key)
    env.setdefault('PIPEWIRE_RUNTIME_DIR', env['XDG_RUNTIME_DIR'])
    env['XDG_RUNTIME_DIR'] = str(base)
    for name in ('CONFIG_HOME', 'DATA_HOME', 'CACHE_HOME', 'STATE_HOME'):
        directory = base / name.lower()
        directory.mkdir(mode=0o700)
        env['XDG_' + name] = str(directory)
    env.update(WAYLAND_DISPLAY=str(socket), GSETTINGS_BACKEND='keyfile',
               XDG_CURRENT_DESKTOP='GNOME', XDG_SESSION_DESKTOP='gnome',
               GIO_USE_VFS='local', NO_AT_BRIDGE='1')
    if HEADLESS:
        env.pop('WAYLAND_DISPLAY', None)
        env.pop('PIPEWIRE_RUNTIME_DIR', None)
        env['HOME'] = str(base)
        env['GDK_BACKEND'] = 'wayland'
    # Share a directory, not a file symlink. GLib replaces the keyfile atomically.
    if not test and not from_zip:
        store = DEV / 'config/glib-2.0'
        store.mkdir(parents=True, exist_ok=True, mode=0o700)
        (base / 'config_home/glib-2.0').symlink_to(store, target_is_directory=True)
    if not from_zip and (not test or env.get('KANT_FOLDER_RUN') in ('seed', 'verify') or env.get('KANT_DRAG_RUN')):
        kind = 'drag-test' if env.get('KANT_DRAG_RUN') else 'folder-test'
        store = DEV / (kind if test else 'config') / 'kant'
        store.mkdir(parents=True, exist_ok=True, mode=0o700)
        if test and env.get('KANT_FOLDER_RUN') == 'seed':
            (store / 'folders.json~').unlink(missing_ok=True)
            (store / 'folders.json').write_text('{invalid test document')
        if test and env.get('KANT_DRAG_RUN') == 'seed':
            (store / 'folders.json').write_text(json.dumps(dict(version=1, folders=[], order=[])))
        (base / 'config_home/kant').symlink_to(store, target_is_directory=True)
    if from_zip:
        install_zip(base, env, test)
        enabled = ['kant-test@local' if test else 'kant@local']
    else:
        enabled = link_development_files(base, env, test)
    for key, value in [('enabled-extensions', repr(enabled)),
                       ('disable-user-extensions', 'false'),
                       ('welcome-dialog-last-shown-version', "'50.0'")]:
        subprocess.run(['gsettings', 'set', 'org.gnome.shell', key, value],
                       env=env, check=True)
    # Ubuntu can ship GNOME defaults pointing to uninstalled Adwaita images.
    # Seed only this new private keyfile, never the host desktop.
    backgrounds = Gio.SettingsSchemaSource.get_default().lookup('org.gnome.desktop.background', True)
    for key, filename in [('picture-uri', 'warty-final-ubuntu.png'),
                          ('picture-uri-dark', 'ubuntu-wallpaper-d.png')]:
        stock = Path('/usr/share/backgrounds') / filename
        if backgrounds and stock.is_file():
            command = ['gsettings', 'get', 'org.gnome.desktop.background', key]
            uri = subprocess.check_output(command, env=env, text=True).strip().strip("'")
            if uri.startswith('file:') and not Gio.File.new_for_uri(uri).query_exists(None):
                subprocess.run(['gsettings', 'set', 'org.gnome.desktop.background', key,
                                stock.as_uri()], env=env, check=True)
    return env


def link_development_files(base, env, test):
    env.update(KANT_DEV_SESSION=str(base), PATH=str(ROOT / 'bin') + ':' + env['PATH'])
    fixtures = base / 'data_home/applications'
    fixtures.mkdir()
    desktop = 'io.github.kant.Launcher.desktop'
    (fixtures / desktop).symlink_to(ROOT / 'data' / desktop)
    for size, icon in [('scalable', 'io.github.kant.Launcher.svg'), ('symbolic', 'kant-symbolic.svg')]:
        icons = base / 'data_home/icons/hicolor' / size / 'apps'
        icons.mkdir(parents=True)
        (icons / icon).symlink_to(SOURCE / 'icons' / icon)
    extensions = base / 'data_home/gnome-shell/extensions'
    extensions.mkdir(parents=True)
    enabled = ['kant@local']
    (extensions / enabled[0]).symlink_to(SOURCE)
    if test:
        # Measure the same Shell before the probe enables KANT.
        enabled = ['kant-test@local']
        (extensions / enabled[0]).symlink_to(ROOT / 'tests/probe')
        env['KANT_RESULT'] = str(base / 'result')
        env['KANT_HZ'] = str(os.sysconf('SC_CLK_TCK'))
        if HEADLESS and env.get('KANT_LIFECYCLE'):
            for key, name in [('unicode', 'हिन्दी 🧭 & +'), ('snap_test', 'Same'),
                              ('org.example.Flatpak', 'Same'), ('duplicate', 'Same'),
                              ('long', 'Long' * 100), ('hidden', 'Hidden'),
                              ('nodisplay', 'Invisible'), ('missing', 'Missing')]:
                extra = {'hidden': 'Hidden=true', 'nodisplay': 'NoDisplay=true'}.get(key, '')
                executable = '/nonexistent/kant-test' if key == 'missing' else '/usr/bin/true'
                (fixtures / f'qa-{key}.desktop').write_text(
                    f'[Desktop Entry]\nType=Application\nName={name}\nExec={executable}\n'
                    f'Icon=kant-missing-icon\n{extra}\n')
        for i in range(40):
            (fixtures / f'kant-probe-{i}.desktop').write_text(
                '[Desktop Entry]\nType=Application\n'
                f'Name=ZZZ KANT test {i} long application label\n'
                f'Exec=/usr/bin/touch {base}/activated\n'
                'Icon=kant-missing-icon\n'
                + ('NoDisplay=true\n' if i == 39 else ''))
    return enabled


class Session:
    def __init__(self, base, args):
        self.loop = GLib.MainLoop()
        self.args = args
        self.env = prepare(base, args.test, args.from_zip)
        self.base = base
        self.child = None
        self.restart = False
        self.stopping = False
        self.pending = 0
        self.force = 0
        self.status = 1
        self.monitors = []
        for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
            GLibUnix.signal_add(GLib.PRIORITY_DEFAULT, sig, self.stop)
        if not args.test:
            (base / 'interactive').touch()
            self.monitor(base, self.control)
        if args.watch:
            for path in ('extension', 'extension/src/integration', 'extension/src/config',
                         'extension/src/preferences', 'extension/src/icons', 'data', 'extension/icons', 'bin'):
                self.monitor(ROOT / path, self.changed)
            self.monitor(SOURCE / 'src', self.changed)
            self.monitor(SOURCE / 'schemas', self.changed)
        if args.test:
            self.monitor(base, self.result)
            GLib.timeout_add_seconds(600 if HEADLESS else 210, self.timeout)
        if HEADLESS:
            GLib.timeout_add_seconds(5, self.memory_guard)

    def memory_guard(self):
        for line in Path('/proc/meminfo').read_text().splitlines():
            if line.startswith('MemAvailable:'):
                available = int(line.split()[1]) // 1024
                print(f'[QA] available {available} MiB', flush=True)
                if available < 1024:
                    print('[QA] Low memory, stopping private Shell', flush=True)
                    self.stop()
                    self.status = 1
                    return GLib.SOURCE_REMOVE
                break
        return GLib.SOURCE_CONTINUE

    def monitor(self, path, callback):
        monitor = Gio.File.new_for_path(str(path)).monitor_directory(
            Gio.FileMonitorFlags.WATCH_MOVES, None)
        monitor.connect('changed', callback)
        self.monitors.append(monitor)

    def control(self, monitor, file, other, event):
        if file.get_basename() == 'stop':
            self.stop()

    def changed(self, monitor, file, other, event):
        if self.stopping:
            return
        if any(f and (f.get_basename() == 'kant' or
                      f.get_basename().endswith(('.js', '.json', '.css', '.xml', '.desktop', '.svg')))
               for f in (file, other)):
            if self.pending:
                GLib.source_remove(self.pending)
            self.pending = GLib.timeout_add(400, self.reload)

    def reload(self):
        self.pending = 0
        if self.child:
            print('[KANT] Source changed. Restarting nested Shell.', flush=True)
            self.restart = True
            self.terminate()
        else:
            self.start()

    def result(self, monitor, file, other, event):
        path = Path(self.env['KANT_RESULT'])
        if path.is_file() and self.child and not self.force:
            message = path.read_text()
            print('[KANT]', message, flush=True)
            self.status = int(message != 'PASS')
            self.terminate()

    def timeout(self):
        print('[KANT] Test timed out. Check .dev/latest.log.', flush=True)
        self.terminate()

    def stop(self):
        # Stop also wins if a watched edit already started termination.
        self.stopping = True
        if self.pending:
            GLib.source_remove(self.pending)
            self.pending = 0
        self.restart = False
        self.status = 0
        if self.child:
            self.terminate()
        else:
            self.loop.quit()
        return GLib.SOURCE_CONTINUE

    def terminate(self):
        if not self.force:
            # Let Shell close the devkit before dbus-run-session exits.
            # Only inspect direct children of our own session leader.
            leader = self.child.pid
            children = Path(f'/proc/{leader}/task/{leader}/children')
            try:
                for pid in map(int, children.read_text().split()):
                    with os.fdopen(os.pidfd_open(pid), 'rb', buffering=0) as handle:
                        if (os.getpgid(pid) == leader and
                                Path(f'/proc/{pid}/comm').read_text().strip() == 'gnome-shell'):
                            signal.pidfd_send_signal(handle.fileno(), signal.SIGTERM)
                            break
                else:
                    self.send(signal.SIGTERM)
            except OSError:
                self.send(signal.SIGTERM)
            self.force = GLib.timeout_add_seconds(5, self.kill)

    def send(self, sig):
        try:
            os.killpg(self.child.pid, sig)
        except ProcessLookupError:
            pass

    def kill(self):
        self.force = 0
        self.send(signal.SIGKILL)

    def exited(self, pid, status):
        (self.base / "bus").unlink(missing_ok=True)
        self.child.returncode = os.waitstatus_to_exitcode(status)
        if self.force:
            GLib.source_remove(self.force)
            self.force = 0
        else:
            print(f'[KANT] Nested session exited ({self.child.returncode})', flush=True)
            if not self.args.test:
                self.status = int(self.child.returncode != 0)
        self.child = None
        if self.restart:
            self.restart = False
            self.start()
        elif not (self.args.watch and self.status):
            self.loop.quit()
        else:
            print('[KANT] Waiting for a source change. Ctrl+C to stop.', flush=True)

    def start(self):
        if not self.args.from_zip:
            subprocess.run(['glib-compile-schemas', '--strict', SOURCE / 'schemas'], check=True)
        # Never inherit a prior Shell's crash marker or Wayland sockets.
        self.env['XDG_RUNTIME_DIR'] = tempfile.mkdtemp(dir=self.base, prefix='run-')
        print('[KANT] Starting isolated Shell. Ctrl+C to stop.', flush=True)
        command = 'exec gnome-shell --devkit --wayland'
        if HEADLESS:
            command = 'exec gnome-shell --headless --wayland --virtual-monitor 1366x768'
            if self.env.get('KANT_DUAL') == '1':
                command += ' --virtual-monitor 768x1024'
        self.child = subprocess.Popen(
            ['dbus-run-session', '--', '/bin/sh', '-ec',
             'umask 077; echo "$DBUS_SESSION_BUS_ADDRESS" > "$1/bus"; '
             'dbus-update-activation-environment WAYLAND_DISPLAY=wayland-0; '
             + command, 'kant-session', str(self.base)],
            env=self.env, start_new_session=True)
        GLib.child_watch_add(GLib.PRIORITY_DEFAULT, self.child.pid, self.exited)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--watch', action='store_true', help='restart on source edits')
    group.add_argument('--test', action='store_true', help='run the nested smoke test')
    group.add_argument('--test-zip', action='store_true', help='install the distribution ZIP in a fresh private profile')
    group.add_argument('--zip', action='store_true', help='try the installed ZIP interactively without a probe')
    args = parser.parse_args()
    args.from_zip = args.test_zip or args.zip
    if args.test_zip:
        args.test = True
    metadata = json.loads((SOURCE / 'metadata.json').read_text())
    if metadata['uuid'] != 'kant@local' or metadata['shell-version'] != ['50']:
        sys.exit('Expected kant@local for GNOME 50')
    version = subprocess.check_output(['gnome-shell', '--version'], text=True)
    if version.split()[-1].split('.')[0] != '50':
        sys.exit(f'Expected GNOME Shell 50, found {version.strip()}')
    DEV.mkdir(mode=0o700, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DEV) as directory:
        session = Session(Path(directory), args)
        session.start()
        session.loop.run()
        return session.status


if __name__ == '__main__':
    sys.exit(main())
