import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {graphics} from './glass.js';

const result = GLib.getenv('KANT_RESULT');
const hz = Number(GLib.getenv('KANT_HZ'));
const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
const now = () => GLib.get_monotonic_time() / 1000;
const read = path => new TextDecoder().decode(GLib.file_get_contents('/proc/self/' + path)[1]);
const emit = sample => console.log('K10B ' + JSON.stringify(sample));
function check(ok, message) {
    if (!ok)
        throw Error(message);
}

function engine() {
    const clients = new Map();
    const dir = Gio.File.new_for_path('/proc/self/fdinfo').enumerate_children('standard::name', 0, null);
    for (let file; (file = dir.next_file(null));) {
        try {
            const info = read('fdinfo/' + file.get_name());
            const id = info.match(/^drm-client-id:\s+(\d+)/m)?.[1];
            const ns = info.match(/^drm-engine-render:\s+(\d+) ns/m)?.[1];
            if (id && ns)
                clients.set(id, Number(ns));
        } catch {
            // Transient descriptor.
        }
    }
    dir.close(null);
    return clients.size ? [...clients.values()].reduce((a,b) => a + b) : null;
}

function counters() {
    const gpu = engine();
    const stat = read('stat').split(' ');
    return {cpu: Number(stat[13]) + Number(stat[14]), gpu, t: now()};
}

function memory() {
    const raw = read('smaps_rollup');
    const get = name => Number(raw.match(new RegExp('^' + name + ':\\s+(\\d+)', 'm'))[1]) / 1024;
    const peak = Number(read('status').match(/VmHWM:\s+(\d+)/)[1]) / 1024;
    return {rss: get('Rss'), pss: get('Pss'), priv: get('Private_Clean') + get('Private_Dirty'),
        peak, drm: graphics()};
}

function actors(root) {
    return root ? 1 + root.get_children().reduce((n,a) => n + actors(a), 0) : 0;
}

async function sample(name, ms, h, action = null) {
    const paints = [];
    const signal = global.stage.connect('after-paint', () => paints.push(now()));
    const start = counters();
    action?.();
    const sync = now() - start.t;
    await wait(ms);
    global.stage.disconnect(signal);
    const end = counters();
    const dt = end.t - start.t;
    emit({name, ...memory(), dt, cpu: 100000 * (end.cpu - start.cpu) / hz / dt,
        gpu: start.gpu === null || end.gpu === null ? null : (end.gpu - start.gpu) / (dt * 10000),
        sync, first: paints.length ? paints[0] - start.t : null,
        frames: paints.slice(1).map((t,i) => t - paints[i]), paints: paints.length,
        actors: actors(h?.root), signals: h?.signals.length, mode: h?.glass.mode,
        apps: h?.registryApps?.length, records: h?.grid?.records.size});
}

function closed(h) {
    check(!h.grab && !h.timer && !h.changeTimer && !h.glass.layers && !h.glass.paint &&
        !h.glass.source && !h.signals.length && !h.drag.ctx && !h.drag.flight &&
        !h.search?.empty && !h.root?.visible && !Main.modalCount, 'release');
}

