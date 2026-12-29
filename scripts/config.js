import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Backup} from '../extension/src/config/backup.js';

const meta = JSON.parse(new TextDecoder().decode(GLib.file_get_contents('extension/metadata.json')[1]));
const backup = new Backup(new Gio.Settings({schema_id: meta['settings-schema']}), meta['version-name']);
const [operation, argument, path] = ARGV;
if (operation === 'export') {
    const file = Gio.File.new_for_commandline_arg(path);
    if (file.query_exists(null))
        throw Error('Choose an unused file name');
    backup.export(file, argument);
} else if (operation === 'restore' || operation === 'recover') {
    const file = operation === 'recover' ? backup.recovery : Gio.File.new_for_commandline_arg(argument);
    backup.restore(backup.read(file));
} else {
    throw Error('Unknown command');
}
print('KANT configuration ' + operation + ' complete');
