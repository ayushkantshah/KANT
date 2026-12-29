import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';

function check(value, label) {
    if (!value)
        throw new Error(label);
}

function* cli(command, code = 0, pattern = '') {
    const p = Gio.Subprocess.new(['kant', command],
        Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE);
    let output;
    p.communicate_utf8_async(null, null, (proc, res) => {
        output = proc.communicate_utf8_finish(res)[1];
    });
    for (let i = 0; i < 100 && output === undefined; i++)
        yield 40;
    check(output !== undefined && p.get_exit_status() === code && output.includes(pattern),
        `kant ${command}: ${output}`);
}

export function* exerciseIntegration(uuid, idle, memory) {
    const id = 'kant@local';
    const ext = () => Main.extensionManager.lookup(id).stateObj;
    const e = ext();
    const a = e.activation;
    const h = e.launcher;
    const s = e.settings;
    const keys = h.bindings;
    const panel = () => Main.panel.statusArea[id]?.get_first_child();
    const state = expected => check(a.getState() === expected &&
        Main.modalCount === Number(expected !== 'CLOSED') &&
        !!h.grab === (expected !== 'CLOSED'), `Expected ${expected}, got ${a.getState()} modals=${Main.modalCount}`);
    const log = message => console.log('[Integration] ' + message);
    yield* idle('enabled cold');
    yield* cli('status', 0, 'CLOSED');
    yield* cli('invalid', 2);
    yield* cli('--help', 0, 'Usage');
    yield* cli('--version', 0, '1.0.0');
    const desktop = 'io.github.kant.Launcher.desktop';
    const app = Shell.AppSystem.get_default().lookup_app(desktop);
    check(app?.get_app_info().should_show(), 'Missing desktop entry');
    const theme = new St.IconTheme();
    check(theme.has_icon('io.github.kant.Launcher') && theme.has_icon('kant-symbolic'), 'Icon lookup');
    check(panel().get_first_child().gicon.get_file().equal(e.dir.get_child('icons').get_child('kant-symbolic.svg')), 'Panel icon');
    check(GLib.getenv('GSETTINGS_BACKEND') === 'keyfile' &&
        GLib.get_user_config_dir() === GLib.getenv('KANT_DEV_SESSION') + '/config_home', 'Disposable settings');
    const favorites = AppFavorites.getAppFavorites();
    check(!favorites.isFavorite(desktop), 'Unexpected favorite');
    favorites.addFavorite(desktop);
    check(favorites.getFavorites().filter(f => f.get_id() === desktop).length === 1, 'Pin');
    favorites.removeFavorite(desktop);
    check(!favorites.isFavorite(desktop), 'Unpin');
    const launch = () => app.get_app_info().launch([], global.create_app_launch_context(0, -1));
    launch();
    yield 1200;
    state('OPEN');
    memory('first open');
    check(!h.registryApps.some(item => item.get_id() === desktop) && !h.search.lookup.has(desktop), 'Recursive app');
    launch();
    yield 800;
    state('CLOSED');
    log('desktop entry, icons, favorites, activation');
    yield* cli('open');
    yield* cli('close');
    yield* cli('toggle');
    yield 1100;
    state('OPEN');
    yield* cli('close');
    yield 500;
    state('CLOSED');
    Main.overview.show();
    yield 700;
    check(Main.overview.visible && a.open(), 'Overview request');
    yield 1100;
    state('OPEN');
    check(!Main.overview.visible, 'Overview still present');
    a.close();
    yield 400;
    const grab = Main.pushModal(global.stage);
    const rejected = !a.open();
    Main.popModal(grab);
    check(rejected, 'Competing modal');
    log('CLI, rapid reversal, overview, modal rejection');
    s.set_string('panel-button-mode', 'hidden');
    check(!panel(), 'Hidden panel');
    s.set_string('panel-button-position', 'right');
    s.set_string('panel-button-mode', 'text');
    yield 200;
    check(panel().mapped && panel().label === 'KANT', 'Panel text');
    panel().emit('clicked', 1);
    yield 500;
    state('OPEN');
    s.set_boolean('panel-button-enabled', false);
    check(!panel() && h === e.launcher, 'Panel removal');
    for (const key of ['panel-button-position', 'panel-button-mode', 'panel-button-enabled'])
        s.reset(key);
    check(keys.actions.size === 1, 'Default shortcut');
    const originalBinding = keys.actions.keys().next().value;
    s.set_strv('rearrange-shortcut', ['F7']);
    check(keys.actions.has(originalBinding), 'Local F-key change replaced a global accelerator');
    s.reset('rearrange-shortcut');
    // Verify the modal lookup against Mutter's evdev space key without sending input.
    const mask = Clutter.ModifierType.MOD4_MASK | Clutter.ModifierType.MOD1_MASK;
    check(keys.actions.has(global.display.get_keybinding_action(65, mask)), 'Modal accelerator lookup');
    s.set_strv('toggle-shortcut', ['<Super>space', '<Super>k', '<Super>k']);
    check(keys.actions.size === 1, 'Conflict or duplicate');
    for (const [key, letter] of [['open', 'o'], ['close', 'c'], ['search', 's']])
        s.set_strv(key + '-shortcut', ['<Super><Alt>' + letter]);
    check(keys.actions.size === 4, 'Runtime binding change');
    const invoke = action => check(keys.dispatch([...keys.actions].find(([, v]) => v === action)[0]), action);
    invoke('close');
    yield 400;
    invoke('open');
    yield 500;
    invoke('search');
    check(h.search.text.has_key_focus(), 'Focus search');
    h.search.entry.set_text('test');
    yield 200;
    check(h.search.active, 'Search');
    invoke('toggle');
    yield 400;
    state('CLOSED');
    invoke('search');
    yield 500;
    check(h.search.text.has_key_focus(), 'Direct search');
    s.set_boolean('keyboard-shortcut-enabled', false);
    check(!keys.actions.size, 'Unbind');
    for (const key of ['toggle', 'open', 'close', 'search'])
        s.reset(key + '-shortcut');
    s.reset('keyboard-shortcut-enabled');
    a.close();
    yield 400;
    log('panel and shortcut handlers');
    s.set_boolean('hot-corner-enabled', true);
    for (const pos of ['top-left', 'top-right', 'bottom-right', 'bottom-left'])
        s.set_string('hot-corner-position', pos);
    const c = e.corners;
    check(c.barriers.length === 2, 'Expected two bottom barriers');
    s.set_boolean('touchpad-gestures-enabled', true);
    const [x1, y1] = global.get_pointer();
    const corner = {x1, y1, m: a.monitor()};
    const hit = () => c.hit(c.barriers[0], corner);
    hit();
    check(c.timer, 'Corner timer');
    c.leave(c.barriers[0]);
    yield 300;
    state('CLOSED');
    hit();
    yield 800;
    state('OPEN');
    hit();
    check(!c.timer, 'Corner latch');
    s.reset('hot-corner-enabled');
    check(!c.barriers.length, 'Barrier cleanup');
    const step = (phase, scale = 1) => h.pinch.step(Clutter.TouchpadGesturePhase[phase], 4, scale);
    check(step('BEGIN'), 'Pinch begin');
    step('UPDATE', 1.5);
    check(h.grid.content.opacity < 150, 'Pinch progress');
    step('UPDATE', 1.1);
    step('END');
    yield 400;
    state('OPEN');
    step('BEGIN');
    step('UPDATE', 1.7);
    step('CANCEL');
    yield 400;
    state('OPEN');
    step('BEGIN');
    step('UPDATE', 1.5);
    step('END');
    yield 400;
    state('CLOSED');
    s.reset('touchpad-gestures-enabled');
    log('corner callbacks and pinch transitions');
    a.open();
    yield 500;
    const folder = h.folders.create('Test', h.apps.slice(0, 2).map(item => item.get_id()));
    h.organised(folder);
    h.item(folder);
    yield 350;
    check(h.panel, 'Folder');
    a.toggle();
    yield 400;
    state('CLOSED');
    a.toggle();
    yield 500;
    h.drag.press(1, 90, 90, true);
    check(h.drag.ctx, 'Drag');
    a.toggle();
    yield 450;
    check(!h.drag.ctx && !h.panel, 'Drag cleanup');
    state('CLOSED');
    for (const policy of ['primary', 'focused', 'pointer']) {
        s.set_string('monitor-policy', policy);
        check(a.monitor() === Main.layoutManager.primaryMonitor, 'Single monitor selection');
    }
    // Exercise runtime changes in the disposable session only.
    const order = JSON.stringify(h.folders.data);
    const catalog = h.registryApps;
    s.set_int('label-size', 15);
    check(!h.changeTimer, 'Settings scheduled work while closed');
    a.open();
    check(h.registryApps === catalog, 'Layout change re-enumerated applications');
    yield 70;
    for (let value = 32; value <= 192; value++)
        s.set_int('icon-size', value);
    for (const key of ['grid-columns', 'grid-rows', 'margin-side', 'margin-top', 'margin-bottom',
        'row-gap', 'column-gap'])
        s.set_int(key, s.settings_schema.get_key(key).get_range().recursiveUnpack()[1][1]);
    s.set_boolean('custom-grid', true);
    s.set_boolean('show-labels', false);
    s.set_int('blur-radius', 0);
    s.set_double('tint-opacity', 0);
    yield 650;
    state('OPEN');
    check(!h.grid.buttons[0].get_child().get_last_child().visible, 'Live label visibility');
    check(h.grid.spec.icon > 0 && h.grid.spec.capacity > 0, 'Custom grid');
    h.drag.press(1, 50, 50, true);
    s.set_boolean('layout-locked', true);
    check(!h.drag.ctx, 'Lock while dragging');
    s.set_double('tint-opacity', 1);
    s.set_boolean('search-bar-visible', false);
    yield 300;
    check(!h.search.entry.visible && h.search.type, 'On demand search');
    a.search();
    h.search.entry.set_text('test');
    yield 250;
    s.set_boolean('search-enabled', false);
    yield 300;
    check(!h.search.active && !h.search.entry.visible, 'Disable during search');
    a.close();
    yield 400;
    s.reset('label-size');
    for (const key of ['opening-duration','closing-duration','background-open-duration','background-close-duration'])
        s.set_int(key, 0);
    a.open();
    state('OPEN');
    a.close();
    state('CLOSED');
    for (const key of s.settings_schema.list_keys())
        s.reset(key);
    check(order === JSON.stringify(h.folders.data), 'Settings altered organisation');
    const previous = s.get_strv('toggle-shortcut')[0];
    s.set_strv('toggle-shortcut', ['<Super>space']);
    yield 300;
    check(s.get_strv('toggle-shortcut')[0] === previous, 'Shortcut rollback');
    log('Phase 9 live grid, search, blur, layout lock, reset and shortcut rollback');
    s.set_boolean('animations-enabled', false);
    a.toggle();
    state('OPEN');
    a.toggle();
    state('CLOSED');
    s.reset('animations-enabled');
    for (let i = 1; i <= 100; i++) {
        check(a.toggle(), 'Toggle ' + i);
        yield i % 2 ? 410 : 360;
        state(i % 2 ? 'OPEN' : 'CLOSED');
        if (i % 25 === 0)
            memory('toggle ' + i);
    }
    yield* idle('enabled warm');
    a.open();
    yield 500;
    yield* idle('active');
    global.settings.set_strv('enabled-extensions', [uuid]);
    yield 800;
    yield* cli('status', 3, 'Disabled');
    check(!panel() && !keys.actions.size && !h.grab && !Main.modalCount, 'Disable cleanup');
    global.settings.set_strv('enabled-extensions', [uuid, id]);
    yield 900;
    yield* cli('status', 0, 'CLOSED');
    check(ext().launcher.bindings.actions.size === 1, 'Re-enable');
    log('100 toggles, disable, re-enable');
}

