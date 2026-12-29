import Atk from 'gi://Atk';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

function textLabel(text) {
    const label = new St.Label({text, x_expand: true});
    label.clutter_text.single_line_mode = true;
    label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return label;
}

// Keep menus inside the existing Shell grab. A reactive cover blocks clicks
// on the launcher while an entry or a scrollable selection list owns focus.
export class FolderMenu {
    constructor(host, title, anchor = null) {
        this.host = host;
        this.rows = [];
        this.controls = [];
        this.index = 0;
        const {width, height} = host.monitor;
        const s = this.scale = host.theme.scale_factor;
        this.layer = new St.Widget({width, height, reactive: true,
            style_class: anchor ? null : 'kant-dialog-cover'});
        host.root.add_child(this.layer);
        this.anchor = anchor;
        this.box = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL, style_class: 'kant-menu', reactive: true,
            width: Math.min(width - 20 * s, (anchor ? 306 : 474) * s),
            accessible_role: anchor ? Atk.Role.MENU : Atk.Role.DIALOG, accessible_name: title,
        });
        this.layer.add_child(this.box);
        this.heading = textLabel(title);
        this.heading.style_class = 'kant-heading';
        this.box.add_child(this.heading);
        this.list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL});
        this.scroll = new St.ScrollView({y_expand: true, overlay_scrollbars: true});
        this.scroll.set_policy(St.PolicyType.NEVER, St.PolicyType.AUTOMATIC);
        this.scroll.set_child(this.list);
        this.box.add_child(this.scroll);
    }

    nameField() {
        this.entry = new St.Entry({text: 'Folder', style_class: 'kant-entry',
            can_focus: true, accessible_name: 'New folder name'});
        this.entry.clutter_text.set_max_length(128);
        this.box.insert_child_at_index(this.entry, 1);
        this.controls.push(this.entry);
        this.entry.clutter_text.connect('key-focus-in', () => { this.index = 0; });
    }

    row(name, action, enabled = true, parent = this.list) {
        const label = textLabel(name);
        const button = new St.Button({
            style_class: 'kant-action', child: label, can_focus: enabled, reactive: enabled,
            accessible_name: name, x_expand: true, opacity: enabled ? 255 : 155,
        });
        parent.add_child(button);
        if (parent === this.list)
            this.rows.push(button);
        if (enabled) {
            this.controls.push(button);
            button.connect('key-focus-in', () => { this.index = this.controls.indexOf(button); });
            button.connect('clicked', () => {
                try {
                    action(button);
                } catch (error) {
                    this.heading.text = error.message;
                    console.warn('[KANT] ' + error.message);
                }
            });
        }
        return button;
    }

    actions(name, accept) {
        const footer = new St.BoxLayout({style_class: 'kant-actions', x_expand: true});
        this.box.add_child(footer);
        this.row('Cancel', () => this.host.dismissMenu(), true, footer);
        this.ok = this.row(name, accept, true, footer);
        this.ok.add_style_class_name('kant-primary');
    }

    show() {
        const {width, height, x, y} = this.host.monitor;
        const s = this.scale;
        const w = this.box.width;
        const h = Math.min(height - 16 * s, 600 * s,
            (78 + (this.entry ? 56 : 0) + (this.ok ? 54 : 0) + 44 * this.rows.length) * s);
        this.box.height = h;
        let left = (width - w) / 2;
        let top = (height - h) / 2;
        if (this.anchor) {
            const [ax, ay] = this.anchor.get_transformed_position();
            if (Number.isFinite(ax + ay)) {
                left = ax - x + this.anchor.width * 0.65;
                top = ay - y + this.anchor.height * 0.5;
            }
        }
        this.box.set_position(Math.round(Math.max(8 * s, Math.min(left, width - w - 8 * s))),
            Math.round(Math.max(8 * s, Math.min(top, height - h - 8 * s))));
        this.focus(0);
        this.entry?.clutter_text.set_selection(0, -1);
    }

    focus(index) {
        this.index = (index + this.controls.length) % this.controls.length;
        const target = this.controls[this.index];
        if (target === this.entry) {
            this.entry.clutter_text.grab_key_focus();
        } else {
            target.grab_key_focus();
            if (target.get_parent() === this.list) {
                const a = this.scroll.get_vadjustment();
                if (target.y < a.value)
                    a.value = target.y;
                else if (target.y + target.height > a.value + a.page_size)
                    a.value = target.y + target.height - a.page_size;
            }
        }
    }

    key(event) {
        const key = event.get_key_symbol();
        const shift = event.get_state() & Clutter.ModifierType.SHIFT_MASK;
        if (key === Clutter.KEY_Escape)
            this.host.dismissMenu();
        else if (key === Clutter.KEY_Tab || key === Clutter.KEY_ISO_Left_Tab)
            this.focus(this.index + (shift ? -1 : 1));
        else if (key === Clutter.KEY_Down || key === Clutter.KEY_Up)
            this.focus(this.index + (key === Clutter.KEY_Up ? -1 : 1));
        else if (this.entry?.clutter_text.has_key_focus()) {
            if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter)
                this.ok.emit('clicked', 1);
            else
                return Clutter.EVENT_PROPAGATE;
        } else if ([Clutter.KEY_Return, Clutter.KEY_KP_Enter, Clutter.KEY_space].includes(key))
            this.controls[this.index].emit('clicked', 1);
        return Clutter.EVENT_STOP;
    }

    destroy() {
        this.layer.destroy();
    }
}

