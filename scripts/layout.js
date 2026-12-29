import Gio from 'gi://Gio';
import {Folders, readLayout} from '../extension/src/folders.js';

const [command, path] = ARGV;
const model = new Folders();
const file = path && Gio.File.new_for_commandline_arg(path);
const names = new Map(Gio.AppInfo.get_all().filter(app => app.get_id() !== 'io.github.kant.Launcher.desktop' && app.should_show() && app.get_id())
    .map(app => [app.get_id(), app.get_display_name()]));
const compare = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
const byName = (a, b) => compare.compare(names.get(a) ?? a, names.get(b) ?? b) || a.localeCompare(b);
if (command === 'export') {
    if (model.recovered)
        throw new Error('Unreadable primary layout. Inspect the backup before exporting.');
    const data = model.data;
    if (!model.file.query_exists(null))
        data.order = [...names.keys()].sort(byName);
    const stream = file.create(Gio.FileCreateFlags.PRIVATE, null);
    stream.write_all(new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n'), null);
    stream.close(null);
} else {
    const replacement = command === 'import' ? readLayout(file)
        : command === 'restore' ? readLayout(model.previous) : null;
    model.order = model.data.order;
    model.change(d => {
        if (replacement) {
            Object.assign(d, replacement);
            return;
        }
        if (!['reset', 'reset-keep-folders'].includes(command))
            throw new Error('Unknown layout command');
        const ids = new Set([...names.keys(), ...d.order, ...d.folders.flatMap(f => f.apps)]);
        for (const folder of d.folders) {
            if (command === 'reset')
                ids.delete(folder.id);
            else {
                names.set(folder.id, folder.name);
                for (const member of folder.apps)
                    ids.delete(member);
                folder.apps.sort(byName);
                folder.breaks = [];
            }
        }
        if (command === 'reset')
            d.folders = [];
        d.order = [...ids].sort(byName);
        d.breaks = [];
    });
}
print('KANT layout: ' + command + ' completed');
