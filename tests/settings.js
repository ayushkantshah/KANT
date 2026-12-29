import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {Backup} from '../extension/src/config/backup.js';

const path = GLib.get_user_config_dir();
if (GLib.getenv('GSETTINGS_BACKEND') !== 'keyfile' || !path.includes('/.dev/recovery-'))
    throw Error('Use scripts/test-recovery');

const s = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.kant'});
const b = new Backup(s, 'test');
const [phase] = ARGV;
const plan = (key, value) => b.plan({
    format: 'KANT', version: 1, scope: 'preferences', preferences: {[key]: value},
});
function check(ok, key) {
    if (!ok)
        throw Error(phase + ' ' + key);
}
let bounds = 0;
const edits = new Map();
for (const key of b.keys) {
    const schema = s.settings_schema.get_key(key);
    const initial = s.get_default_value(key).deepUnpack();
    const type = s.get_value(key).get_type_string();
    const [kind, allowed] = schema.get_range().recursiveUnpack();
    let values;
    let invalid;
    if (kind === 'range') {
        values = allowed;
        invalid = [allowed[0] - 1, allowed[1] + 1, '0'];
    } else if (kind === 'enum') {
        values = allowed;
        invalid = ['invalid', false];
    } else if (type === 'b') {
        values = [true,false];
        invalid = [0,'false'];
    } else if (type === 'as') {
        values = [[], initial];
        invalid = [['bad'], false];
    } else {
        check(key.endsWith('-color'), key);
        values = ['#000000','#ffffff'];
        invalid = ['#fff', 'red'];
    }
    const different = values.find(v => JSON.stringify(v) !== JSON.stringify(initial)) ??
        (key === 'rearrange-shortcut' ? ['F7'] : ['<Super><Alt>' + key[0]]);
    if (phase === 'write') {
        edits.set(key, new GLib.Variant(type, different));
        check(s.get_value(key).equal(s.get_default_value(key)), key);
        for (const v of values) {
            check(plan(key,v).get(key).equal(new GLib.Variant(type,v)), key);
            bounds++;
        }
        for (const bad of invalid) {
            let rejected = false;
            try { plan(key,bad); } catch { rejected = true; }
            check(rejected, key + ' accepted invalid input');
        }
    } else {
        check(s.get_value(key).equal(new GLib.Variant(type,different)), key);
        s.reset(key);
        check(s.get_value(key).equal(s.get_default_value(key)), key);
    }
}
for (const [key,value] of edits)
    check(s.set_value(key, value), key);
Gio.Settings.sync();
print('PASS', phase, b.keys.length, 'settings, bounds and choices', bounds);
