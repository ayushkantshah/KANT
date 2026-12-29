import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const log = text => console.log('[Folders] ' + text);
function check(ok, reason) {
    if (!ok)
        throw new Error(reason);
}

function action(menu, name) {
    const row = menu.rows.find(button => button.accessible_name === name);
    check(row?.reactive, 'Menu action missing: ' + name);
    row.emit('clicked', 1);
}

const fixture = i => `kant-probe-${i}.desktop`;
const name = 'औज़ार ✨ ツール';
const group = Array.from({length: 17}, (_, i) => fixture(i));
const fileText = file => new TextDecoder().decode(file.load_contents(null)[1]);

export function* exerciseFolders(k, uuid, memory, ticks) {
    const baseline = Main.modalCount;
    const seat = global.stage.context.get_backend().get_default_seat();
    const pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    const key = symbol => {
        keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.PRESSED);
        keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, Clutter.KeyState.RELEASED);
    };
    function* click(actor, button = 1, margin = false) {
        const [x, y] = actor.get_transformed_position();
        const [w, h] = actor.get_transformed_size();
        const tx = margin ? 4 : Math.round(x + w / 2);
        const ty = margin ? 70 : Math.round(y + h / 2);
        pointer.notify_absolute_motion(GLib.get_monotonic_time(), tx, ty);
        yield 110;
        const [px, py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(), tx - px, ty - py);
        yield 100;
        pointer.notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.PRESSED);
        yield 70;
        pointer.notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.RELEASED);
        yield 370;
    }

    const folders = k.folders;
    const settings = k.motion.settings;
    k.open();
    yield 600;
    const grid = k.grid;
    const top = id => grid.apps.findIndex(app => app.get_id() === id);
    const choose = id => {
        const index = top(id);
        check(index >= 0, 'Unavailable ' + id);
        grid.select(index, true, true);
        return grid.buttons[index % grid.spec.capacity];
    };
    const all = () => {
        const ids = grid.apps.flatMap(a => a.members?.map(m => m.get_id()) ?? [a.get_id()]);
        check(ids.length === k.registryApps.length && new Set(ids).size === ids.length &&
            k.registryApps.every(app => ids.includes(app.get_id())), 'Missing or duplicate applications');
    };
    const position = k.registryApps.findIndex(app => app.get_id() === group[0]);
    check(position >= 0, 'Missing fixtures');
    if (GLib.getenv('KANT_FOLDER_RUN') === 'seed') {
        check(!folders.data.folders.length, 'Invalid configuration did not fall back');
        all();
        // Startup may refresh AppSystem during the native click sequence.
        // Retry only an observed registry cancellation with no committed edit.
        for (let attempt = 0; attempt < 2; attempt++) {
            const catalog = k.registryApps;
            const before = JSON.stringify(folders.data);
            const trigger = choose(group[0]);
            yield 180;
            yield* click(trigger, 3);
            if (k.menu)
                yield* click(k.menu.rows.find(row => row.accessible_name === 'Create Folder'));
            if (k.menu?.entry)
                break;
            log('Picker interrupted ' + JSON.stringify({attempt, menu: !!k.menu,
                catalogChanged: k.registryApps !== catalog, pending: !!folders.pending,
                unchanged: JSON.stringify(folders.data) === before, grabbed: !!k.grab}));
            check(!attempt && !k.menu && k.registryApps !== catalog && !folders.pending &&
                JSON.stringify(folders.data) === before && k.grab, 'Picker missing without safe registry cancellation');
            all();
            log('Registry changed during folder selection, verified rollback and retrying once');
            yield 500;
        }
        check(k.menu?.entry, 'Picker missing');
        k.menu.entry.text = '  ' + name + '  ';
        for (const id of group.slice(1))
            k.menu.rows.find(row => row.desktopId === id).emit('clicked', 1);
        yield* click(k.menu.ok);
        check(!k.menu && folders.data.folders.length === 1, 'Creation failed');
        const f = folders.data.folders[0];
        check(top(f.id) === position && f.name === name && f.apps.join() === group.join(), 'Creation order or name');
        all();
        log('Corrupt file recovery, native secondary click, multi-select and atomic creation passed');
        log('Fixture ID ' + f.id + ' at ' + position);
        yield 350;
        key(Clutter.KEY_F2);
        yield 450;
        check(k.panel?.entry.visible, 'Rename from main grid');
        key(Clutter.KEY_Escape);
        yield 120;
        yield* click(k.root, 1, true);
        check(!k.panel && k.grab, 'Outside click should dismiss only the folder');
        // Exercise panel geometry with synthetic monitor inputs, without
        // changing the compositor's actual monitor or desktop scale.
        const monitor = k.monitor;
        const theme = k.theme;
        for (const [width, height] of [[1280, 720], [1366, 768], [1600, 900],
            [1920, 1080], [2560, 1440], [3840, 2160]]) {
            for (const scale of [1, 2]) {
                k.monitor = {width, height, x: 0, y: 0};
                k.theme = {scale_factor: scale};
                k.item(f.id);
                const {card, grid: inner} = k.panel;
                check(card.x > 0 && card.y > 0 && card.x + card.width <= width &&
                    card.y + card.height <= height, 'Card outside monitor');
                check(inner.buttons.every(b => b.x >= 0 && b.y >= 0 &&
                    b.x + b.width <= inner.width && b.y + b.height <= inner.spec.footerY),
                    'Folder tile bounds');
                k.dropPanel(true);
            }
        }
        k.monitor = monitor;
        k.theme = theme;
        log('F2 from grid, outside dismissal and 12 panel dimension/scale inputs passed');
        k.item(f.id);
        yield 120;
        global.settings.set_strv('enabled-extensions', [uuid]);
        yield 600;
        check(!Main.panel.statusArea['kant@local'] && !k.panel && !k.grab &&
            Main.modalCount === baseline, 'Disable during folder animation');
        global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
        yield 700;
        check(Main.panel.statusArea['kant@local'], 'Re-enable');
        log('Disable while opening and re-enable passed');
        return;
    }
    const f = folders.data.folders[0];
    check(f?.name === name && top(f.id) === position && f.apps.join() === group.join(), 'Restart persistence');
    const id = f.id;
    const anchor = choose(id);
    yield 200;
    const preview = anchor.get_child().get_first_child();
    check(preview.get_n_children() === 9, 'Wrong preview count');
    const outerPage = grid.page;
    const source = k.glass.source;
    yield* click(anchor);
    check(k.panel?.grid.pages >= 2 && source === k.glass.source, 'Panel or blur invalid');
    yield* click(k.panel.title);
    check(k.panel.entry.visible, 'Title editing');
    k.panel.entry.text = 'cancel';
    key(Clutter.KEY_Escape);
    yield 150;
    check(k.panel && !k.panel.entry.visible && k.panel.name === name, 'Rename cancel');
    key(Clutter.KEY_F2);
    yield 120;
    k.panel.entry.text = '   ';
    key(Clutter.KEY_Return);
    yield 150;
    check(k.panel.entry.visible && k.panel.name === name, 'Whitespace accepted');
    k.panel.entry.text = 'Å工具🧰'.repeat(23);
    key(Clutter.KEY_Return);
    yield 350;
    check(k.panel.name.startsWith('Å工具') && !k.panel.entry.visible, 'Rename failed');
    key(Clutter.KEY_Page_Down);
    yield 450;
    check(k.panel.grid.page === 1 && grid.page === outerPage, 'Keyboard page leaked');
    pointer.notify_discrete_scroll(GLib.get_monotonic_time(), Clutter.ScrollDirection.UP,
        Clutter.ScrollSource.WHEEL);
    yield 450;
    check(k.panel.grid.page === 0, 'Folder wheel');
    pointer.notify_scroll_continuous(GLib.get_monotonic_time(), 12, 0, Clutter.ScrollSource.FINGER, 0);
    yield 600;
    check(k.panel.grid.page === 1 && grid.page === outerPage, 'Touchpad leaked');
    key(Clutter.KEY_Escape);
    yield 400;
    check(!k.panel && k.grab && grid.page === outerPage &&
        grid.buttons[grid.selected % grid.spec.capacity].has_key_focus(), 'Folder focus restoration');
    log('Restart, preview, Unicode rename, Escape, wheel, touchpad, keyboard passed');
    all();
    key(Clutter.KEY_Menu);
    yield 150;
    action(k.menu, 'Add Applications');
    k.menu.rows.find(row => row.desktopId === fixture(17)).emit('clicked', 1);
    k.menu.ok.emit('clicked', 1);
    check(folders.owner(fixture(17)).id === id, 'Add failed');
    const second = folders.create('One', [fixture(18)]);
    k.organised(second);
    k.item(fixture(19), true);
    action(k.menu, 'Add to Folder');
    action(k.menu, 'One');
    check(folders.owner(fixture(19)).id === second, 'Add to existing');
    k.item(second);
    yield 380;
    k.item(fixture(19), true);
    action(k.menu, 'Move to Another Folder');
    k.menu.rows[0].emit('clicked', 1);
    check(folders.owner(fixture(19)).id === id && k.panel.grid.apps.length === 1, 'Move failed');
    k.item(fixture(18), true);
    action(k.menu, 'Remove from Folder');
    check(!k.panel && top(fixture(18)) >= 0 && top(second) < 0, 'Last member removal');
    all();
    k.item(id, true);
    action(k.menu, 'Dissolve Folder');
    k.dismissMenu();
    check(top(id) >= 0, 'Dissolve cancelled');
    log('Add, move, single application, empty removal and confirmation passed');
    k.close();
    yield 400;
    for (const mode of ['wallpaper', 'live', 'cached', 'plain']) {
        settings.set_boolean('blur-enabled', mode !== 'plain');
        if (mode !== 'plain')
            settings.set_string('blur-mode', mode);
        k.open();
        yield 400;
        choose(id);
        yield 100;
        k.item(id);
        yield 90;
        k.closePanel();
        yield 80;
        key(Clutter.KEY_Return);
        yield 450;
        check(k.panel && !k.panel.closing && k.glass.mode === mode, 'Panel reversal ' + mode);
        k.closePanel();
        yield 330;
        k.close();
        yield 320;
    }
    settings.set_boolean('blur-enabled', true);
    settings.set_boolean('animations-enabled', false);
    k.open();
    choose(id);
    yield 180;
    k.item(id);
    check(k.panel.card.opacity === 255 && k.panel.card.scale_x === 1, 'Reduced motion');
    k.closePanel();
    check(!k.panel, 'Immediate close');
    k.close();
    settings.reset('animations-enabled');
    log('All backgrounds, reversal and motion off passed');
    k.open();
    yield 400;
    choose(id);
    yield 200;
    k.item(id);
    yield 350;
    const path = GLib.path_get_dirname(GLib.getenv('KANT_RESULT')) + '/data_home/applications/' + group[0];
    const backup = new TextDecoder().decode(GLib.file_get_contents(path)[1]);
    GLib.unlink(path);
    yield 8000;
    check(!k.panel.grid.apps.some(app => app.get_id() === group[0]) && folders.owner(group[0]), 'Transient removal');
    GLib.file_set_contents(path, backup);
    yield 8000;
    check(k.panel.grid.apps[0].get_id() === group[0], 'Reinstall order');
    k.panel.grid.select(0);
    key(Clutter.KEY_Return);
    yield 850;
    check(!k.panel && !k.grab && GLib.file_test(GLib.path_get_dirname(path) + '/../../activated',
        GLib.FileTest.EXISTS), 'Launch from folder');
    log('Uninstall, reappearance and application launch passed');
    k.open();
    yield 450;
    choose(id);
    yield 300;
    const parentCount = k.root.get_n_children();
    const stored = fileText(folders.file);
    memory('before folder cycles');
    const start = GLib.get_monotonic_time();
    const before = ticks();
    const frames = [];
    let previous = 0;
    const paint = global.stage.connect('after-paint', () => {
        const time = GLib.get_monotonic_time() / 1000;
        if (previous && k.panel?.card.get_transition('opacity'))
            frames.push(time - previous);
        previous = time;
    });
    const count = GLib.getenv('KANT_FOLDER_QUICK') ? 2 : 100;
    for (let i = 1; i <= count; i++) {
        previous = 0;
        k.item(id);
        yield 390;
        check(k.panel, `Interrupted cycle ${i}, launcher ${k.state}, modal count ${Main.modalCount}`);
        check(k.panel.card.scale_x === 1 && k.panel.card.opacity === 255, 'Panel geometry ' + i);
        if (i === 1)
            memory('folder open');
        previous = 0;
        k.closePanel();
        yield 340;
        check(!k.panel && k.root.get_n_children() === parentCount && !k.timer &&
            !k.grid.strip.get_transition('translation-x') && Main.modalCount === baseline + 1, 'Cleanup ' + i);
        if (i % 20 === 0)
            memory('folder cycle ' + i);
    }
    global.stage.disconnect(paint);
    const cpu = 100 * (ticks() - before) / Number(GLib.getenv('KANT_HZ')) /
        ((GLib.get_monotonic_time() - start) / 1e6);
    frames.sort((a, b) => a - b);
    check(fileText(folders.file) === stored, 'Unexpected writes');
    log(`${count} cycles, mean ${frames.reduce((a, b) => a + b, 0) / frames.length} ms, p95 ${frames[Math.floor(frames.length * 0.95)]} ms, CPU ${cpu}%, ${new TextEncoder().encode(stored).length} bytes, ${parentCount} root children`);
    const expected = [...folders.data.folders[0].apps];
    const at = top(id);
    k.item(id, true);
    action(k.menu, 'Dissolve Folder');
    k.menu.ok.emit('clicked', 1);
    check(grid.apps.slice(at, at + expected.length).map(a => a.get_id()).join() === expected.join(), 'Dissolve order');
    all();
    k.close();
    yield 400;
    check(Main.modalCount === baseline && !k.grab && !k.panel, 'Final release');
    log('Dissolve and complete inventory passed');
}
