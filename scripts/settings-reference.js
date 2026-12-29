import Gio from 'gi://Gio';
import {pages, title} from '../extension/src/preferences/catalog.js';

const schema = Gio.SettingsSchemaSource.new_from_directory('extension/schemas', null, false)
    .lookup('org.gnome.shell.extensions.kant', false);
print('# KANT settings reference\n');
print('The table uses stored values. The window displays decimal opacity, brightness, threshold and scale values as percentages. Durations use milliseconds and dimensions use logical pixels. Animation speed is a multiplier.\n');
for (const [page, , groups] of pages) {
    print('## ' + page + '\n');
    for (const [group, description, keys] of groups) {
        print('### ' + group + '\n');
        if (description)
            print(description + '\n');
        print('| Control | GSettings key | Default | Accepted values |\n|---|---|---|---|');
        for (const k of keys.split(' ')) {
            const def = schema.get_key(k);
            const [kind, range] = def.get_range().recursiveUnpack();
            const type = def.get_value_type().dup_string();
            const format = kind === 'range' ? range.join(' – ') : kind === 'enum' ? range.join(', ') :
                {b: 'true, false', s: '#RRGGBB', as: k === 'rearrange-shortcut' ?
                    'F1, F3–F12 or empty' : 'accelerator array or empty'}[type];
            print('| ' + title(k) + ' | `' + k + '` | `' + JSON.stringify(def.get_default_value().deepUnpack()) + '` | ' + format + ' |');
        }
        print('');
    }
}
print('The legacy single-super-key-enabled flag remains reserved and has no effect.');