async function stress(uuid, h, suite) {
    const s = h.settings;
    s.set_string('blur-mode', 'cached');
    const long = GLib.getenv('KANT_ENDURANCE') === '1';
    const started = counters();
    const checkpoint = (name, i) => {
        const end = counters();
        const cpu = 100000 * (end.cpu - started.cpu) / (hz * (end.t - started.t));
        emit({name, i, cpu, ...memory(), actors: actors(h.root), signals: h.signals.length,
            pages: h.grid?.records.size, pending: !!h.folders.pending,
            background: !!h.glass.source, bindings: h.bindings.actions.size});
    };
    async function settle(done, name) {
        for (let i = 0; !done() && i < 25; i++)
            await wait(40);
        check(done(), name);
    }
    if (suite === 'cycles') {
        for (let i = 1; i <= (long ? 500 : 200); i++) {
            h.open();
            await wait(320);
            await settle(() => h.state === 'OPEN', 'open');
            h.close();
            await wait(260);
            await settle(() => !h.grab, 'close');
            closed(h);
            if (i === 1 || !(i % 20))
                checkpoint('cycles', i);
        }
    } else if (suite === 'navigation') {
        h.open();
        await wait(600);
        for (let i = 1; i <= (long ? 500 : 200); i++) {
            h.grid.changePage(i % 2 ? 1 : -1);
            await wait(360);
            await settle(() => !h.grid.strip.translation_x, 'slide');
            check(h.grid.page === i % 2 && h.grid.records.size <= 2, 'page');
            if (i === 1 || !(i % 20))
                checkpoint('pages', i);
        }
        const folder = h.folders.create('Stress', h.apps.slice(0,6).map(a => a.get_id()));
        h.organised(folder);
        await wait(400);
        for (let i = 1; i <= (long ? 250 : 100); i++) {
            h.item(folder);
            await wait(350);
            check(h.panel?.id === folder, 'folder open');
            h.closePanel();
            await wait(290);
            await settle(() => !h.panel, 'folder release');
            if (i === 1 || !(i % 10))
                checkpoint('folders', i);
        }
        h.close();
        await wait(500);
    } else if (suite === 'editing') {
        h.open();
        await wait(650);
        for (let i = 1; i <= (long ? 250 : 100); i++) {
            h.search.focus();
            h.search.entry.set_text('zzz kant test ' + (i % 9));
            await wait(145);
            check(h.search.active && h.grid.apps.length, 'hits');
            h.search.clear();
            await wait(170);
            check(!h.search.active && h.grid.apps === h.apps, 'search release');
            if (i === 1 || !(i % 10))
                checkpoint('queries', i);
        }
        // External invalidation may legitimately cancel a gesture. Never
        // deliver a synthetic Return to a dead context or count it as a drop.
        let cancelled = 0;
        const cancel = h.drag.cancel.bind(h.drag);
        h.drag.cancel = immediate => {
            if (h.drag.ctx)
                console.log('KANT cancellation at ' + new Error().stack.split('\n')[1]?.split('/').pop());
            cancel(immediate);
        };
        for (let i = 1; i <= (long ? 200 : 100); i++) {
            const catalog = h.registryApps;
            const layout = h.folders.data;
            const id = h.apps[2].get_id();
            h.drag.press(2, 0, 0, true);
            h.drag.keyboardSlot(4);
            await wait(120);
            if (!h.drag.ctx) {
                check(++cancelled <= 3 && h.registryApps !== catalog && h.folders.data === layout &&
                    h.state === 'OPEN' && h.apps[2]?.get_id() === id &&
                    !h.folders.pending && !h.drag.flight, 'invalid cancellation');
                console.log('KANT retrying cancelled drag ' + i);
                await wait(400);
                i--;
                continue;
            }
            h.drag.key(Clutter.KEY_Return);
            await wait(260);
            await settle(() => !h.folders.pending && h.drag.state === 'IDLE', 'drop');
            check(h.apps[4].get_id() === id, 'persisted move');
            if (i === 1 || !(i % 10))
                checkpoint('drops', i);
        }
        h.drag.cancel = cancel;
        h.close();
        await wait(500);
        for (let i = 1; i <= (long ? 50 : 30); i++) {
            global.settings.set_strv('enabled-extensions', [uuid]);
            await wait(260);
            check(!h.root && !Main.panel.statusArea['kant@local'] && !Main.modalCount, 'disable');
            global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
            await wait(350);
            const ext = Main.extensionManager.lookup('kant@local').stateObj;
            h = ext.launcher;
            check(h.bindings.actions.size === 1 && ext.service.object && Main.panel.statusArea['kant@local'], 'enable');
            if (i === 1 || !(i % 5))
                checkpoint('enable', i);
        }
    } else if (suite === 'defer') {
        for (let i = 0; i < 10; i++) {
            const lazy = [0, 3].includes(i % 4);
            const tag = lazy ? 'late' : 'early';
            let pending = null;
            const build = h.build.bind(h);
            h.build = () => {
                build();
                const index = h.search.index;
                const update = index.update.bind(index);
                index.update = apps => {
                    const indexNow = () => {
                        const start = now();
                        update(apps);
                        emit({name: tag + '-index', cost: now() - start});
                    };
                    if (lazy)
                        pending = indexNow;
                    else
                        indexNow();
                };
            };
            await sample(tag + '-open', 550, h, () => h.open());
            await sample(tag + '-search', 320, h, () => {
                pending?.();
                h.search.focus();
                h.search.entry.set_text('zzz');
            });
            check(h.grid.apps.length === 39, 'first results');
            h.close();
            await wait(420);
            closed(h);
            global.settings.set_strv('enabled-extensions', [uuid]);
            await wait(250);
            global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
            await wait(600);
            h = Main.extensionManager.lookup('kant@local').stateObj.launcher;
            h.settings.set_string('blur-mode', 'cached');
        }
    } else if (suite === 'evict') {
        h.open();
        await wait(550);
        for (let i = 0; i < 10; i++) {
            h.close();
            await wait(400);
            closed(h);
            const evict = i % 2 === 1;
            if (evict) {
                h.discard();
                h.apps = null;
            }
            await sample(evict ? 'discarded' : 'retained', 300, h);
            await sample(evict ? 'rebuilt' : 'reused', 550, h, () => h.open());
        }
        h.close();
        await wait(450);
    } else {
        throw Error('Unknown stress suite');
    }
    await wait(2500);
    closed(h);
    checkpoint(suite + '-end', 0);
}

