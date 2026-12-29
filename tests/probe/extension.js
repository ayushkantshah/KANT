import {lifecycle} from './lifecycle.js';
import {exerciseDock, exerciseIntegration} from './integration.js';
import {exerciseSearch} from './search.js';
import {exerciseDrag} from './drag.js';
import {exerciseFolders} from './folders.js';
import {stress} from './motion.js';
import {compare, graphics} from './glass.js';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const id = 'kant@local';
const result = GLib.getenv('KANT_RESULT');
const base = result ? GLib.path_get_dirname(result) : null;
const log = message => console.log(`[KANT test] ${message}`);
const read = path => new TextDecoder().decode(GLib.file_get_contents(path)[1]);

function check(condition, message) {
    if (!condition)
        throw new Error(message);
}

function memory(label) {
    const stats = read('/proc/self/smaps_rollup');
    const mib = name => (Number(stats.match(new RegExp('^' + name + ':\\s+(\\d+)', 'm'))[1]) / 1024).toFixed(2);
    log(`${label}: PSS ${mib('Pss')} MiB, RSS ${mib('Rss')} MiB, DRM ${graphics()} MiB`);
}

function ticks() {
    const fields = read('/proc/self/stat').split(' ');
    return Number(fields[13]) + Number(fields[14]);
}

function* idle(label) {
    const start = GLib.get_monotonic_time();
    const before = ticks();
    yield 5000;
    const seconds = (GLib.get_monotonic_time() - start) / 1e6;
    log(`${label}: ${(100 * (ticks() - before) / Number(GLib.getenv('KANT_HZ')) / seconds).toFixed(2)}% of one CPU over ${seconds.toFixed(2)}s`);
    memory(label);
}

