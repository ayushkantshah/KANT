// Run only via scripts/test-preferences --shared on the interactive devkit.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {build} from '../extension/src/preferences/window.js';
const root = GLib.get_current_dir();
const config = GLib.get_user_config_dir();
if (GLib.getenv('GSETTINGS_BACKEND') !== 'keyfile' || !config.startsWith(root + '/.dev/tmp') ||
    !GLib.file_test(GLib.path_get_dirname(config) + '/interactive', GLib.FileTest.EXISTS))
    throw Error('No private devkit');
Adw.init();
const settings = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.kant'});
const w = new Adw.PreferencesWindow();
const ui = build(w, settings, {});
const key = 'label-size';
const previous = settings.get_user_value(key);
const slider = ui.widgets.get(key);
const expected = slider.get_value() === 18 ? 19 : 18;
const run = (...args) => {
    const p = Gio.Subprocess.new(['./scripts/settings', key, ...args], Gio.SubprocessFlags.STDOUT_PIPE);
    const [, output] = p.communicate_utf8(null, null);
    if (!p.get_successful())
        throw Error('Settings helper failed');
    return output.trim();
};
try {
    slider.set_value(expected);
    Gio.Settings.sync();
    if (Number(run()) !== expected)
        throw Error('Preferences to CLI failed');
    run('17');
    await new Promise(resolve => GLib.timeout_add(0, 700, () => {
        resolve();
        return GLib.SOURCE_REMOVE;
    }));
    if (slider.get_value() !== 17)
        throw Error('CLI to preferences failed');
    print('PASS shared private keyfile, GTK to CLI and CLI to GTK');
} finally {
    if (previous)
        settings.set_value(key, previous);
    else
        settings.reset(key);
    Gio.Settings.sync();
    w.close();
}
