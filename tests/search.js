import GLib from 'gi://GLib';
import {SearchIndex, defaults, normalize} from '../extension/src/searchIndex.js';

const index = new SearchIndex();
const app = (id, name, fields = {}) => ({
    get_id: () => id + '.desktop', get_name: () => name,
    get_app_info: () => ({
        get_generic_name: () => fields.generic, get_keywords: () => fields.keys,
        get_display_name: () => fields.display, get_executable: () => fields.exe,
        get_description: () => fields.desc, get_categories: () => fields.categories,
    }),
});
const fixtures = [
    app('mozilla', 'Firefox', {keys: ['browser', 'web'], exe: '/usr/bin/firebird', desc: 'Surf the internet'}),
    app('blend', 'Blender', {keys: ['3D']}), app('code', 'Visual Studio Code'),
    app('calc', 'Calculator'), app('term', 'Terminal'), app('z', 'Google Chrome', {generic: 'Web Browser'}),
    app('lo', 'LibreOffice Calc', {keys: ['spreadsheet']}), app('cafe', 'Café'),
    app('mod', 'LibreOffice Math'), app('str', 'Straße'), app('jp', '日本語'),
    app('dev', 'औज़ार'), app('de', 'Dateien', {display: 'Files'}),
    app('nil', ''), app('xyz', 'Map', {categories: 'Geography;'}),
    app('aa', 'Alpha Browser'), app('bb', 'Beta Browser'), app('aa', 'Alpha Browser'),
    app('plus', 'C++'), app('literal', 'a.b'), app('no', 'acb'),
];
index.update(fixtures);
index.updateFolders([{id: 'folder:1', name: 'Development'}]);
let total = 0;
function check(ok) {
    if (!ok)
        throw new Error('Search assertion ' + (total + 1));
    total++;
}
for (const [query, id] of [
    ['firefox', 'mozilla'], ['FIREFOX', 'mozilla'], ['fire', 'mozilla'], ['fox', 'mozilla'],
    ['firfox', 'mozilla'], ['blnder', 'blend'], ['vsc', 'code'], ['gc', 'z'], ['lm', 'mod'],
    ['studio code', 'code'], ['studio', 'code'], ['stud', 'code'], ['code vis', 'code'],
    [' VISUAL_studio-   CODE ', 'code'], ['calc', 'calc'], ['calclator', 'calc'],
    ['spreadsheet', 'lo'], ['termnal', 'term'], ['3d', 'blend'], ['cafe', 'cafe'],
    ['strasse', 'str'], ['日本', 'jp'], ['औज़ार', 'dev'], ['files', 'de'],
    ['internet', 'mozilla'], ['firebird', 'mozilla'], ['mozilla', 'mozilla'],
    ['geography', 'xyz'], ['c++', 'plus'], ['a.b', 'literal'], ['fire web', 'mozilla'],
])
    check(index.find(query)[0] === id + '.desktop');
for (const q of ['', '   ', 'x'.repeat(100000), '.*[()$^]', 'zxqwv', 'fx', 'fox badmissing'])
    check(!index.find(q).length);
check(index.find('development')[0] === 'folder:1');
check(!index.find('development', {...defaults, folder: false}).length);
check(!index.find('firfox', {...defaults, fuzzy: false}).length);
check(!index.find('vsc', {...defaults, abbreviation: false}).length);
check(!index.find('spreadsheet', {...defaults, keyword: false}).length);
check(!index.find('internet', {...defaults, description: false}).length);
check(normalize('औज़ार') !== normalize('औजार'));
check(index.find('browser').join() === 'aa.desktop,bb.desktop,z.desktop,mozilla.desktop');
check(index.find('browser').join() === index.find('browser').join());
check(index.find('a.b').length === 1);
check(index.apps.length === fixtures.length - 1);
// AppSystem may reuse an ID while replacing the metadata or its boundaries.
const changed = new SearchIndex();
changed.update([app('same', 'Editor', {keys: ['alpha']})]);
const original = changed.apps[0];
changed.update([app('same', 'Editor', {keys: ['alpha']})]);
check(changed.apps[0] === original);
changed.update([app('same', 'Editor', {keys: ['beta']})]);
check(!changed.find('alpha').length && changed.find('beta')[0] === 'same.desktop');
changed.update([app('same', 'Edit', {display: 'or', keys: ['beta']})]);
check(changed.apps[0].title === 'Edit');
print('PASS: ' + total + ' search checks');
for (const count of [100, 250, 500, 1000, 2000]) {
    const items = Array.from({length: count}, (_, i) =>
        app('org.local.tool' + i, (i % 7 ? 'Workspace Editor ' : 'Terminal Console ') + i,
            {keys: ['desktop', 'tools'], desc: 'A lightweight graphical utility'}));
    index.update(items);
    const measure = query => {
        const samples = [];
        for (let n = 0; n < 45; n++) {
            const start = GLib.get_monotonic_time();
            index.find(query);
            if (n >= 5)
                samples.push((GLib.get_monotonic_time() - start) / 1000);
        }
        samples.sort((a,b) => a-b);
        return [samples[20], samples[37]];
    };
    print(count, 'normal median/p95 ms', measure('term'), 'fuzzy', measure('termnal'),
        'bytes serialized', new TextEncoder().encode(JSON.stringify(index.apps)).length);
}
