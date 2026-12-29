import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const result = GLib.getenv('KANT_RESULT');
const delay = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

async function capture(name) {
    await delay(620);
    const directory = Gio.File.new_for_path(result).get_parent().get_parent();
    const stream = directory.get_child(name + '.png').create(Gio.FileCreateFlags.PRIVATE, null);
    try {
        await new Shell.Screenshot().screenshot(false, stream);
    } finally {
        stream.close(null);
    }
}

async function run(uuid) {
    await delay(5100);
    Main.overview.hide();
    global.settings.set_strv('enabled-extensions', [uuid,'kant@local']);
    await delay(1300);
    const {launcher: h, settings: s} = Main.extensionManager.lookup('kant@local').stateObj;
    if (GLib.getenv('KANT_FROSTED') === '0')
        s.set_string('icon-style', 'original');
    for (const mode of ['wallpaper', 'cached', 'live']) {
        s.set_string('blur-mode', mode);
        h.open();
        await capture(mode + '-' + h.glass.mode);
        h.close();
        await delay(400);
    }
    s.reset('blur-mode');
    h.open();
    await capture('grid');
    const id = h.apps[0].get_id();
    h.item(id, true);
    await capture('menu');
    h.dismissMenu();
    const f = h.folders.create('Test', h.apps.slice(0, 5).map(a => a.get_id()));
    h.organised(f);
    h.item(f);
    await capture('folder');
    h.dropPanel(true);
    h.search.focus();
    h.search.entry.set_text('ZZZ');
    await capture('search');
    h.close();
    await delay(400);
    GLib.file_set_contents(result, 'PASS');
}

export default class Capture extends Extension {
    enable() {
        if (result && GLib.getenv('KANT_DEV_SESSION') && GLib.getenv('GSETTINGS_BACKEND') === 'keyfile')
            run(this.uuid).catch(e => GLib.file_set_contents(result, 'FAIL ' + e + ' ' + e.stack));
    }

    disable() {}
}
