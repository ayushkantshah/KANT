"""Measure only the two bus owners on the interactive private bus."""
import os
from pathlib import Path
import subprocess
import sys
import time
from gi.repository import Gio

root = Path(__file__).resolve().parents[1]
base, = (root / '.dev').glob('tmp*/interactive')
address = (base.parent / 'bus').read_text().strip()
assert address.startswith('unix:') and ';' not in address
bus = Gio.DBusConnection.new_for_address_sync(address,
    Gio.DBusConnectionFlags.AUTHENTICATION_CLIENT | Gio.DBusConnectionFlags.MESSAGE_BUS_CONNECTION,
    None, None)
dbus = Gio.DBusProxy.new_sync(bus, 0, None, 'org.freedesktop.DBus',
    '/org/freedesktop/DBus', 'org.freedesktop.DBus', None)
name = 'io.github.kant.Preferences'
service = 'org.gnome.Shell.Extensions'
shell = 'org.gnome.Shell'
def sample(label):
    print(label, end=' ')
    for ident in [shell, service]:
        if not dbus.NameHasOwner('(s)', ident):
            print(ident, 'exited', end=' ')
            continue
        pid = dbus.GetConnectionUnixProcessID('(s)', ident)
        stats = Path(f'/proc/{pid}/smaps_rollup').read_text().splitlines()
        print(pid, *(f'{l.split()[0]}{int(l.split()[1])/1024:.2f}' for l in stats
                     if l.startswith(('Pss:', 'Rss:', 'Private_Dirty:'))), end=' ')
    print(flush=True)
def wait(active):
    for _ in range(100):
        if dbus.NameHasOwner('(s)', name) == active:
            return
        time.sleep(.05)
    raise RuntimeError('Window state timeout')
wait(False)
sample('initial')
cycles = int(sys.argv[1]) if len(sys.argv) > 1 else 30
for i in range(1, cycles + 1):
    subprocess.run([root/'bin/kant','prefs'],check=True)
    wait(True)
    time.sleep(.65)
    if i <= 5 or i % 5 == 0 or i == cycles:
        sample(f'open {i}')
    bus.call_sync(name, '/io/github/kant/Preferences', name, 'Close', None, None, 0, 3000, None)
    wait(False)
    time.sleep(.18)
    if i <= 5 or i % 5 == 0 or i == cycles:
        sample(f'closed {i}')
# Release the measuring client as well. GNOME tracks active D-Bus senders.
bus.close_sync(None)
time.sleep(5)
bus = Gio.DBusConnection.new_for_address_sync(address,
    Gio.DBusConnectionFlags.AUTHENTICATION_CLIENT | Gio.DBusConnectionFlags.MESSAGE_BUS_CONNECTION,
    None, None)
dbus = Gio.DBusProxy.new_sync(bus, 0, None, 'org.freedesktop.DBus',
    '/org/freedesktop/DBus', 'org.freedesktop.DBus', None)
sample('settled')