function* exercise(uuid) {
    while (Main.layoutManager._startingUp)
        yield 200;
    Main.overview.hide();
    const glassOnly = GLib.getenv('KANT_GLASS_ONLY') === '1';
    const quick = GLib.getenv('KANT_DOCK_RUN') || glassOnly || GLib.getenv('KANT_SEARCH_RUN') || GLib.getenv('KANT_DRAG_RUN') || GLib.getenv('KANT_FOLDER_RUN') === 'seed' || GLib.getenv('KANT_MOTION_QUICK');
    yield quick ? 800 : 4500;
    check(!Main.panel.statusArea[id], 'Baseline already includes KANT');
    if (!quick)
        yield* idle('disabled');
    global.settings.set_strv('enabled-extensions', [uuid, id]);
    yield 900;
    const kant = Main.extensionManager.lookup(id).stateObj.launcher;
    if (GLib.getenv('KANT_FROSTED') === '0')
        kant.settings.set_string('icon-style', 'original');
    const panel = Main.panel.statusArea[id].get_first_child();
    check(panel.mapped && panel.accessible_name.startsWith('KANT'), 'Panel missing');
    if (GLib.getenv('KANT_LIFECYCLE')) {
        yield* lifecycle(uuid);
        return;
    }
    if (GLib.getenv('KANT_DOCK_RUN')) {
        yield* exerciseDock(uuid);
        return;
    }
    if (GLib.getenv('KANT_INTEGRATION_RUN')) {
        yield* exerciseIntegration(uuid, idle, memory);
        return;
    }
    if (GLib.getenv('KANT_SEARCH_RUN')) {
        yield* exerciseSearch(kant, uuid, memory, ticks);
        return;
    }
    if (GLib.getenv('KANT_DRAG_RUN')) {
        yield* exerciseDrag(kant, uuid, memory, ticks);
        return;
    }
    if (GLib.getenv('KANT_FOLDER_RUN')) {
        if (!quick)
            yield* idle('enabled cold');
        yield* exerciseFolders(kant, uuid, memory, ticks);
        return;
    }
    if (GLib.getenv('KANT_MOTION_ONLY')) {
        // This suite checks Original's hover timing and press opacity.
        // tests/icons.js exercises Frosted hover and keyboard feedback.
        kant.settings.set_string('icon-style', 'original');
        yield 300;
        yield* stress(kant, memory, ticks);
        return;
    }
    if (glassOnly) {
        yield* compare(kant, memory, ticks);
        return;
    }
    yield* idle('enabled cold');
    Main.overview.hide();
    yield 700;
    const modals = Main.modalCount;
    const focus = global.stage.get_key_focus();
    const closed = () => check(!kant.grab && !kant.root?.visible && Main.modalCount === modals,
        'Modal or visible actor left behind');
    const open = () => {
        const wasVisible = Main.overview.visible;
        panel.emit('clicked', 1);
        check(kant.grab && kant.root.visible && Main.overview.visible === wasVisible, 'Overlay did not open or changed overview');
    };
    open();
    yield 900;
    memory('open');
    check(kant.glass.mode === 'cached', 'Expected adaptive default to start cached');
    kant.glass.config.settings.set_string('blur-mode', 'cached');
    kant.close();
    yield 450;
    closed();
    memory('before cycles');
    for (let i = 1; i <= 50; i++) {
        open();
        check(kant.glass.mode === 'cached', 'Cached mode unavailable');
        yield 290;
        kant.close();
        yield 270;
        // A slow frame can delay completion. Still require full modal cleanup.
        for (let frame = 0; kant.closing && frame < 10; frame++)
            yield 35;
        closed();
        if (i % 10 === 0)
            memory('cycle ' + i);
    }
    yield* idle('enabled warm');
    open();
    yield 450;
    const grid = kant.grid;
    const apps = kant.apps;
    const ids = apps.map(app => app.get_id());
    log(`${ids.length} apps, ${grid.pages} pages, ${grid.spec.cols}x${grid.spec.rows} on ${kant.root.width}x${kant.root.height}`);
    check(new Set(ids).size === ids.length && ids.includes('kant-probe-0.desktop') &&
        !ids.includes('kant-probe-39.desktop') && ids.length > 39, 'Discovery or visibility failed');
    check(grid.pages > 1 && grid.buttons[0].mapped, 'Missing grid');
    const seat = global.stage.context.get_backend().get_default_seat();
    const keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    function key(symbol) {
        keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.PRESSED);
        keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.RELEASED);
    }
    function* click(x, y) {
        pointer.notify_absolute_motion(GLib.get_monotonic_time(), x, y);
        yield 100;
        const [px, py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(), x - px, y - py);
        yield 150;
        pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.PRESSED);
        yield 80;
        pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
        yield 350;
    }
    key(Clutter.KEY_Right);
    yield 180;
    check(grid.selected === 1 && grid.buttons[1].has_key_focus(), 'Arrow navigation failed');
    key(Clutter.KEY_Page_Down);
    yield 240;
    check(grid.page === 1, 'Page Down failed');
    const dot = grid.dots[0];
    const [x, y] = dot.get_transformed_position();
    yield* click(x + dot.width / 2, y + dot.height / 2);
    check(grid.page === 0, 'Page indicator click failed');
    grid.changePage(-1);
    check(grid.page === 0, 'Lower page bound');
    pointer.notify_discrete_scroll(GLib.get_monotonic_time(), Clutter.ScrollDirection.DOWN,
        Clutter.ScrollSource.WHEEL);
    yield 250;
    check(grid.page === 1, 'Mouse wheel failed, page ' + grid.page);
    grid.changePage(-1);
    pointer.notify_scroll_continuous(GLib.get_monotonic_time(), 12, 0, Clutter.ScrollSource.FINGER, 0);
    yield 350;
    check(grid.page === 1, 'Horizontal scrolling failed');
    key(Clutter.KEY_End);
    yield 200;
    grid.changePage(1);
    check(grid.page === grid.pages - 1, 'Upper page bound');
    key(Clutter.KEY_Escape);
    yield 400;
    closed();
    check(global.stage.get_key_focus() === focus, 'Focus was not restored');
    const [panelX, panelY] = panel.get_transformed_position();
    yield* click(panelX + panel.width / 2, panelY + panel.height / 2);
    check(kant.grab && kant.root.visible, 'Panel pointer click failed');
    yield* click(4, 70);
    closed();
    log('Navigation, modal focus and background click passed');
    open();
    yield 250;
    grid.update([], kant.root.width, kant.root.height, 1);
    check(!grid.buttons.length && !grid.pages, 'Empty state');
    for (const [w, h] of [[1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]]) {
        for (const scale of [1, 2]) {
            grid.update(apps, w, h, scale);
            yield 120;
            const s = grid.spec;
            if (w === 1920 && scale === 1)
                check(s.cols === 7 && s.rows === 5 && s.icon === 96, '1080p target');
            for (const button of grid.buttons) {
                check(button.x >= 0 && button.y >= 0 && button.x + button.width <= w &&
                    button.y + button.height <= s.footerY, 'Grid outside bounds');
            }
        }
    }
    kant.relayout();
    log('Empty state and 12 dimension/scale inputs passed');
    const index = ids.indexOf('kant-probe-0.desktop');
    grid.select(index);
    yield 300;
    key(Clutter.KEY_Return);
    yield 900;
    closed();
    check(GLib.file_test(base + '/activated', GLib.FileTest.EXISTS), 'Test application did not execute');
    GLib.unlink(base + '/activated');
    open();
    grid.select(index);
    yield 400;
    const tile = grid.buttons[index % grid.spec.capacity];
    const [tx, ty] = tile.get_transformed_position();
    yield* click(tx + tile.width / 2, ty + tile.height / 2);
    yield 500;
    closed();
    check(GLib.file_test(base + '/activated', GLib.FileTest.EXISTS), 'Pointer launch failed');
    log('Native activation by keyboard and pointer passed');

    open();
    yield 350;
    const fixture = base + '/data_home/applications/kant-probe-0.desktop';
    const contents = read(fixture);
    check(GLib.unlink(fixture) === 0, 'Remove fixture');
    yield 8000;
    check(!kant.apps.some(a => a.get_id() === 'kant-probe-0.desktop'), 'Stale removed application');
    GLib.file_set_contents(fixture, contents);
    yield 8000;
    check(kant.apps.some(a => a.get_id() === 'kant-probe-0.desktop'), 'Install event missed');
    log('Application removal and installation passed');
    kant.close();
    yield 500;
    yield* compare(kant, memory, ticks);
    const dock = 'ubuntu-dock@ubuntu.com';
    if (Main.extensionManager.lookup(dock)) {
        // The private local GIO backend does not provide a trash:// mount.
        const schema = Gio.SettingsSchemaSource.get_default().lookup(
            'org.gnome.shell.extensions.dash-to-dock', true);
        if (schema?.has_key('show-trash'))
            new Gio.Settings({settings_schema: schema}).set_boolean('show-trash', false);
        global.settings.set_strv('enabled-extensions', [uuid, id, dock]);
        yield 1500;
        check(Main.extensionManager.lookup(dock).state === 1, 'Ubuntu Dock did not enable');
        open();
        yield 400;
        key(Clutter.KEY_Escape);
        yield 400;
        closed();
        global.settings.set_strv('enabled-extensions', [uuid, id]);
        yield 900;
        log('Ubuntu Dock open and dismiss passed');
    }
    const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    settings.set_boolean('enable-animations', false);
    yield 400;
    open();
    grid.changePage(1, true);
    check(kant.state === 'OPEN' && grid.buttons[0].has_key_focus() &&
        !grid.strip.get_transition('translation-x') && grid.content.scale_x === 1,
        'Native reduced motion did not settle immediately');
    kant.close();
    closed();
    log('System reduced motion and keyboard focus passed');
    settings.set_boolean('enable-animations', true);
    yield 450;
    open();
    yield 80;
    key(Clutter.KEY_Escape);
    yield 450;
    closed();
    log('Escape during entrance passed');
    open();
    grid.changePage(1, true);
    yield 70;
    check(kant.state === 'OPENING' && grid.strip.get_transition('translation-x'),
        'Expected concurrent slide and launcher transition');
    global.settings.set_strv('enabled-extensions', [uuid]);
    yield 800;
    closed();
    check(!Main.panel.statusArea[id] && !kant.root && !Main.uiGroup.get_children().some(a =>
        a.name === 'kant-launcher'), 'Disable cleanup failed');
    memory('after disable');
    global.settings.set_strv('enabled-extensions', [uuid, id]);
    yield 800;
    const again = Main.extensionManager.lookup(id).stateObj.launcher;
    again.open();
    yield 350;
    check(again.grab && again.glass.layers, 'Cannot reopen after enable');
    again.close();
    yield 400;
    check(!again.grab && !again.glass.layers && !again.signals.length, 'Re-enable cleanup');
    log('Disable during open and re-enable passed');
}

export default class Probe extends Extension {
    enable() {
        if (!result)
            return;
        const steps = exercise(this.uuid);
        const next = () => {
            this.timer = 0;
            try {
                const {done, value} = steps.next();
                if (done)
                    GLib.file_set_contents(result, 'PASS');
                else
                    this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, value, next);
            } catch (error) {
                GLib.file_set_contents(result, `FAIL: ${error}\n${error.stack}`);
            }
            return GLib.SOURCE_REMOVE;
        };
        this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, next);
    }

    disable() {
        if (this.timer)
            GLib.Source.remove(this.timer);
    }
}
