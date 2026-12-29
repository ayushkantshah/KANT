import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk?version=4.0';
import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {build} from '../extension/src/preferences/window.js';
import {pages} from '../extension/src/preferences/catalog.js';
import {checkShortcut} from '../extension/src/preferences/shortcuts.js';
import {Backup} from '../extension/src/config/backup.js';
import {layout} from '../extension/src/layout.js';

function check(ok, message) {
    if (!ok)
        throw Error(message);
}
function reject(fn) {
    try { fn(); } catch { return; }
    throw Error('Expected rejection');
}
check(GLib.getenv('GSETTINGS_BACKEND') === 'memory' &&
    GLib.get_user_config_dir().includes('/ui-test-'), 'Use ./scripts/test-preferences');
Adw.init();
const s = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.kant'});
const meta = JSON.parse(new TextDecoder().decode(GLib.file_get_contents('extension/metadata.json')[1]));
const w = new Adw.PreferencesWindow();
const ui = build(w, s, meta);
const backup = new Backup(s, meta['version-name']);
const keys = pages.flatMap(p => p[2].flatMap(g => g[2].split(' ')));
check(keys.length === backup.keys.length && backup.keys.every(k => keys.includes(k)), 'Catalog coverage');
const pause = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
async function capture(name, page) {
    w.visible_page_name = page;
    await pause(550);
    const paintable = new Gtk.WidgetPaintable({widget: w});
    // The compositor may still be allocating the new page after a resize.
    let node;
    for (let attempt = 0; attempt < 10; attempt++) {
        const snap = new Gtk.Snapshot();
        paintable.snapshot(snap, w.get_width(), w.get_height());
        node = snap.to_node();
        if (node)
            break;
        await pause(60);
    }
    check(node, 'Empty snapshot');
    const tex = w.get_renderer().render_texture(node, null);
    check(tex.save_to_png('.dev/' + name + '.png'), 'Screenshot');
    print(name, w.get_width(), w.get_height());
}
w.set_default_size(900, 600);
w.present();
await pause(550);
if (GLib.getenv('ADW_DEBUG_HIGH_CONTRAST') === '1') {
    check(Adw.StyleManager.get_default().high_contrast, 'High contrast');
    await capture('kant-contrast', 'General');
    print('PASS high contrast');
} else {
    await capture('kant-general', 'General');
}
Adw.StyleManager.get_default().color_scheme = Adw.ColorScheme.FORCE_DARK;
if (!Adw.StyleManager.get_default().high_contrast) {
    await capture('kant-appearance', 'Appearance');
    await capture('kant-input', 'Input');
    w.set_default_size(520, 440);
    await capture('kant-layout-small', 'Layout');
}
check(w.child_focus(Gtk.DirectionType.TAB_FORWARD), 'Keyboard focus traversal');
for (const key of keys) {
    const schema = s.settings_schema.get_key(key);
    const initial = s.get_default_value(key);
    check(s.get_value(key).equal(initial), 'Initial ' + key);
    const widget = ui.widgets.get(key);
    const [kind, values] = schema.get_range().recursiveUnpack();
    const type = initial.get_type_string();
    if (type === 'b')
        widget.active = !widget.active;
    else if (type === 'as')
        s.set_strv(key, initial.deepUnpack().length ? [] : ['<Super><Alt>j']);
    else if (kind === 'enum')
        widget.selected = (widget.selected + 1) % values.length;
    else if (type === 's') {
        const rgba = new Gdk.RGBA();
        rgba.parse('#f09a91');
        widget.rgba = rgba;
    } else {
        widget.set_value(widget.get_value() === widget.adjustment.upper
            ? widget.adjustment.lower : widget.adjustment.upper);
    }
    check(!s.get_value(key).equal(initial), 'Update ' + key);
    s.reset(key);
    check(s.get_value(key).equal(initial), 'Reset ' + key);
}
print('PASS controls and resets', keys.length);
reject(() => checkShortcut(s, 'open-shortcut', '<Super>space'));
reject(() => checkShortcut(s, 'open-shortcut', '<Super><Alt>space'));
reject(() => checkShortcut(s, 'open-shortcut', 'k'));
checkShortcut(s, 'open-shortcut', '<Super><Alt>o');
const file = Gio.File.new_for_path(GLib.get_user_config_dir() + '/test.json');
for (const scope of ['appearance', 'preferences', 'layout', 'complete']) {
    backup.export(file, scope);
    backup.restore(backup.read(file));
}
for (const [k,v] of [['blur-mode','invalid'],['drag-enabled',0],['label-color','bad'],
    ['open-shortcut',['k']],['unknown-key',false]]) {
    const bad = backup.snapshot('complete');
    bad.preferences[k] = v;
    reject(() => backup.restore(bad));
}
const conflicting = backup.snapshot('preferences');
conflicting.preferences['open-shortcut'] = ['<Alt><Super>space'];
reject(() => backup.plan(conflicting));
conflicting.preferences['open-shortcut'] = ['<Super>k', '<super>K'];
reject(() => backup.plan(conflicting));
const previousLayout = backup.dir.get_child('folders.json~');
backup.layout.move(previousLayout, Gio.FileCopyFlags.NONE, null, null);
GLib.file_set_contents(previousLayout.get_path(), JSON.stringify({
    version: 2, folders: [], order: ['survivor.desktop'], breaks: [],
}));
check(backup.snapshot('complete').layout.order[0] === 'survivor.desktop', 'Previous layout omitted');
const config = backup.snapshot('complete');
config.layout.order = ['example.desktop'];
config.preferences['icon-size'] = 142;
backup.restore(config);
check(s.get_int('icon-size') === 142, 'Restore');
ui.reset(['icon-size']);
ui.reset(keys);
check(backup.snapshot('layout').layout.order[0] === 'example.desktop', 'Reset changed layout');
backup.resetLayout();
backup.restore(backup.read(backup.recovery));
check(backup.snapshot('layout').layout.order[0] === 'example.desktop', 'Recovery');
for (const value of [-1, 192.1, '128', null, 5000000000]) {
    config.preferences['icon-size'] = value;
    reject(() => backup.restore(config));
}
config.preferences['icon-size'] = 100;
config.layout.order.push('example.desktop');
reject(() => backup.restore(config));
check(s.get_int('icon-size') === 96, 'Partial restore');
print('PASS backup scopes, recovery, rejection, shortcuts');
s.set_boolean('custom-grid', true);
for (const k of ['grid-columns','grid-rows','icon-size','margin-top','margin-bottom','margin-side',
    'row-gap','column-gap','label-gap','dot-size','dot-spacing'])
    s.set_int(k, s.settings_schema.get_key(k).get_range().recursiveUnpack()[1][1]);
