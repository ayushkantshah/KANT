import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const log = message => console.log('[Search] ' + message);
function check(ok, message) {
    if (!ok)
        throw new Error(message);
}
const now = () => GLib.get_monotonic_time() / 1000;
const stats = data => {
    const sorted = data.sort((a,b) => a-b);
    return [0.5, 0.95].map(f => sorted[Math.floor(f * sorted.length)].toFixed(3)).join('/');
};

export function* exerciseSearch(k, uuid, memory, ticks) {
    const seat = global.stage.context.get_backend().get_default_seat();
    const keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const send = (symbol, down) => keyboard.notify_keyval(GLib.get_monotonic_time(), symbol,
        down ? Clutter.KeyState.PRESSED : Clutter.KeyState.RELEASED);
    const key = (symbol, ctrl = false) => {
        if (ctrl) send(Clutter.KEY_Control_L, true);
        send(symbol, true);
        send(symbol, false);
        if (ctrl) send(Clutter.KEY_Control_L, false);
    };
    function* click(actor) {
        const [x,y] = actor.get_transformed_position();
        const [w,h] = actor.get_transformed_size();
        const tx = Math.round(x + w / 2);
        const ty = Math.round(y + h / 2);
        pointer.notify_absolute_motion(GLib.get_monotonic_time(), tx, ty);
        yield 120;
        const [px,py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(), tx-px, ty-py);
        yield 120;
        pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.PRESSED);
        yield 80;
        pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
        yield 380;
    }
    const base = GLib.path_get_dirname(GLib.getenv('KANT_RESULT'));
    const fixture = 'kant-probe-0.desktop';
    const marker = base + '/activated';
    const settings = k.motion.settings;
    const modal = Main.modalCount;
    let s, grid;
    const open = () => {
        k.open();
        s = k.search;
        grid = k.grid;
    };
    open();
    key(Clutter.KEY_z);
    yield 520;

    const count = k.root.get_n_children();
    const value = () => s.entry.get_text();
    const set = text => {
        // Bulk timing inputs follow the same focus order as a native key.
        if (!s.text.has_key_focus())
            s.focus();
        s.entry.set_text(text);
    };
    check(value() === 'z' && s.active && s.text.has_key_focus(), 'First character or focus');
    key(Clutter.KEY_z);
    key(Clutter.KEY_z);
    yield 200;
    check(grid.apps.length === 39 && grid.pages > 1, 'Visibility or pagination');
    key(Clutter.KEY_Down);
    yield 90;
    key(Clutter.KEY_Right);
    yield 90;
    check(grid.selected === 1 && grid.buttons[1].has_key_focus(), 'Result focus');
    key(Clutter.KEY_Page_Down);
    yield 420;
    check(grid.page === 1, 'Result pages');
    key(Clutter.KEY_x);
    yield 170;
    check(value() === 'zzzx' && s.text.has_key_focus(), 'Resume typing');
    key(Clutter.KEY_a, true);
    yield 100;
    key(Clutter.KEY_q);
    yield 160;
    check(value() === 'q', 'Select all and replace');
    check(s.text.has_key_focus(), 'Caret after replacement');
    key(Clutter.KEY_Home);
    yield 100;
    check(s.text.cursor_position === 0, 'Native Home');
    key(Clutter.KEY_z);
    yield 120;
    check(value() === 'zq', 'Home and insert');
    key(Clutter.KEY_Delete);
    yield 120;
    check(value() === 'z', 'Forward delete');
    key(Clutter.KEY_End);
    key(Clutter.KEY_BackSpace);
    yield 200;
    check(!s.active && grid.apps === k.apps, 'Backspace restore');
    yield* click(s.entry);
    check(s.text.has_key_focus(), 'Click entry');
    for (let i = 0; i < 6; i++) key(Clutter.KEY_z);
    for (let i = 0; i < 3; i++) key(Clutter.KEY_BackSpace);
    yield 320;
    check(value() === 'zzz', 'Rapid typing and backspace');
    yield* click(s.clearIcon);
    check(!s.active && !value() && k.grab, 'Click clear');
    log('Immediate typing, navigation, selection, rapid input, native entry and clear passed');
    key(Clutter.KEY_f, true);
    yield 160;
    check(s.text.has_key_focus(), 'Ctrl+F');
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, 'zzz kant test 0');
    yield 180;
    key(Clutter.KEY_v, true);
    yield 300;
    check(grid.apps[0]?.get_id() === fixture && s.active, 'Native paste');
    key(Clutter.KEY_BackSpace, true);
    yield 120;
    check(value().length < 15 && value().startsWith('zzz'), 'Ctrl+Backspace');
    key(Clutter.KEY_a, true);
    key(Clutter.KEY_v, true);
    yield 240;
    key(Clutter.KEY_Tab);
    yield 120;
    check(grid.buttons[0].has_key_focus(), 'Tab into results');
    key(Clutter.KEY_F6);
    yield 110;
    check(!k.drag.ctx && !k.menu, 'Result drag guard');
    key(Clutter.KEY_Return);
    key(Clutter.KEY_Return);
    yield 800;
    check(!k.grab && (!k.search || (!value() && !s.active)) && GLib.file_test(marker, GLib.FileTest.EXISTS), 'Enter activation');
    GLib.unlink(marker);
    open();
    yield 460;
    const members = Array.from({length: 18}, (_, i) => 'kant-probe-' + i + '.desktop');
    const folder = k.folders.create('ProbeWorkspace', members);
    k.organised(folder);
    yield 320;
    const original = grid.selected;
    const read = () => new TextDecoder().decode(k.folders.file.load_contents(null)[1]);
    const layout = read();
    const background = k.glass.source;
    key(Clutter.KEY_z);
    yield 140;
    set('zzz kant test 0');
    check(grid.apps[0]?.get_id() === fixture, 'Global member lookup');
    key(Clutter.KEY_Escape);
    yield 260;
    check(!s.active && grid.selected === original && grid.apps[original].get_id() === folder, 'Restore main page');
    set('probeworkspace');
    yield 160;
    key(Clutter.KEY_Return);
    yield 460;
    check(k.panel?.id === folder && !s.active, 'Folder activation');
    k.panel.grid.select(14, true, true);
    key(Clutter.KEY_z);
    yield 220;
    check(!k.panel && s.active && value() === 'z', 'Search from folder');
    key(Clutter.KEY_Escape);
    yield 460;
    check(k.panel?.grid.selected === 14 && k.panel.grid.page > 0, 'Restore folder page');
    k.panel.edit();
    key(Clutter.KEY_a);
    yield 140;
    check(!s.active && k.panel.entry.visible, 'Rename collision');
    k.panel.finishEdit(false);
    k.closePanel();
    yield 350;
    set('qqqqqqqqqqq');
    yield 180;
    key(Clutter.KEY_Return);
    yield 150;
    check(!grid.apps.length && k.grab && background === k.glass.source, 'Empty results or backdrop');
    set('zzz kant test 0');
    yield 320;
    yield* click(grid.buttons[0]);
    check(!k.grab && GLib.file_test(marker, GLib.FileTest.EXISTS), 'Pointer activation');
    check(read() === layout, 'Search changed layout');
    log('Clipboard, launch by Enter and pointer, folder results and restoration, rename isolation, empty state passed');
    for (const mode of ['plain', 'live', 'wallpaper', 'cached']) {
        settings.set_boolean('blur-enabled', mode !== 'plain');
        if (mode !== 'plain') settings.set_string('blur-mode', mode);
        open();
        yield 420;
        const source = k.glass.source;
        set('zzz');
        yield 180;
        check(k.glass.mode === mode && source === k.glass.source && s.active, 'Search background ' + mode);
        k.close();
        yield 380;
        check(!k.grab && !k.timer && (!k.search || (!value() && !s.active)), 'Search close');
    }
    settings.set_boolean('animations-enabled', false);
    settings.set_boolean('search-bar-visible', false);
    open();
    check(!s.entry.visible, 'Hidden setting');
    key(Clutter.KEY_z);
    yield 190;
    check(s.entry.visible && s.active && !s.entry.get_transition('opacity'), 'Reduced motion and hidden bar');
    s.clear();
    k.close();
    settings.reset('search-bar-visible');
    settings.set_boolean('search-enabled', false);
    open();
    key(Clutter.KEY_z);
    yield 140;
    check(!s.entry.visible && !s.active && grid.apps === k.apps, 'Disabled search');
    k.close();
    settings.reset('search-enabled');
    settings.set_boolean('type-to-search', false);
    open();
    key(Clutter.KEY_z);
    yield 140;
    check(!s.active && !value(), 'Type-to-search override');
    key(Clutter.KEY_f, true);
    yield 120;
    key(Clutter.KEY_z);
    yield 130;
    check(s.active, 'Explicit focus with type-to-search off');
    k.close();
    settings.reset('type-to-search');
    settings.reset('animations-enabled');
    open();
    yield 440;
    log('All backgrounds, reduced motion, hidden bar and reopen passed');
    const real = k.registryApps.filter(a => !a.get_id().startsWith('kant-probe-'));
    const index = new s.index.constructor();
    index.update(real);
    for (const [kind, q] of [['normal', 'cal'], ['fuzzy', 'termnal']]) {
        const samples = [];
        for (let i = 0; i < 150; i++) {
            const start = now();
            index.find(q);
            if (i >= 10) samples.push(now() - start);
        }
        log(`${real.length} installed, ${kind} median/p95 ms ${stats(samples)}`);
    }
    log('Serialized installed metadata bytes ' + new TextEncoder().encode(JSON.stringify(index.apps)).length);
    memory('before search cycles');
    const elapsed = [];
    let start = 0;
    const paint = global.stage.connect('after-paint', () => {
        if (start) {
            elapsed.push(now() - start);
            start = 0;
        }
    });
    const actual = ['cal', 'editor', 'termnal', 'settings'];
    for (let i = 0; i < 40; i++) {
        start = now();
        set(actual[i % actual.length]);
        yield 110;
        s.clear();
        yield 85;
    }
    check(elapsed.length > 0, 'Missing stage paints');
    log(`Installed queries: ${elapsed.length} first paints median/p95 ms ${stats(elapsed)}`);
    elapsed.length = 0;
    const cpu = ticks();
    const began = now();
    for (let i = 0; i < 100; i++) {
        start = now();
        set('zzz');
        yield 85;
        set('zzz kant test 0');
        yield 45;
        s.clear();
        yield 65;
        check(!s.active && !k.timer && grid.apps === k.apps && k.root.get_n_children() === count &&
            !grid.records.get(grid.page).slots && grid.buttons.every((b, j) =>
                b.item === k.apps[grid.first + j] && b.accessible_name.endsWith(b.item.get_name())),
            'Cycle cleanup ' + i);
        if (i === 49) memory('search 50');
    }
    global.stage.disconnect(paint);
    const usage = (ticks() - cpu) * 100000 / Number(GLib.getenv('KANT_HZ')) / (now() - began);
    log(`100 cycles, ${elapsed.length} first paints median/p95 ms ${stats(elapsed)}, CPU ${usage.toFixed(2)}%`);
    yield 900;
    memory('after search cycles');
    check(read() === layout && !value(), 'Layout or query residue');
    // Measure several independent metadata copies in the probe to reduce
    // allocator granularity. No forced GC or extra indexes in the extension.
    const privateKiB = () => {
        const data = new TextDecoder().decode(GLib.file_get_contents('/proc/self/smaps_rollup')[1]);
        return Number(data.match(/^Private_Dirty:\s+(\d+)/m)[1]);
    };
    const copies = [];
    const append = () => {
        const extra = new s.index.constructor();
        extra.update(real);
        copies.push(extra);
    };
    for (let i = 0; i < 20; i++) append();
    const initial = privateKiB();
    for (let i = 0; i < 60; i++) append();
    log('Unforced private dirty difference KiB per additional metadata index ' + ((privateKiB() - initial) / 60).toFixed(1));
    copies.length = 0;
    set('zzz');
    for (const [width, height] of [[1280,720], [1366,768], [1920,1080], [2560,1440]]) {
        for (const scale of [1, 1.25, 1.5, 2]) {
            s.place(width, height, scale);
            grid.update(grid.apps, width, height, scale);
            yield 100;
            check(Math.abs(s.entry.x + s.entry.width / 2 - width / 2) <= 1 &&
                grid.buttons.every(b => b.y >= s.entry.y + s.entry.height &&
                b.y + b.height < grid.spec.footerY && b.x >= 0 && b.x + b.width <= width),
            'Search bounds ' + width + ' scale ' + scale);
        }
    }
    s.place(k.monitor.width, k.monitor.height, k.theme.scale_factor);
    s.clear();
    log('16 simulated search geometry inputs passed');
    const path = base + '/data_home/applications/' + fixture;
    const originalFile = new TextDecoder().decode(GLib.file_get_contents(path)[1]);
    set('zzz kant test 0');
    GLib.unlink(path);
    yield 8000;
    check(!grid.apps.some(a => a.get_id() === fixture), 'Stale result');
    GLib.file_set_contents(path, originalFile);
    yield 8000;
    check(grid.apps[0]?.get_id() === fixture, 'Reinstall missing result');
    global.settings.set_strv('enabled-extensions', [uuid]);
    yield 650;
    check(!k.root && !k.search && !k.grab && Main.modalCount === modal, 'Disable while searching');
    global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
    yield 800;
    const again = Main.extensionManager.lookup('kant@local').stateObj.launcher;
    again.open();
    yield 400;
    check(!again.search.active && !again.search.entry.get_text(), 'Re-enable');
    again.close();
    yield 350;
    log('Registry changes and disable/re-enable passed');
}
