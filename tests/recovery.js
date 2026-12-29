import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {Folders, validate, readLayout} from '../extension/src/folders.js';
import {Backup} from '../extension/src/config/backup.js';

const path = GLib.get_user_config_dir();
if (!path.includes('/.dev/recovery-') || GLib.file_test(path + '/kant', GLib.FileTest.EXISTS) ||
    GLib.getenv('GSETTINGS_BACKEND') !== 'memory')
    throw Error('Disposable configuration required');
GLib.mkdir_with_parents(path + '/kant', 0o700);
const b = new Backup(new Gio.Settings({schema_id: 'org.gnome.shell.extensions.kant'}), 'test');
const prev = b.dir.get_child('folders.json~');
const good = {version: 2, order: ['a.desktop','b.desktop'], folders: [], breaks: []};
const saved = JSON.stringify(good);
const put = (file, text) => GLib.file_set_contents(file.get_path(), text);
const read = file => new TextDecoder().decode(file.load_contents(null)[1]);
const rejects = fn => {
    try { fn(); } catch { return true; }
    return false;
};
let failed = 0;
function test(label, fn) {
    try {
        if (!fn())
            throw Error('unexpected result');
        print('PASS ' + label);
    } catch (e) {
        printerr('FAIL ' + label + ' ' + e);
        failed++;
    }
}
test('missing primary and backup', () => new Folders().data.order.length === 0);
put(prev, saved);
test('protect previous layout against export', () =>
    rejects(() => b.export(prev, 'preferences')) && read(prev) === saved);
put(prev, saved);
for (const raw of ['', '{', 'null', '{"version":42}', '{"version":2,"folders":[]}']) {
    put(b.layout, raw);
    test('recover ' + JSON.stringify(raw), () => JSON.stringify(new Folders().data) === saved &&
        read(b.layout) === raw && read(prev) === saved);
}
const invalid = new TextEncoder().encode(saved);
invalid[saved.indexOf('a.desktop')] = 255;
put(b.layout, invalid);
test('invalid UTF-8 cannot change desktop IDs', () => rejects(() => readLayout(b.layout)) &&
    JSON.stringify(new Folders().data) === saved);
for (const order of [['a.desktop','a.desktop'],['folder:missing'],[''],[null],['io.github.kant.Launcher.desktop']])
    test('reject ' + JSON.stringify(order), () => rejects(() => validate({...good, order})));
put(b.layout, saved);
const alias = Gio.File.new_for_path(path + '/alias');
alias.make_symbolic_link(b.dir.get_path(), null);
test('protect primary through directory alias', () =>
    rejects(() => b.export(alias.get_child('folders.json'), 'preferences')) && read(b.layout) === saved);
put(b.layout, saved);
const link = b.dir.get_child('copy.json');
link.make_symbolic_link(prev.get_path(), null);
test('protect previous through file alias', () =>
    rejects(() => b.export(link, 'preferences')) && read(prev) === saved);
put(prev, saved);
for (const code of [Gio.IOErrorEnum.NO_SPACE,Gio.IOErrorEnum.PERMISSION_DENIED,Gio.IOErrorEnum.CANCELLED]) {
    const model = new Folders();
    model.order = model.data.order;
    const file = model.file;
    model.file = {get_parent: () => file.get_parent(), replace_contents() {
        throw new GLib.Error(Gio.io_error_quark(), code, 'injected write failure');
    }};
    test('rollback write ' + code, () => rejects(() => model.move('a.desktop', {})) &&
        !model.pending && JSON.stringify(model.data) === saved && read(b.layout) === saved);
}
if (failed)
    throw Error(failed + ' recovery failures');