for (const [width,height] of [[1280,720],[1366,768],[1920,1080],[2560,1440],[3840,2160]]) {
    for (const scale of [1, 1.25, 1.5, 2]) {
        const spec = layout(width, height, scale, 34 * scale, false, 80, s);
        const [x,y] = spec.position(spec.capacity - 1);
        check(x >= 0 && y >= 0 && x + spec.tileW <= width && y + spec.tileH <= spec.footerY &&
            spec.icon >= 1, 'Grid fit ' + [width, height, scale]);
    }
}
print('PASS 20 extreme grid inputs');
const widgetCount = ui.widgets.size;
w.close();
await pause(200);
check(!ui.window && ui.cancellable.is_cancelled(), 'Window operations still live');
s.set_int('label-size', 19);
const reopened = new Adw.PreferencesWindow();
const again = build(reopened, s, meta);
reopened.present();
await pause(450);
check(again === ui && again.widgets.size === widgetCount && again.widgets.get('label-size').get_value() === 19,
    'Controls not refreshed on quick reopen');
check(reopened.visible_page_name === 'General', 'Wrong page on quick reopen');
reopened.close();
await pause(2350);
check(!again.window && !again.widgets.size && !again.handlers.length && !again.signals.length &&
    !again.pages.length && !again.owner && !again.closeSource, 'Detached controls retained');
print('PASS reopen, settings synchronization and expiry');
