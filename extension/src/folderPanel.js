import {colour, rgba} from './config/values.js';
import Atk from 'gi://Atk';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {AppGrid} from './appGrid.js';

export class FolderPanel {
    constructor(host, item, anchor) {
        this.host = host;
        this.id = item.get_id();
        const {root, motion, monitor, theme} = host;
        const {width, height} = monitor;
        const s = theme.scale_factor;
        const prefs = motion.settings;
        const w = Math.floor(Math.min(width - 32 * s, prefs.get_int('folder-width') * s, Math.max(640 * s, width * 0.65)));
        const h = Math.floor(Math.min(height - 32 * s, prefs.get_int('folder-height') * s, Math.max(500 * s, height * 0.65)));
        this.layer = new St.Widget({width, height, reactive: true});
        root.add_child(this.layer);
        this.dim = new St.Widget({width, height, style_class: 'kant-dim',
            style: `background-color: rgba(7,9,18,${prefs.get_double('folder-dim')});`, opacity: 0});
        this.layer.add_child(this.dim);
        this.card = new St.Widget({
            width: w, height: h, x: Math.round((width - w) / 2), y: Math.round((height - h) / 2),
            reactive: true, accessible_role: Atk.Role.DIALOG, accessible_name: item.get_name(),
        });
        this.layer.add_child(this.card);
        this.card.add_child(new St.Widget({width: w, height: h, style_class: 'kant-folder',
            style: `border-radius: ${prefs.get_int('folder-radius')}px;
                background-color: ${rgba(colour(prefs, 'folder-color'), prefs.get_double('folder-opacity'))};
                border-color: rgba(255,255,255,${prefs.get_boolean('folder-border') ? prefs.get_double('folder-border-opacity') : 0});`}));
        const titleHeight = Math.min(64 * s, Math.floor(h / 4));
        const bounds = {x: 22 * s, y: 9 * s, width: w - 44 * s, height: titleHeight - 13 * s};
        const label = new St.Label({text: item.get_name(), style_class: 'kant-folder-name',
            style: `font-size: ${prefs.get_int('folder-title-size')}px;`});
        label.clutter_text.single_line_mode = true;
        label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this.title = new St.Button({...bounds, child: label, accessible_name: 'Rename folder', can_focus: true});
        this.title.connect('clicked', () => this.edit());
        this.title.visible = prefs.get_boolean('folder-title');
        this.card.add_child(this.title);
        this.entry = new St.Entry({...bounds, style_class: 'kant-entry', accessible_name: 'Folder name',
            can_focus: true, visible: false});
        this.entry.clutter_text.set_max_length(128);
        this.card.add_child(this.entry);
        this.body = new St.Widget({width: w, height: h - titleHeight, y: titleHeight, can_focus: true});
        this.card.add_child(this.body);
        this.grid = new AppGrid(this.body, (id, menu) => host.item(id, menu), motion, true);
        this.update(item);
        let [ax, ay] = anchor.get_transformed_position();
        let [aw, ah] = anchor.get_transformed_size();
        // A freshly rebuilt preview can be activated before its first allocation.
        if (![ax, ay, aw, ah].every(Number.isFinite) || aw <= 0 || ah <= 0) {
            const {spec, selected} = host.grid;
            const [x, y] = spec.position(selected - host.grid.first);
            aw = ah = spec.icon * spec.scale;
            ax = monitor.x + x + (spec.tileW - aw) / 2;
            ay = monitor.y + y + 6 * spec.scale;
        }
        const scale = Math.min(aw / w, ah / h);
        this.origin = {
            translation_x: ax + aw / 2 - monitor.x - width / 2,
            translation_y: ay + ah / 2 - monitor.y - height / 2,
            scale_x: scale, scale_y: scale, opacity: 0,
        };
        if (prefs.get_string('folder-opening') === 'fade')
            this.origin = {translation_x: 0, translation_y: 0, scale_x: 1, scale_y: 1, opacity: 0};
        this.card.set_pivot_point(0.5, 0.5);
        this.card.set(this.origin);
        this.grid.content.opacity = 0;
        this.animate(true);
    }

    update(item, reuse = false) {
        this.name = item.get_name();
        this.title.get_child().text = this.name;
        this.card.accessible_name = this.name;
        this.grid.update(item.members, this.body.width, this.body.height, this.host.theme.scale_factor, reuse, item.folder.breaks);
        if (!this.entry.visible)
            this.focus();
    }

    focus() {
        if (this.grid.apps.length)
            this.grid.select(this.grid.selected);
        else
            this.title.grab_key_focus();
    }

    animate(open, exiting = false) {
        this.closing = !open;
        const token = this.token = {};
        const {motion} = this.host;
        const duration = exiting ? motion.time.closing : motion.time[open ? 'folder-open' : 'folder-close'];
        const mode = open ? Clutter.AnimationMode.EASE_OUT_CUBIC : Clutter.AnimationMode.EASE_IN_CUBIC;
        const end = {translation_x: 0, translation_y: 0, scale_x: 1, scale_y: 1, opacity: 255};

        motion.run(this.dim, {opacity: open ? 255 : 0}, duration, null, mode);
        motion.run(this.grid.content, {opacity: open ? 255 : 0}, duration, null, mode);
        motion.run(this.card, open ? end : this.origin, duration, () => {
            if (this.token === token && !open)
                this.host.dropPanel(!exiting);
        }, mode);
    }

    edit() {
        if (this.closing || this.host.motion.settings.get_boolean('layout-locked'))
            return;
        this.grid.resetFrosted();
        this.title.hide();
        this.entry.remove_style_pseudo_class('error');
        this.entry.accessible_name = 'Folder name';
        this.entry.text = this.name;
        this.entry.show();
        this.entry.clutter_text.grab_key_focus();
        this.entry.clutter_text.set_selection(0, -1);
    }

    finishEdit(commit) {
        if (commit) {
            if (!this.entry.text.trim()) {
                this.entry.add_style_pseudo_class('error');
                this.entry.accessible_name = 'Enter a folder name';
                return;
            }
            try {
                this.host.folders.rename(this.id, this.entry.text);
            } catch (error) {
                this.entry.add_style_pseudo_class('error');
                console.warn('[KANT] ' + error.message);
                return;
            }
        }
        this.entry.hide();
        this.title.visible = this.host.motion.settings.get_boolean('folder-title');
        if (commit)
            this.host.organised(this.id);
        else
            this.focus();
    }

    destroy() {
        this.token = null;
        this.grid.reset();
        this.layer.destroy();
    }
}
