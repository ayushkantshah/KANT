import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gdk from 'gi://Gdk?version=4.0';
import {shortcutKeys, validShortcut} from '../config/values.js';
import {canonicalShortcut} from '../config/backup.js';

export function checkShortcut(settings, name, accel, proposed = {}) {
    const wanted = canonicalShortcut(accel);
    if (!validShortcut(name, accel) || !wanted)
        throw Error(name === 'rearrange-shortcut' ? 'Use F1 or F3 through F12.' : 'Use Ctrl, Alt or Super with a key.');
    const matches = value => canonicalShortcut(value) === wanted;
    if (shortcutKeys.some(k => k !== name && (proposed[k] ?? settings.get_strv(k)).some(matches)))
        throw Error('Another KANT action already uses this shortcut.');
    if (name === 'rearrange-shortcut')
        return;
    for (const schema of ['desktop.wm.keybindings', 'shell.keybindings', 'mutter.keybindings',
        'mutter.wayland.keybindings', 'settings-daemon.plugins.media-keys']) {
        const source = Gio.SettingsSchemaSource.get_default().lookup('org.gnome.' + schema, true);
        if (!source)
            continue;
        const other = new Gio.Settings({settings_schema: source});
        for (const key of source.list_keys()) {
            if (other.get_value(key).get_type_string() === 'as' && other.get_strv(key).some(matches))
                throw Error('GNOME already uses this shortcut for ' + key + '.');
        }
    }
}

export function shortcut(ui, row, name) {
    const edit = new Gtk.Button({valign: Gtk.Align.CENTER, tooltip_text: 'Record shortcut'});
    const sync = () => {
        const keys = ui.s.get_strv(name);
        edit.label = keys.map(k => {
            const [ok, code, mods] = Gtk.accelerator_parse(k);
            return ok ? Gtk.accelerator_get_label(code, mods) : k;
        }).join(', ') || 'Set shortcut';
    };
    ui.watch(name, sync);
    ui.on(edit, 'clicked', () => {
        const dialog = new Adw.AlertDialog({heading: row.title, body: 'Press a shortcut or Escape to cancel.'});
        dialog.add_response('cancel', 'Cancel');
        const controller = new Gtk.EventControllerKey({propagation_phase: Gtk.PropagationPhase.CAPTURE});
        controller.connect('key-pressed', (_, key, code, state) => {
            if (key === Gdk.KEY_Escape)
                return false;
            const mask = state & Gtk.accelerator_get_default_mod_mask();
            const accel = Gtk.accelerator_name(Gdk.keyval_to_lower(key), mask);
            try {
                checkShortcut(ui.s, name, accel);
                ui.s.set_strv(name, [accel]);
                dialog.close();
            } catch (error) {
                dialog.body = error.message;
            }
            return true;
        });
        dialog.add_controller(controller);
        dialog.present(ui.window);
    });
    row.add_suffix(edit);
    row.activatable_widget = edit;
    row.add_suffix(ui.button('edit-clear-symbolic', 'Clear shortcut', () => ui.s.set_strv(name, [])));
}
