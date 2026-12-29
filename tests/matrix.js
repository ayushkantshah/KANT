import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {layout} from '../extension/src/layout.js';

if (GLib.getenv('GSETTINGS_BACKEND') !== 'memory')
    throw Error('Use scripts/qa matrix');
const s = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.kant'});
let total = 0;
const displays = [[1024,768],[1280,720],[1366,768],[1600,900],[1920,1080],[1920,1200],
    [2560,1440],[3440,1440],[3840,2160],[768,1024]];
for (const profile of ['default','maximum','minimum']) {
    if (profile !== 'default') {
        s.set_boolean('custom-grid', true);
        for (const key of s.settings_schema.list_keys()) {
            const schema = s.settings_schema.get_key(key);
            const [kind, values] = schema.get_range().recursiveUnpack();
            if (kind === 'range' && s.get_value(key).get_type_string() === 'i')
                s.set_int(key, values[profile === 'maximum' ? 1 : 0]);
        }
    }
    for (const [w,h] of displays) {
        for (const scale of [1,1.25,1.5,1.75,2]) {
            for (const position of ['top','bottom']) {
                s.set_string('indicator-position', position);
                const spec = layout(w,h,scale,34 * scale,false,80,s);
                const tiles = [];
                const check = ok => {
                    if (!ok)
                        throw Error(JSON.stringify({profile,w,h,scale,position,spec,tiles}));
                };
                check(spec.icon > 0 && spec.capacity === spec.cols * spec.rows && spec.capacity > 0);
                for (let i = 0; i < spec.capacity; i++) {
                    const [x,y] = spec.position(i);
                    const right = x + spec.tileW;
                    const bottom = y + spec.tileH;
                    check(x >= 0 && y >= 80 * scale && right <= w && bottom <= h);
                    check(bottom <= spec.footerY || y >= spec.footerY + spec.dot);
                    check(tiles.every(t => x >= t.right || y >= t.bottom || right <= t.x || bottom <= t.y));
                    tiles.push({x,y,right,bottom});
                }
                total++;
            }
        }
    }
}
print('PASS grid geometry', total);
