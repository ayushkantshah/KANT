import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const now = () => GLib.get_monotonic_time() / 1000;
const log = text => console.log(`[Glass] ${text}`);
const read = path => new TextDecoder().decode(GLib.file_get_contents(path)[1]);

function check(test, text) {
    if (!test)
        throw new Error(text);
}

// Linux may expose several FD aliases for a single DRM client.
export function graphics() {
    const seen = new Set();
    let resident = 0;
    const entries = Gio.File.new_for_path('/proc/self/fdinfo')
        .enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
    for (let file; (file = entries.next_file(null)); ) {
        try {
            const text = read('/proc/self/fdinfo/' + file.get_name());
            const client = text.match(/^drm-client-id:\s+(\d+)/m)?.[1];
            const size = text.match(/^drm-resident-system0:\s+(\d+) (\w+)/m);
            if (!client || seen.has(client) || !size)
                continue;
            seen.add(client);
            resident += Number(size[1]) * ({KiB: 1 / 1024, MiB: 1, B: 1 / 1048576}[size[2]] ?? 0);
        } catch {
            // Descriptors can disappear as we enumerate.
        }
    }
    entries.close(null);
    return seen.size ? resident.toFixed(2) : 'unavailable';
}

function* sample(x, y) {
    let color;
    new Shell.Screenshot().pick_color(x, y).then(([c]) => {
        color = [c.red, c.green, c.blue];
    }).catch(e => console.warn(`[Glass] ${e}`));
    yield 280;
    check(color && color.every(Number.isFinite), 'No rendered sample: ' + color);
    return color;
}

function* transition(kant, opening) {
    const start = now();
    let end = 0;
    const frames = [];
    const signal = global.stage.connect('after-paint', () => {
        if (end)
            return;
        frames.push(now());
        if (kant.grid.content.opacity === (opening ? 255 : 0))
            end = now();
    });
    const visibility = kant.root?.connect('notify::visible', () => {
        if (!opening && !kant.root.visible && !end)
            end = now();
    });
    if (opening)
        kant.open();
    else
        kant.close();
    yield 550;
    for (let frame = 0; !end && frame < 10; frame++)
        yield 35;
    global.stage.disconnect(signal);
    if (visibility)
        kant.root.disconnect(visibility);
    check(end && (opening ? kant.grab : !kant.grab), 'Unfinished transition ' + opening);
    return [end - start, frames.length > 1 ? (end - frames[0]) / (frames.length - 1) : 0];
}

