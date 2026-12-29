import GLib from 'gi://GLib';
import {SearchIndex} from '../extension/src/searchIndex.js';
import {pageStarts} from '../extension/src/arrangement.js';

function timed(fn) {
    const t = GLib.get_monotonic_time();
    fn();
    return (GLib.get_monotonic_time() - t) / 1000;
}

for (const count of [106, 2000]) {
    let calls = 0;
    const apps = Array.from({length: count}, (_, i) => ({
        get_id() { calls++; return 'probe' + i + '.desktop'; },
        get_name: () => 'Workspace editor ' + i,
        get_app_info: () => ({
            get_description: () => 'Graphical utility',
            get_keywords: () => ['desktop','tools'],
        }),
    }));
    for (let run = 0; run <= 5; run++) {
        const index = new SearchIndex();
        const build = timed(() => index.update(apps));
        const refresh = timed(() => index.update(apps));
        calls = 0;
        const pages = timed(() => {
            for (let j = 0; j < 200; j++) {
                const starts = pageStarts(apps, [], 28);
                if (starts.length !== Math.ceil(count / 28))
                    throw Error('wrong page count');
            }
        });
        if (run)
            print(JSON.stringify({count, build, refresh, pages, calls,
                bytes: new TextEncoder().encode(JSON.stringify(index.apps)).length}));
    }
}
