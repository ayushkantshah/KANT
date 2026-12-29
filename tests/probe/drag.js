import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const log = message => console.log('[Drag] ' + message);
function check(ok, message) {
    if (!ok)
        throw new Error(message);
}

export function* exerciseDrag(k, uuid, memory, ticks) {
    const baseline = Main.modalCount;
    const d = k.drag;
    const m = k.folders;
    const g = () => k.activeGrid;
    const ids = () => g().apps.map(a => a.get_id());
    const read = () => new TextDecoder().decode(m.file.load_contents(null)[1]);
    const inventory = () => {
        const visible = k.apps.flatMap(a => a.members ?? [a]).map(a => a.get_id());
        check(new Set(visible).size === k.registryApps.length &&
            visible.length === k.registryApps.length &&
            k.registryApps.every(a => visible.includes(a.get_id())), 'Application inventory');
    };
    k.open();
    yield 550;
    const children = k.root.get_n_children();
    const clean = () => {
        check(d.state === 'IDLE' && !d.ctx && !d.flight && !k.timer && Main.modalCount === baseline + 1 &&
            k.root.get_n_children() === children && k.grid.temporary == null, 'Drag resources left behind: ' + d.state);
        inventory();
    };
    function start(i = 0, keyboard = false) {
        const index = g().first + i;
        const id = ids()[index];
        d.press(index, 0, 0, keyboard);
        if (!keyboard) {
            const p = d.ctx.geo.slots[i];
            d.ctx.startX = p.x;
            d.ctx.startY = p.y;
            d.motion(p.x + 2, p.y);
            check(d.state === 'PRESSED', 'Threshold');
            d.motion(p.x + 14, p.y);
            check(d.state === 'DRAGGING', 'Pickup');
        }
        return id;
    }
    function point(i, side = 0) {
        const {slots, size} = d.ctx.geo;
        const p = slots[i];
        d.motion(p.x + side * size * 0.48, p.y);
    }
    const release = () => d.release(d.ctx.x, d.ctx.y);
    const edge = () => d.motion(d.ctx.geo.left + g().width - 3, d.ctx.geo.top + g().height / 2);
    const seed = GLib.getenv('KANT_DRAG_RUN') === 'seed';
    if (!seed) {
        check(m.data.version === 2 && m.data.breaks.length === 1 && m.data.folders.length >= 1 &&
            ids().at(-1) === m.data.breaks[0] && g().starts.at(-1) === ids().length - 1, 'Persistent page');
        inventory();
        log('Restart, page boundaries, inventory and folders passed');
        const seat = global.stage.context.get_backend().get_default_seat();
        const keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        const key = symbol => {
            keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.PRESSED);
            keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.RELEASED);
        };
        const saved = read();
        key(Clutter.KEY_F6);
        yield 130;
        check(d.ctx?.keyboard, 'F6 shortcut');
        key(Clutter.KEY_Right);
        yield 170;
        check(d.ctx.cursor === 1, 'Keyboard placement');
        key(Clutter.KEY_Escape);
        yield 310;
        clean();
        check(saved === read(), 'Keyboard cancel');
        log('F6, arrow navigation and Escape passed');
        for (const [object, signal] of [[Main.screenShield, 'locked-changed'],
            [Main.layoutManager, 'monitors-changed']]) {
            if (!object)
                continue;
            start();
            point(1);
            object.emit(signal);
            yield 550;
            check(!d.ctx && !k.grab && !d.flight && !k.signals.length && saved === read(),
                'Failed teardown on ' + signal);
            k.open();
            yield 480;
            clean();
            log('Simulated ' + signal + ' during drag passed');
        }
        start();
        point(1);
        yield 80;
        global.settings.set_strv('enabled-extensions', [uuid]);
        yield 550;
        check(!k.root && !d.ctx && !d.flight && !k.grab && Main.modalCount === baseline, 'Disable during drag');
        log('Disable during drag passed');
        return;
    }
    check(m.legacy, 'Phase 5 input');
    const initial = read();
    start();
    point(1);
    yield 510;
    check(d.state === 'FOLDER_PREVIEW', 'Missing group preview');
    d.cancel();
    yield 300;
    clean();
    check(read() === initial, 'Cancellation changed file');
    start();
    d.release(-10, -5);
    yield 300;
    clean();
    check(read() === initial, 'Invalid drop changed file');
    const first = start();
    point(1);
    yield 510;
    release();
    yield 300;
    clean();
    const folder = ids()[0];
    check(m.owner(first)?.id === folder && !m.legacy, 'Grouping and migration');
    const member = start(1);
    point(0);
    yield 510;
    release();
    yield 290;
    check(m.owner(member)?.id === folder, 'Add to folder');
    const other = start(1);
    point(2);
    yield 530;
    release();
    yield 280;
    const second = m.owner(other).id;
    start(0);
    point(1, 1);
    yield 510;
    check(d.state === 'REORDER_PREVIEW', 'Folder nesting');
    release();
    yield 300;
    check(ids()[1] === folder && ids()[0] === second, 'Reorder folders');
    log('Cancellation, invalid release, grouping, addition and folder repositioning passed');
    const incoming = start(2);
    point(1);
    yield 1100;
    check(k.panel?.id === folder && !d.ctx.busy, 'Auto-open');
    point(0, -1);
    yield 180;
    release();
    yield 310;
    check(ids()[0] === incoming, 'Specific folder slot');
    start();
    point(2, 1);
    yield 170;
    release();
    yield 280;
    check(ids()[2] === incoming, 'Inside reorder');
    const saved = read();
    start(2);
    d.motion(12, 90);
    yield 730;
    check(!k.panel && !d.ctx.busy, 'Auto-exit');
    d.cancel();
    yield 450;
    check(k.panel?.id === folder && read() === saved, 'Cancel exit');
    start(2);
    d.motion(12, 90);
    yield 740;
    point(0);
    yield 500;
    release();
    yield 310;
    check(m.owner(incoming)?.id === second, 'Transfer between folders');
    k.item(second);
    yield 400;
    start(2);
    d.motion(12, 90);
    yield 740;
    point(3, 1);
    release();
    yield 300;
    check(!m.owner(incoming) && ids().includes(incoming), 'Extraction');
    clean();
    log('Auto-open, exit, cancel, transfer, extraction and member order passed');
    m.add(folder, ids().slice(5, 19));
    k.organised(folder);
    k.item(folder);
    yield 430;
    const inside = start();
    edge();
    yield 880;
    check(g().page === 1, 'Folder page edge');
    point(2, 1);
    release();
    yield 300;
    check(ids().indexOf(inside) >= g().spec.capacity, 'Cross folder page');
    k.closePanel();
    yield 340;
    k.grid.select(0, true, true);
    const cross = start(2);
    edge();
    yield 880;
    check(g().page === 1, 'Page edge');
    point(2, 1);
    release();
    yield 340;
    check(ids().indexOf(cross) >= g().spec.capacity, 'Cross page placement');
    g().select(ids().length - 1, true, true);
    start();
    edge();
    yield 890;
    check(g().temporary === g().page, 'Temporary page');
    d.cancel();
    yield 310;
    clean();
    g().select(0, true, true);
    const kb = start(2, true);
    d.key(Clutter.KEY_Right);
    d.key(Clutter.KEY_Return);
    yield 320;
    check(ids()[3] === kb, 'Keyboard move');
    log('Edge navigation, temporary page cleanup, keyboard and cross-page moves passed');
    k.motion.enabled = false;
    start(2);
    point(4, 1);
    release();
    clean();
    yield 300;
    k.motion.enabled = true;
    memory('before drags');
    const time = GLib.get_monotonic_time();
    const cpu = ticks();
    const frames = [];
    let last = 0;
    const signal = global.stage.connect('after-paint', () => {
        const now = GLib.get_monotonic_time();
        if (last && d.state !== 'IDLE')
            frames.push((now - last) / 1000);
        last = d.state === 'IDLE' ? 0 : now;
    });
    const count = GLib.getenv('KANT_DRAG_QUICK') ? 3 : 100;
    let retries = 0;
    for (let i = 1; i <= count; i++) {
        const catalog = k.registryApps;
        const layout = m.data;
        const id = start(2);
        point(5, 1);
        point(1, -1);
        point(3, 1);
        yield 155;
        // AppSystem invalidation legitimately cancels a held drag. Verify
        // full rollback before retrying, and never count it as a drop.
        if (!d.ctx) {
            clean();
            check(catalog !== k.registryApps && m.data === layout && !m.pending &&
                ++retries <= 3, 'Unexpected drag cancellation ' + i);
            log('Retry after catalogue change at move ' + i);
            i--;
            yield 350;
            continue;
        }
        if (i === 1)
            memory('during drag');
        release();
        yield 270;
        clean();
        check(ids()[3] === id, 'Reorder ' + i);
        if (!(i % 20))
            memory('drag ' + i);
    }
    global.stage.disconnect(signal);
    const usage = (ticks() - cpu) * 1e8 / Number(GLib.getenv('KANT_HZ')) / (GLib.get_monotonic_time() - time);
    frames.sort((a, b) => a - b);
    log(`${count} moves, CPU ${usage.toFixed(2)}%, mean ${frames.reduce((a,b) => a+b, 0) / frames.length} ms, p95 ${frames[Math.floor(frames.length * 0.95)]} ms`);
    const removed = ids().indexOf('kant-probe-0.desktop');
    check(removed >= 0, 'Missing test app');
    g().select(removed, true, true);
    start(removed - g().first);
    point(4);
    const fixture = GLib.path_get_dirname(GLib.getenv('KANT_RESULT')) + '/data_home/applications/kant-probe-0.desktop';
    GLib.unlink(fixture);
    yield 8000;
    clean();
    check(!k.registryApps.some(a => a.get_id() === 'kant-probe-0.desktop'), 'Removed application');
    g().select(ids().length - 1, true, true);
    const final = start();
    edge();
    yield 890;
    point(0);
    release();
    yield 310;
    check(ids().at(-1) === final && m.data.breaks.includes(final), 'Persist new page');
    clean();
    log('Registry cancellation and new page passed');
    start();
    k.release();
    check(!d.ctx && !k.grab && Main.modalCount === baseline, 'Immediate cleanup');
}
