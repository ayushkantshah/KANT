import GLib from 'gi://GLib';
import {Folders, validate, folderName} from '../extension/src/folders.js';
import {pageStarts} from '../extension/src/arrangement.js';

function check(ok, message) {
    if (!ok)
        throw new Error(message);
}

const path = GLib.get_user_config_dir();
check(path.includes('/.dev/model-') && !GLib.file_test(path + '/kant', GLib.FileTest.EXISTS), 'Use ./scripts/test --model');
const apps = Array.from({length: 87}, (_, i) => ({get_id: () => i + '.desktop'}));
const ids = apps.map(app => app.get_id());
const initialSeed = 601;
let seed = initialSeed;
print('model seed', initialSeed);
const pick = list => list[(seed = seed * 16807 % 2147483647) % list.length];
const key = 'folder:' + GLib.uuid_string_random();
GLib.mkdir_with_parents(path + '/kant', 0o700);
const file = path + '/kant/folders.json';
GLib.file_set_contents(file, JSON.stringify({version: 1, folders: [{id: key, name: '保管', apps: ids.slice(0, 3)}],
    order: [key, ...ids.slice(3)]}));
const m = new Folders();
check(m.legacy && m.project(apps)[0].members.length === 3, 'Migration');
m.move(ids[3], {newPage: true});
check(m.data.breaks[0] === ids[3] && m.data.folders[0].name === '保管', 'Page and Unicode');
check(pageStarts([], [], 8).length === 0, 'Empty pages');
m.move(ids[3], {before: ids[3], join: true});
check(!m.data.breaks.length, 'Remove explicit last page');
m.move(ids[3], {newPage: true});
check(m.project(apps.slice(3))[0].members.length === 0, 'Missing applications');
check(m.project(apps)[0].members.length === 3, 'Membership recovery');
const stale = new Folders();
stale.project(apps);
GLib.usleep(10000);
m.rename(key, 'Updated');
function reject(fn) {
    let rejected = false;
    try { fn(); } catch { rejected = true; }
    check(rejected, 'Expected rejection');
}
reject(() => stale.rename(key, 'Lost update'));
reject(() => m.move(key, {folder: key}));
reject(() => m.move(ids[2], {before: 'missing.desktop'}));
reject(() => m.change(d => d.order.push(ids[0])));
reject(() => validate({...m.data, breaks: ['bogus']}));
check(m.data.folders[0].name === 'Updated', 'Rollback');
const names = ['नमस्ते', '∫π∞', '🧭', '  精密  ', 'x'.repeat(320), 'A/B <&>'];
reject(() => folderName('  '));
const hidden = new Set();
for (let n = 0; n < 10000; n++) {
    try {
        const d = m.data;
        const id = pick([...ids, ...d.folders.map(f => f.id)]);
        const targets = d.order.filter(k => k !== id && !k.startsWith('folder:'));
        const folder = id.startsWith('folder:') ? null : pick([null, null, ...d.folders]);
        if (n % 13 === 0) {
            const app = pick(apps);
            if (!hidden.delete(app))
                hidden.add(app);
        } else if (n % 17 === 0 && d.folders.length) {
            const f = pick(d.folders);
            const name = pick(names);
            m.rename(f.id, name);
            check(m.data.folders.find(item => item.id === f.id).name === folderName(name), 'Rename');
        } else if (n % 19 === 0) {
            const before = JSON.stringify(d);
            reject(() => m.change(draft => {
                draft.order.reverse();
                throw Error('Cancelled');
            }));
            check(before === JSON.stringify(m.data), 'Cancelled transaction');
        } else if (n % 7 === 0 && targets.length && !id.startsWith('folder:'))
            m.move(id, {group: pick(targets)});
        else if (n % 9 === 0 && d.folders.length)
            m.dissolve(pick(d.folders).id);
        else
            m.move(id, {folder: folder?.id, before: pick([...(folder?.apps ?? d.order).filter(i => i !== id), null]),
                newPage: n % 11 === 0});
        validate(m.data);
        const stored = [...m.data.order.filter(k => !k.startsWith('folder:')), ...m.data.folders.flatMap(f => f.apps)];
        check(stored.length === ids.length && ids.every(id => stored.includes(id)), 'Stored inventory');
        const visible = apps.filter(a => !hidden.has(a));
        const items = m.project(visible);
        const all = items.flatMap(a => a.members ?? [a]).map(a => a.get_id());
        check(all.length === visible.length && visible.every(a => all.includes(a.get_id())), 'Inventory ' + n);
        check(JSON.stringify(new Folders().data) === JSON.stringify(m.data), 'Round trip ' + n);
        for (const capacity of [1, 6, 12, 35, 100]) {
            const starts = pageStarts(items, m.data.breaks, capacity);
            check(!items.length || starts[0] === 0 && starts.every((s, i) => (starts[i + 1] ?? items.length) - s <= capacity &&
                (starts[i + 1] ?? items.length) > s), 'Page bounds');
        }
    } catch (error) {
        throw Error('Seed ' + initialSeed + ', operation ' + n + ', state ' + seed + ': ' + error);
    }
}
// Simulate another writer after a drag begins. The stale async drop must
// return to its old model without replacing the new document on disk.
const racing = new Folders();
racing.project(apps);
const original = JSON.stringify(racing.data);
GLib.usleep(10000);
m.change(d => d.order.reverse());
const winner = new TextDecoder().decode(GLib.file_get_contents(file)[1]);
let rolledBack = false;
const loop = new GLib.MainLoop(null, false);
racing.move(ids[0], {newPage: true}, () => {
    rolledBack = true;
    loop.quit();
});
GLib.timeout_add(GLib.PRIORITY_DEFAULT, 3000, () => {
    loop.quit();
    return GLib.SOURCE_REMOVE;
});
loop.run();
check(rolledBack && !racing.pending && original === JSON.stringify(racing.data) &&
    winner === new TextDecoder().decode(GLib.file_get_contents(file)[1]), 'Async rollback');
const backup = GLib.file_get_contents(file + '~')[1];
GLib.file_set_contents(file, '{bad');
const recovered = new Folders();
check(recovered.recovered && JSON.stringify(recovered.data) === new TextDecoder().decode(backup).trim(), 'Recovery');
recovered.project(apps);
recovered.change(d => d.order.reverse());
check(new TextDecoder().decode(GLib.file_get_contents(file + '~')[1]) === new TextDecoder().decode(backup), 'Lost backup');
print('PASS: 10000 seeded operations, inventory, migration, rollback, recovery, reload and 5 capacities');
