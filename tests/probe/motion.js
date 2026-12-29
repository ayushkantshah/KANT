import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const now = () => GLib.get_monotonic_time() / 1000;
const log = text => console.log(`[Motion] ${text}`);
const icon = button => button.get_child().get_first_child();
const mean = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
const p95 = a => [...a].sort((x, y) => x - y)[Math.ceil(a.length * 0.95) - 1]?.toFixed(2);
function check(value, message) {
    if (!value)
        throw new Error(message);
}

function active(actor) {
    let count = 0;
    for (const prop of ['translation-x', 'translation-y', 'opacity', 'scale-x', 'scale-y']) {
        if (actor.get_transition(prop))
            count++;
    }
    for (const child of actor.get_children())
        count += active(child);
    return count;
}

function clean(kant, baseline) {
    check(kant.state === 'CLOSED' && !kant.root.visible && !kant.grab &&
        !kant.glass.layers && !kant.signals.length && !kant.glass.paint &&
        !kant.timer && Main.modalCount === baseline, 'Overlay resources left behind');
    check(kant.grid.content.scale_x === 1 && kant.grid.strip.translation_x === 0 &&
        active(kant.root) === 0, 'Transform or transition left behind');
}

function* interactions(kant) {
    const {grid} = kant;
    const settings = kant.motion.settings;
    const baseline = Main.modalCount - 1;
    const seat = global.stage.context.get_backend().get_default_seat();
    const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const move = (x, y) => {
        const [px, py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(), x - px, y - py);
    };
    const over = button => {
        const [x, y] = button.get_transformed_position();
        move(Math.round(x + button.width / 2), Math.round(y + button.height / 2));
    };
    let [a, b] = grid.buttons;
    pointer.notify_absolute_motion(GLib.get_monotonic_time(), 200, 200);
    yield 130;
    const location = b.get_transformed_position().join();
    over(a);
    yield 250;
    check(a.hover && Math.abs(icon(a).scale_x - 1.06) < 0.001, 'Hover: ' + [a.hover, icon(a).scale_x]);
    check(b.get_transformed_position().join() === location, 'Adjacent tile moved');
    for (let i = 0; i < 14; i++) {
        over(i % 2 ? a : b);
        yield 30;
    }
    yield 220;
    check(icon(b).scale_x === 1, 'Hover stuck');
    // Replace activation only in this probe to avoid opening real applications.
    const activate = kant.registry.activate;
    let launches = 0;
    kant.registry.activate = () => launches++;
    // The drag controller consumes primary presses before St.Button.
    // Check its feedback first, then test the native press path separately.
    const press = () => pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.PRESSED);
    press();
    for (let tries = 0; tries < 20 && kant.drag.state !== 'PRESSED'; tries++)
        yield 10;
    check(kant.drag.state === 'PRESSED' && a.opacity === 210,
        'Drag press feedback: ' + [kant.drag.state, a.opacity, a.hover]);
    kant.drag.cancel(true);
    pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
    yield 150;
    check(!launches && kant.grid.buttons[0].opacity === 255, 'Drag press cancellation');
    // Drag.press focuses the tile. Restore initial focus for the native hover test.
    kant.root.grab_key_focus();
    settings.set_boolean('drag-enabled', false);
    // Applying preferences can rebuild the grid. Target the current tile.
    yield 350;
    a = kant.grid.buttons[0];
    over(a);
    yield 220;
    press();
    yield 155;
    check(a.pressed && Math.abs(icon(a).scale_x - 0.94) < 0.001, 'Press: ' + [a.pressed, icon(a).scale_x]);
    move(4, 60);
    yield 150;
    pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
    yield 250;
    check(!launches && icon(a).scale_x === 1, 'Cancelled press did not reset');
    a.emit('clicked', 1);
    a.emit('clicked', 1);
    check(launches === 1 && kant.closing && a.confirming, 'Duplicate activation or absent pulse');
    kant.registry.activate = activate;
    yield 350;
    settings.reset('drag-enabled');
    yield 350;
    clean(kant, baseline);
    log('Pointer hover, press, cancelled release and double activation guard passed');

    settings.set_boolean('animations-enabled', false);
    kant.open();
    grid.changePage(1, true);
    check(kant.state === 'OPEN' && grid.page === 1 && grid.buttons[0].has_key_focus() &&
        !active(kant.root) && grid.content.scale_x === 1, 'KANT motion toggle');
    kant.close();
    clean(kant, baseline);
    settings.reset('animations-enabled');
    for (const name in kant.motion.time)
        settings.set_int(name + '-duration', 0);
    kant.open();
    grid.changePage(1);
    check(kant.state === 'OPEN' && grid.page === 1 && !active(kant.root), 'Zero duration');
    kant.close();
    clean(kant, baseline);
    for (const name in kant.motion.time)
        settings.reset(name + '-duration');
    log('KANT motion toggle and all durations zero passed');

    kant.open();
    yield 400;
    const dots = [...grid.dots];
    grid.changePage(1, true);
    yield 95;
    const mid = grid.strip.translation_x;
    check(mid < 0 && mid > -grid.width, 'No horizontal slide: ' + mid);
    grid.changePage(-1, true);
    check(Math.abs(mid - grid.strip.translation_x) < 1, 'Reversal jumped');
    yield 390;
    check(grid.page === 0 && grid.strip.translation_x === 0 && grid.buttons[0].has_key_focus(),
        'Page reversal did not settle');
    for (let i = 0; i < 6; i++) {
        for (const delta of [1, 1, -1, -1]) {
            grid.changePage(delta, true);
            yield 38;
        }
    }
    yield 450;
    check(grid.page === 0 && grid.records.size <= 2 && grid.strip.translation_x === 0 &&
        grid.buttons[0].has_key_focus() && dots.every((d, i) => d === grid.dots[i]),
        'Rapid page navigation cleanup or focus');
    const scroll = delta => kant.scroll({
        is_pointer_emulated: () => false, get_scroll_direction: () => Clutter.ScrollDirection.SMOOTH,
        get_scroll_delta: () => [delta, 0], get_scroll_finish_flags: () => 0,
    });
    scroll(0.4);
    check(Math.abs(grid.strip.translation_x + grid.width / 10) < 1, 'Gesture displacement');
    kant.settleGesture();
    yield 180;
    check(grid.page === 0 && !grid.strip.translation_x, 'Small gesture did not snap back');
    scroll(1.2);
    kant.settleGesture();
    yield 380;
    check(grid.page === 1 && !grid.strip.translation_x, 'Threshold gesture failed');
    log('Page reversals, rapid navigation, stationary dots and gesture thresholds passed');
    grid.changePage(-1, true);
    yield 70;
    grid.update(kant.apps, 1280, 720, 1);
    yield 120;
    check(!grid.strip.get_transition('translation-x') && !grid.strip.translation_x,
        'Resize left a slide running');
    grid.update([], 1280, 720, 1);
    yield 120;
    check(!grid.buttons.length && !grid.pages, 'Empty grid');
    kant.relayout();
    yield 250;
    check(grid.buttons[0].mapped, 'Restore after empty state');
    log('Layout change during slide and empty state passed');
    kant.close();
    yield 350;
    clean(kant, baseline);
}