export function context(host, item, anchor) {
    const id = item.get_id();
    const folders = host.folders;
    const menu = host.menu = new FolderMenu(host, item.get_name(), anchor);
    function open(rename = false) {
        host.dismissMenu();
        host.item(id, false, rename);
    }
    if (item.folder) {
        menu.row('Open', () => open());
        menu.row('Rename', () => open(true));
        menu.row('Add Applications', () => picker(host, item));
        menu.row('Dissolve Folder', () => {
            host.dismissMenu(false);
            const confirm = host.menu = new FolderMenu(host, 'Dissolve ' + item.get_name() + '?');
            confirm.row('All apps will return to the launcher.', null, false);
            confirm.actions('Dissolve', () => {
                folders.dissolve(id);
                host.organised(item.members[0]?.get_id());
            });
            confirm.show();
        });
    } else {
        menu.row('Open', () => open());
        const member = folders.owner(id);
        if (!member)
            menu.row('Create Folder', () => picker(host, item));
        const targets = folders.data.folders.filter(f => f !== member);
        const name = member ? 'Move to Another Folder' : 'Add to Folder';
        menu.row(name, () => {
            host.dismissMenu(false);
            const chooser = host.menu = new FolderMenu(host, name);
            for (const target of targets) {
                chooser.row(target.name, () => {
                    folders.add(target.id, [id]);
                    host.organised(target.id);
                });
            }
            chooser.show();
        }, targets.length > 0);
        if (member) {
            menu.row('Remove from Folder', () => {
                folders.remove(id);
                host.organised(id);
            });
        }
        const info = item.get_app_info();
        for (const action of info.list_actions()) {
            menu.row(info.get_action_name(action), () => {
                host.dismissMenu();
                host.launch(id, action);
            });
        }
    }
    menu.show();
}

function picker(host, item) {
    host.dismissMenu(false);
    const create = !item.folder;
    const menu = host.menu = new FolderMenu(host, create ? 'Create Folder' : 'Add Applications');
    const selected = new Set(create ? [item.get_id()] : []);
    if (create)
        menu.nameField();
    for (const app of host.registryApps) {
        const id = app.get_id();
        const owner = host.folders.owner(id);
        const fixed = !!owner || selected.has(id);
        const name = app.get_name() + (owner ? '  ·  ' + owner.name : '');
        const caption = () => (selected.has(id) || owner?.id === item.get_id() ? '✓  ' : '    ') + name;
        const row = menu.row(caption(), button => {
            if (selected.has(id))
                selected.delete(id);
            else
                selected.add(id);
            button.get_child().text = caption();
            button.accessible_name = caption();
        }, !fixed);
        row.desktopId = id;
    }
    menu.actions(create ? 'Create' : 'Add', () => {
        if (create) {
            const id = host.folders.create(menu.entry.text, [...selected]);
            host.organised(id);
        } else {
            host.folders.add(item.get_id(), [...selected]);
            host.organised(item.get_id());
        }
    });
    menu.show();
}