export function* compare(kant, memory, ticks) {
    const settings = kant.glass.config.settings;
    const {width, height, x, y} = Main.layoutManager.primaryMonitor;
    const scene = new St.Widget({x, y, width, height});
    Main.uiGroup.add_child(scene);
    const red = 'background-color: #cf3442;';
    const green = 'background-color: #168463;';
    const block = new St.Widget({width: Math.floor(width / 2), height, style: red});
    scene.style = 'background-color: #385ac9;';
    scene.add_child(block);
    kant.open();
    yield 550;
    kant.close();
    yield 400;
    const px = x + 38;
    const py = y + Math.floor(height / 2);
    yield 450;
    for (const mode of ['plain', 'wallpaper', 'cached', 'live']) {
        settings.set_boolean('blur-enabled', mode !== 'plain');
        settings.set_string('blur-mode', mode === 'plain' ? 'auto' : mode);
        block.style = red;
        yield 350;
        const opening = yield* transition(kant, true);
        check(kant.glass.mode === mode, mode + ' unexpectedly became ' + kant.glass.mode);
        check(kant.glass.layers.width === width && kant.glass.layers.height === height,
            'Incorrect coverage');
        if (mode === 'cached') {
            const texture = kant.glass.source.content.get_texture();
            log('Capture size ' + texture.get_width() + 'x' + texture.get_height());
        }
        const before = yield* sample(px, py);
        if (mode === 'cached' || mode === 'live') {
            const right = yield* sample(x + width - 38, py);
            const middle = yield* sample(x + Math.floor(width / 2), y + height - 5);
            check(right[2] > right[0] && middle[0] > right[0] && middle[0] < before[0],
                'Expected full coverage and blended centre in ' + mode);
        }
        const start = now();
        const cpu = ticks();
        for (let i = 0; i < 15; i++) {
            block.style = i % 2 ? red : green;
            yield 100;
        }
        const load = 100000 * (ticks() - cpu) / Number(GLib.getenv('KANT_HZ')) / (now() - start);
        memory(mode);
        const after = yield* sample(px, py);
        const closing = yield* transition(kant, false);
        log(`${mode} open/close ms ${opening[0].toFixed(1)}/${closing[0].toFixed(1)}, paint intervals ms ${opening[1].toFixed(1)}/${closing[1].toFixed(1)}, CPU ${load.toFixed(2)}%, RGB ${before} -> ${after}`);
        check(!kant.glass.layers && !kant.glass.source && !kant.glass.paint && !kant.signals.length,
            'Resources left behind');
        const frozen = mode === 'cached' || mode === 'wallpaper';
        check(frozen === (before.join() === after.join()), mode + ' unexpected background change');
        kant.open();
        yield 500;
        const next = yield* sample(px, py);
        if (mode === 'cached')
            check(next[1] > next[0] && before[0] > before[1], 'Snapshot did not refresh');
        kant.close();
        yield 350;
    }
    settings.set_string('blur-mode', 'wallpaper');
    const ui = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    const scheme = ui.get_string('color-scheme');
    kant.open();
    yield 500;
    const oldActor = kant.glass.wallpaper.backgroundActor;
    ui.set_string('color-scheme', scheme === 'prefer-dark' ? 'prefer-light' : 'prefer-dark');
    yield 2700;
    check(kant.glass.wallpaper?.backgroundActor !== oldActor && kant.grab, 'Wallpaper did not update');
    kant.close();
    yield 400;
    ui.set_string('color-scheme', scheme);
    yield 1600;
    log('Wallpaper replaced on colour scheme change');
    scene.destroy();
    settings.set_string('blur-mode', 'auto');
    for (const profile of ['efficiency', 'quality', 'balanced', 'adaptive']) {
        settings.set_string('performance-profile', profile);
        kant.open();
        yield 50;
        check(kant.glass.mode === ({quality: 'live', efficiency: 'wallpaper'}[profile] ?? 'cached'),
            'Unexpected profile ' + profile);
        kant.close();
        yield 400;
        check(!kant.grab && !kant.glass.layers, 'Rapid close failed');
    }
    const config = kant.glass.config;
    for (let i = 0; i < 3; i++)
        config.sample([35, 35, 35, 35]);
    check(config.read().mode === 'wallpaper', 'Adaptive did not step down');
    settings.set_string('blur-mode', 'live');
    check(config.read().mode === 'live', 'Manual override ignored');
    for (let i = 0; i < 3; i++)
        config.sample([35, 35, 35, 35]);
    settings.set_string('blur-mode', 'auto');
    check(config.read().mode === 'plain', 'Adaptive final fallback failed');
    settings.set_boolean('adaptive-enabled', false);
    check(config.read().mode === 'cached', 'Adaptive opt-out failed');
    config.penalty = 0;
    settings.set_boolean('adaptive-enabled', true);
    kant.lockdown.set_boolean('disable-save-to-disk', true);
    yield 300;
    kant.open();
    yield 500;
    check(kant.glass.mode === 'wallpaper', 'Capture restriction ignored');
    kant.lockdown.set_boolean('disable-save-to-disk', false);
    yield 300;
    check(!kant.grab && !kant.glass.source, 'Capture policy change did not release content');
    log('Profiles, adaptive logic, policy fallback, snapshot refresh and interrupted transitions passed');
}