function stats() {
    return {interval: [], response: [], duration: []};
}

function* measure(data, action, complete, wait) {
    let last = 0;
    let end = 0;
    const start = now();
    const signal = global.stage.connect('after-paint', () => {
        if (end)
            return;
        const t = now();
        if (last)
            data.interval.push(t - last);
        else
            data.response.push(t - start);
        last = t;
        if (complete())
            end = t;
    });
    action();
    yield wait;
    global.stage.disconnect(signal);
    check(complete(), 'Timed transition did not finish within ' + wait + ' ms');
    if (end)
        data.duration.push(end - start);
}

export function* stress(kant, memory, ticks) {
    const baseline = Main.modalCount;
    kant.motion.settings.set_string('blur-mode', 'cached');
    kant.open();
    yield 500;
    yield* interactions(kant);
    const grid = kant.grid;
    const modal = () => check(Main.modalCount === baseline + 1, 'Wrong modal count');
    kant.open();
    yield 400;
    const source = kant.glass.source;
    const grab = kant.grab;
    for (let i = 0; i < 50; i++) {
        kant.close();
        yield 60;
        check(kant.state === 'CLOSING', 'Close did not start');
        const opacity = grid.content.opacity;
        kant.open();
        check(Math.abs(grid.content.opacity - opacity) < 2 && kant.glass.source === source &&
            kant.grab === grab, 'Reversal changed source, opacity or grab');
        modal();
        yield 65;
    }
    yield 400;
    check(kant.state === 'OPEN' && grid.content.opacity === 255 &&
        grid.content.scale_x === 1, 'Reversed entry failed');
    kant.close();
    yield 350;
    clean(kant, baseline);
    kant.open();
    yield 60;
    kant.close();
    yield 390;
    clean(kant, baseline);
    log('50 close/reopen interruptions and interrupted opening passed');
    if (GLib.getenv('KANT_MOTION_QUICK'))
        return;

    const metrics = {opening: stats(), closing: stats(), page: stats()};
    function cpu(label, begin, initial) {
        log(label + ' CPU % ' + (100000 * (ticks() - initial) /
            Number(GLib.getenv('KANT_HZ')) / (now() - begin)).toFixed(2));
    }
    memory('motion start');
    const beforeIdle = ticks();
    const idleStart = now();
    yield 5000;
    cpu('closed idle', idleStart, beforeIdle);
    let start = now();
    let initial = ticks();
    for (let i = 1; i <= 100; i++) {
        yield* measure(metrics.opening, () => kant.open(), () => kant.state === 'OPEN', 380);
        modal();
        check(grid.content.scale_x === 1 && grid.content.opacity === 255, 'Incomplete open');
        yield* measure(metrics.closing, () => kant.close(), () => kant.state === 'CLOSED', 325);
        clean(kant, baseline);
        if (i % 10 === 0)
            memory('motion cycle ' + i);
    }
    cpu('cycles', start, initial);
    kant.open();
    yield 430;
    start = now();
    initial = ticks();
    for (let i = 1; i <= 100; i++) {
        yield* measure(metrics.page, () => grid.changePage(i % 2 ? 1 : -1, true),
            () => !grid.strip.get_transition('translation-x'), 420);
        check(grid.page === i % 2 && grid.records.size <= 2 &&
            grid.buttons[0].has_key_focus() && grid.strip.translation_x === 0, 'Page ' + i);
        if (i % 10 === 0)
            memory('motion page ' + i);
    }
    cpu('pages', start, initial);
    kant.close();
    yield 500;
    clean(kant, baseline);
    for (const [name, data] of Object.entries(metrics)) {
        const {interval, response, duration} = data;
        log(`${name} mean/p95 ${mean(interval)}/${p95(interval)} ms, >25ms ${interval.filter(t => t > 25).length}/${interval.length}, first paint ${mean(response)} ms, completion ${mean(duration)} ms (n=${duration.length})`);
    }
    memory('motion settled');
    const proc = new TextDecoder().decode(GLib.file_get_contents('/proc/self/status')[1]);
    log(proc.match(/^VmHWM:.+$/m)[0] + ', zero KANT transitions after 100 cycles and 100 slides');
}
