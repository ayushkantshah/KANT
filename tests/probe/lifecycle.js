import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

function check(ok, label) {
    if (!ok)
        throw Error(label);
}

function* preferences() {
    const command = Gio.Subprocess.new(['kant','prefs'], Gio.SubprocessFlags.NONE);
    for (let i = 0; i < 50; i++) {
        yield 100;
        const reply = Gio.DBus.session.call_sync('org.freedesktop.DBus', '/org/freedesktop/DBus',
            'org.freedesktop.DBus', 'NameHasOwner', new GLib.Variant('(s)', ['io.github.kant.Preferences']),
            null, 0, 1000, null);
        if (reply.deepUnpack()[0])
            return;
    }
    throw Error('Preferences did not register ' + command.get_identifier());
}

export function* lifecycle(uuid) {
    const id = 'kant@local';
    const extension = () => Main.extensionManager.lookup(id).stateObj;
    const monitors = Main.layoutManager.monitors;
    check(GLib.getenv('KANT_HEADLESS') === '1' && monitors.length === 2, 'Two virtual monitors required');
    const first = extension().launcher;
    const apps = first.registry.list();
    const ids = new Set(apps.map(a => a.get_id()));
    check(ids.size === apps.length, 'Duplicate app ID');
    for (const key of ['unicode','snap_test','org.example.Flatpak','duplicate','long'])
        check(ids.has('qa-' + key + '.desktop'), key);
    for (const key of ['hidden','nodisplay','missing'])
        check(!ids.has('qa-' + key + '.desktop'), key);
    let rejected = false;
    try {
        first.registry.activate('qa-missing.desktop');
    } catch {
        rejected = true;
    }
    check(rejected, 'Activation failure');
    const counts = {system: 0, flatpak: 0, snap: 0, fixture: 0};
    for (const app of apps) {
        const path = app.get_app_info().get_filename() ?? '';
        if (path.includes('/snapd/'))
            counts.snap++;
        else if (path.includes('/flatpak/'))
            counts.flatpak++;
        else if (path.startsWith('/usr/share/'))
            counts.system++;
        else
            counts.fixture++;
    }
    console.log('QA registry', apps.length, JSON.stringify(counts));
    for (const monitor of monitors) {
        first.open(monitor);
        yield 450;
        check(first.root.x === monitor.x && first.root.y === monitor.y &&
            first.root.width === monitor.width && first.root.height === monitor.height, 'Monitor coverage');
        first.release();
        console.log('QA monitor', monitor.x, monitor.y, monitor.width, monitor.height);
    }
    // Exercise only this launcher's callbacks. Never emit session signals
    // to unrelated Shell listeners or call the host login manager.
    const watch = first.watch.bind(first);
    const hooks = new Map();
    first.watch = (obj, signal, fn) => {
        hooks.set(signal, fn);
        watch(obj, signal, fn);
    };
    for (const signal of ['active-workspace-changed','locked-changed','prepare-for-sleep','monitors-changed']) {
        hooks.clear();
        first.open();
        yield 150;
        check(first.grab && hooks.has(signal), 'Missing hook ' + signal);
        hooks.get(signal)();
        check(!first.grab && !first.root?.visible && !first.glass.source && !first.glass.layers &&
            !first.signals.length && !Main.modalCount, 'Interrupted ' + signal);
    }
    const session = first.session;
    first.session = {Active: true, connect: () => 1, disconnect: () => {}};
    first.open();
    yield 250;
    first.session.Active = false;
    hooks.get('g-properties-changed')();
    first.open();
    check(!first.grab && !first.glass.source && !Main.modalCount, 'Inactive session');
    first.session.Active = true;
    first.open();
    hooks.get('g-signal')(null, null, 'Lock');
    check(!first.grab && !first.glass.source, 'Simulated lock');
    first.session = session;
    delete first.watch;
    hooks.clear();
    console.log('QA simulated session, lock, workspace, sleep and monitor interruptions');
    const prepare = first.glass.prepare.bind(first.glass);
    first.glass.prepare = (...args) => {
        prepare(...args);
        throw Error('QA injected preparation failure');
    };
    first.open();
    delete first.glass.prepare;
    check(!first.root && !first.grab && !first.glass.source && !first.glass.layers &&
        !Main.modalCount, 'Preparation failure cleanup');
    const s = first.settings;
    for (const high of [true, false]) {
        s.set_int('blur-radius', high ? 100 : 0);
        s.set_double('brightness', high ? 1 : 0.1);
        s.set_double('tint-opacity', high ? 1 : 0);
        s.set_string('tint-color', high ? '#ffcc33' : '#102040');
        s.set_boolean('reduced-motion', high);
        s.set_double('animation-speed', high ? 4 : 0.25);
        s.set_int('opening-duration', high ? 1500 : 1);
        first.open();
        yield 1300;
        check(first.state === 'OPEN' && first.glass.layers, 'Appearance bounds');
        s.set_boolean('animations-enabled', false);
        first.release();
        s.reset('animations-enabled');
    }
    for (const key of ['blur-radius','brightness','tint-opacity','tint-color','reduced-motion',
        'opening-duration','animation-speed'])
        s.reset(key);
    for (const mode of ['immediate','closing','search','folder','drag','preferences']) {
        const e = extension();
        const h = e.launcher;
        const service = e.service;
        if (mode === 'preferences') {
            yield* preferences();
        } else {
            h.open();
            if (mode !== 'immediate')
                yield 500;
            if (mode === 'search') {
                h.search.focus();
                yield 100;
                h.search.entry.set_text('zzz');
                yield 200;
                check(h.search.active, 'Search');
            } else if (mode === 'folder') {
                const key = h.folders.create('परीक्षण 🧭', h.apps.slice(0,3).map(a => a.get_id()));
                h.organised(key);
                yield 250;
                h.item(key);
                yield 400;
                check(h.panel?.id === key, 'Folder');
            } else if (mode === 'drag') {
                h.drag.press(3,0,0,true);
                h.drag.keyboardSlot(5);
                check(h.drag.ctx, 'Drag');
            } else if (mode === 'closing') {
                h.close();
            }
        }
        global.settings.set_strv('enabled-extensions', [uuid]);
        yield 450;
        check(h.destroyed && !h.root && !h.grab && !Main.modalCount && !h.signals.length &&
            !h.timer && !h.changeTimer && !h.glass.source && !h.glass.layers && !h.glass.paint &&
            !h.drag.ctx && !h.drag.flight && !service.owner && !service.object && !h.bindings.actions.size &&
            !Main.panel.statusArea[id] && !Main.uiGroup.get_children().some(a => a.name === 'kant-launcher'),
        'Cleanup ' + mode);
        if (mode === 'preferences')
            Gio.DBus.session.call('io.github.kant.Preferences','/io/github/kant/Preferences',
                'io.github.kant.Preferences','Close',null,null,Gio.DBusCallFlags.NO_AUTO_START,1000,null,null);
        global.settings.set_strv('enabled-extensions', [uuid,id]);
        yield 500;
        const fresh = extension().launcher;
        fresh.open();
        yield 550;
        check(fresh.state === 'OPEN' && Main.modalCount === 1 && extension().service.object &&
            Main.uiGroup.get_children().filter(a => a.name === 'kant-launcher').length === 1, 'Re-enable ' + mode);
        fresh.release();
        console.log('QA interrupted', mode);
    }
}