async function run(uuid) {
    while (Main.layoutManager._startingUp)
        await wait(200);
    Main.overview.hide();
    await wait(4100);
    check(!Main.panel.statusArea['kant@local'], 'baseline');
    const idle = Number(GLib.getenv('KANT_IDLE_MS') || 3000);
    const suite = GLib.getenv('KANT_STRESS');
    if (!suite)
        await sample('disabled', idle);
    const enable = async () => {
        global.settings.set_strv('enabled-extensions', [uuid, 'kant@local']);
        await wait(950);
        return Main.extensionManager.lookup('kant@local').stateObj.launcher;
    };
    const h = await enable();
    const s = h.settings;
    if (GLib.getenv('KANT_FROSTED') === '0')
        s.set_string('icon-style', 'original');
    if (suite)
        return stress(uuid, h, suite);
    await sample('cold', 2600, h);
    await sample('first', 550, h, () => h.open());
    check(h.state === 'OPEN', 'first open');
    await sample('close', 380, h, () => h.close());
    closed(h);
    await wait(500);
    await sample('warm', idle, h);
    for (const mode of ['wallpaper', 'live', 'cached']) {
        s.set_string('blur-mode', mode);
        await sample(mode, 510, h, () => h.open());
        check(h.glass.mode === mode, mode);
        if (mode !== 'cached') {
            h.close();
            await wait(370);
        }
    }
    await sample('page', 390, h, () => h.grid.changePage(1));
    h.grid.changePage(-1);
    await wait(410);
    // Match the key event path before inserting text into Clutter.
    h.search.focus();
    for (const query of ['zzz', 'zzz kant test 1', 'zzz kant test 2', 'zzz', 'zzz kant test 3'])
        await sample('search', 200, h, () => h.search.entry.set_text(query));
    check(h.search.active && h.grid.apps.length, 'search');
    h.search.clear();
    await wait(350);
    const folder = h.folders.create('Probe', h.apps.slice(0, 6).map(a => a.get_id()));
    h.organised(folder);
    await wait(350);
    await sample('folder', 430, h, () => h.item(folder));
    check(h.panel?.id === folder, 'folder');
    h.closePanel();
    await wait(410);
    const drag = () => {
        const d = h.drag;
        d.press(2, 0, 0, true);
        d.keyboardSlot(4);
    };
    await sample('drag', 320, h, drag);
    check(h.drag.ctx?.ghost, 'drag');
    h.drag.cancel(true);
    h.close();
    await wait(450);
    for (let i = 0; i < 5; i++) {
        await sample('reopen', 400, h, () => h.open());
        h.close();
        await wait(340);
        closed(h);
    }
    await sample('settled', 1200, h);
    if (GLib.getenv('KANT_MIXED_IDLE'))
        await sample('mixed-idle', 60000, h);
}

export default class PerformanceProbe extends Extension {
    enable() {
        if (result && GLib.getenv('KANT_DEV_SESSION') && GLib.getenv('GSETTINGS_BACKEND') === 'keyfile')
            run(this.uuid).then(() => GLib.file_set_contents(result, 'PASS'))
                .catch(e => GLib.file_set_contents(result, 'FAIL ' + e + ' ' + e.stack));
    }
    disable() {}
}
