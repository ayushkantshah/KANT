import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import {title, choices} from './catalog.js';
import {shortcut} from './shortcuts.js';
import {colour} from '../config/values.js';

export function control(ui, key) {
    const s = ui.s;
    const def = s.settings_schema.get_key(key);
    const type = def.get_value_type().dup_string();
    const [kind, values] = def.get_range().recursiveUnpack();
    const row = new Adw.ActionRow({title: title(key)});
    const add = widget => {
        widget.valign = Gtk.Align.CENTER;
        row.add_suffix(widget);
        row.activatable_widget = widget;
        ui.widgets.set(key, widget);
    };
    if (type === 'b') {
        const sw = new Gtk.Switch();
        add(sw);
        s.bind(key, sw, 'active', 0);
    } else if (kind === 'enum') {
        const drop = new Gtk.DropDown({model: Gtk.StringList.new(choices[key] ?? values.map(title))});
        add(drop);
        ui.watch(key, () => drop.selected = values.indexOf(s.get_string(key)));
        ui.on(drop, 'notify::selected', () => {
            if (values[drop.selected] && values[drop.selected] !== s.get_string(key))
                s.set_string(key, values[drop.selected]);
        });
    } else if (type === 'as') {
        shortcut(ui, row, key);
    } else if (type === 's') {
        const picker = new Gtk.ColorDialogButton({dialog: new Gtk.ColorDialog({with_alpha: false})});
        add(picker);
        ui.watch(key, () => {
            const c = new Gdk.RGBA();
            c.parse(colour(s, key));
            picker.rgba = c;
        });
        ui.on(picker, 'notify::rgba', () => {
            const c = picker.rgba;
            const str = '#' + [c.red, c.green, c.blue].map(x =>
                Math.round(x * 255).toString(16).padStart(2, '0')).join('');
            if (str !== s.get_string(key).toLowerCase())
                s.set_string(key, str);
        });
    } else {
        const speed = key === 'animation-speed';
        const factor = type === 'd' && !speed ? 100 : 1;
        const unit = speed ? '×' : factor === 100 ? '%' : /duration|delay|cooldown/.test(key)
            ? ' ms' : /columns|rows/.test(key) ? '' : ' px';
        const scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL,
            values[0] * factor, values[1] * factor, speed ? 0.05 : 1);
        scale.set_size_request(134, -1);
        scale.set_round_digits(speed ? 2 : 0);
        add(scale);
        let syncing = false;
        ui.watch(key, () => {
            syncing = true;
            scale.set_value(s.get_value(key).unpack() * factor);
            row.subtitle = Number(scale.get_value().toFixed(2)) + unit;
            syncing = false;
        });
        ui.on(scale, 'value-changed', () => {
            if (syncing)
                return;
            const value = scale.get_value();
            row.subtitle = Number(value.toFixed(2)) + unit;
            if (type === 'i')
                s.set_int(key, Math.round(value));
            else
                s.set_double(key, value / factor);
        });
    }
    row.add_suffix(ui.button('edit-undo-symbolic', 'Reset ' + title(key), () => s.reset(key)));
    return row;
}