// Only run in a disposable test keyfile. Walk mapped actors without patching Dock.
export function* exerciseDock(uuid) {
    const id = 'io.github.kant.Launcher.desktop';
    const dock = 'ubuntu-dock@ubuntu.com';
    check(GLib.getenv('GSETTINGS_BACKEND') === 'keyfile' &&
        GLib.get_user_config_dir() === GLib.getenv('KANT_DEV_SESSION') + '/config_home' &&
        GLib.getenv('KANT_RESULT'), 'Private test session required');
    const s = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.dash-to-dock'});
    // GIO_USE_VFS=local has no trash:// backend. Set initial geometry
    // before loading Dock to avoid racing its startup allocation.
    s.set_boolean('show-trash', false);
    s.set_boolean('dock-fixed', true);
    const a = Main.extensionManager.lookup('kant@local').stateObj.activation;
    const favorites = AppFavorites.getAppFavorites();
    favorites.addFavorite(id);
    const icons = actor => {
        if (!actor.mapped)
            return [];
        if (actor.app?.get_id?.() === id && typeof actor.activate === 'function')
            return [actor];
        return actor.get_children().flatMap(icons);
    };
    for (const pos of ['LEFT', 'RIGHT', 'BOTTOM']) {
        s.set_string('dock-position', pos);
        global.settings.set_strv('enabled-extensions', [uuid, 'kant@local', dock]);
        yield 1700;
        check(Main.extensionManager.lookup(dock)?.state === 1, 'Ubuntu Dock unavailable');
        const found = icons(Main.uiGroup);
        check(found.length === 1, pos + ' icon count ' + found.length);
        found[0].activate(1);
        yield 1100;
        check(a.getState() === 'OPEN' && Main.modalCount === 1, pos + ' activation');
        a.close();
        yield 600;
        console.log('[Dock] ' + pos + ' activation passed');
        if (pos !== 'BOTTOM') {
            global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
            yield 800;
        }
    }
    s.set_boolean('dock-fixed', false);
    s.set_boolean('autohide', true);
    yield 900;
    check(a.open(), 'Auto-hide');
    yield 600;
    check(a.isOpen() && s.get_boolean('autohide'), 'Auto-hide preference');
    a.close();
    yield 600;
    favorites.removeFavorite(id);
    yield 700;
    check(!favorites.isFavorite(id) && !icons(Main.uiGroup).length, 'Dock unpin');
}
