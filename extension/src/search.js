import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {SearchIndex} from './searchIndex.js';

export function searchBox(width, height, scale, settings) {
    const h = height / scale;
    const top = Math.round(Math.min(45, Math.max(8, (h - 420) / 14)));
    const bar = Math.min(settings.get_int('search-bar-height'), Math.max(30, Math.floor(h / 10)));
    const w = Math.min(width - 32 * scale, settings.get_int('search-bar-width') * scale);
    return {x: Math.round((width - w) / 2), y: top * scale, width: w, height: bar * scale,
        header: top + bar + Math.min(14, Math.round(h / 60))};
}

export class Search {
    constructor(host) {
        this.host = host;
        this.settings = host.motion.settings;
        this.index = new SearchIndex();
        this.entry = new St.Entry({style_class: 'kant-search', can_focus: true,
            hint_text: 'Search', accessible_name: 'Search applications', visible: false});
        host.root.add_child(this.entry);
        this.entry.set_primary_icon(new St.Icon({icon_name: 'system-search-symbolic', icon_size: 16}));
        this.clearIcon = new St.Icon({icon_name: 'edit-clear-symbolic', icon_size: 16,
            accessible_name: 'Clear search', style_class: 'kant-clear'});
        this.text = this.entry.clutter_text;
        this.text.set_max_length(128);
        this.text.connect('text-changed', () => this.changed());
        this.text.connect('key-focus-in', () => this.style(true));
        this.text.connect('key-focus-out', () => {
            this.style(false);
            if (!this.always && !this.active)
                this.entry.hide();
        });
        this.entry.connect('secondary-icon-clicked', () => this.clear());
    }

    configure() {
        const h = this.host;
        const s = this.settings;
        this.enabled = s.get_boolean('search-enabled');
        this.always = s.get_boolean('search-bar-visible');
        this.type = s.get_boolean('type-to-search');
        this.options = {};
        for (const key of ['abbreviation', 'keyword', 'description', 'folder', 'fuzzy'])
            this.options[key] = s.get_boolean(key + '-matching');
        this.duration = s.get_int('search-animation-duration') / 120 / s.get_double('animation-speed');
        this.place(h.monitor.width, h.monitor.height, h.theme.scale_factor);
        this.entry.visible = this.enabled && this.always;
        this.style(false);
        if (!this.enabled && this.lookup) {
            this.catalog = this.folderItems = this.lookup = null;
            this.index = new SearchIndex();
        }
    }

    place(width, height, scale) {
        const {header, ...bounds} = searchBox(width, height, scale, this.settings);
        this.entry.set(bounds);
        this.header = header;
        // Reserve the same space in on-demand mode so Ctrl+F and the first
        // character do not move the grid under the pointer.
        this.host.grid.header = this.enabled ? header : 0;
    }

    style(focused) {
        const opacity = Math.min(1, this.settings.get_double('search-bar-opacity') + (focused ? 0.06 : 0));
        const radius = this.settings.get_int('search-bar-radius');
        this.entry.style = `font-size: ${this.settings.get_int('search-text-size')}px;
            border-color: rgba(220,235,255,${this.settings.get_double('search-border-opacity')});
            background-color: rgba(255,255,255,${opacity}); border-radius: ${radius}px;`;
        this.fade(this.entry, focused ? 255 : 235, focused ? 120 : 150);
    }

    fade(actor, opacity, time) {
        this.host.motion.run(actor, {opacity}, Math.round(time * this.duration));
    }

    focus() {
        this.entry.show();
        this.host.root.set_child_above_sibling(this.entry, null);
        this.text.grab_key_focus();
    }

    get active() { return !!this.saved; }

    refresh(reuse) {
        if (!this.enabled)
            return;
        const h = this.host;
        // Registry invalidation and folder commits replace their arrays.
        // Style or geometry changes only need to redraw the current results.
        if (this.catalog !== h.registryApps) {
            this.catalog = h.registryApps;
            this.lookup = new Map(this.catalog.map(a => [a.get_id(), a]));
            this.index.update(this.catalog);
        }
        if (this.folderItems !== h.folders.data.folders) {
            this.folderItems = h.folders.data.folders;
            this.index.updateFolders(this.folderItems);
        }
        if (this.active)
            this.render(false, reuse);
    }

    changed() {
        const h = this.host;
        if (this.resetting || !this.enabled || !h.grab || h.closing || h.drag.ctx ||
            h.menu || h.panel?.entry.visible)
            return;
        this.cancelEmpty();
        if (!this.entry.get_text()) {
            // Native selection replacement deletes the old text before
            // inserting its replacement. Keep the caret through both signals.
            if (this.active) {
                this.empty = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    this.empty = 0;
                    if (h.grab && !h.closing && !this.entry.get_text())
                        this.clear();
                    return GLib.SOURCE_REMOVE;
                });
            }
            return;
        }
        const first = !this.active;
        if (first) {
            h.drag.endFlight();
            h.cancelGesture();
            const grid = h.activeGrid;
            this.saved = {folder: h.panel?.id, id: grid.apps[grid.selected]?.get_id(),
                outer: h.grid.selected};
            h.dropPanel(false);
            this.entry.set_secondary_icon(this.clearIcon);
            this.clearIcon.opacity = 0;
            this.fade(this.clearIcon, 255, 100);
            h.grid.searching = true;
            h.grid.header = this.header;
        }
        this.render(first, true);
    }

    render(first, reuse) {
        const h = this.host;
        const grid = h.grid;
        const editing = this.text.has_key_focus();
        h.cancelGesture();
        const includeMembers = this.settings.get_boolean('search-members');
        const results = this.index.find(this.entry.get_text(), this.options)
            .filter(id => includeMembers || !h.folders.owner(id))
            .map(id => this.lookup.get(id) ?? h.folders.views.get(id)).filter(Boolean);
        this.highlight(false);
        grid.selected = 0;
        if (!reuse || results.length !== grid.apps.length ||
            results.some((item, i) => item !== grid.apps[i]) || first) {
            grid.update(results, h.monitor.width, h.monitor.height, h.theme.scale_factor, reuse, []);
        } else if (grid.page !== 0) {
            grid.select(0, false, true);
        }
        if (editing || !results.length)
            this.focus();
        else
            grid.select(0);
        this.highlight(true);
        if (first || !results.length) {
            const page = grid.records.get(grid.page).actor;
            page.opacity = 155;
            this.fade(page, 255, results.length ? 120 : 150);
        }
    }

    highlight(show) {
        const grid = this.host.grid;
        const next = show && this.active && (grid.selected !== 0 || this.settings.get_boolean('highlight-first')) ? grid.buttons[grid.selected - grid.first] : null;
        if (this.highlighted === next)
            return;
        this.highlighted?.remove_style_class_name('kant-match');
        this.highlighted = next;
        next?.add_style_class_name('kant-match');
    }

    cancelEmpty() {
        if (this.empty)
            GLib.Source.remove(this.empty);
        this.empty = 0;
    }

    clear(openFolder = null, closing = false) {
        this.cancelEmpty();
        const h = this.host;
        const grid = h.grid;
        const saved = this.saved;
        this.resetting = true;
        if (this.text.has_key_focus())
            h.root.grab_key_focus();
        this.saved = null;
        this.highlight(false);
        this.clearIcon.remove_all_transitions();
        this.entry.set_secondary_icon(null);
        if (this.entry.get_text())
            this.entry.set_text('');
        this.entry.visible = this.enabled && this.always;
        this.resetting = false;
        // An immediate launcher close can finish before the entry's fade.
        if (closing) {
            this.entry.remove_all_transitions();
            this.entry.opacity = 0;
        }
        if (!saved || !h.apps)
            return;
        h.cancelGesture();
        grid.header = this.header;
        grid.searching = false;
        const folder = openFolder ?? saved.folder;
        const index = h.apps.findIndex(item => item.get_id() === (folder ?? saved.id));
        grid.selected = index < 0 ? saved.outer : index;
        grid.update(h.apps, h.monitor.width, h.monitor.height, h.theme.scale_factor, true, h.folders.data.breaks);
        if (closing)
            return;
        grid.select(grid.selected);
        if (folder && index >= 0) {
            h.item(folder);
            if (h.panel && !openFolder) {
                const inner = h.panel.grid;
                const at = inner.apps.findIndex(a => a.get_id() === saved.id);
                if (at >= 0)
                    inner.select(at, true, true);
            }
        } else {
            const page = grid.records.get(grid.page).actor;
            page.opacity = 165;
            this.fade(page, 255, 150);
        }
    }

    key(event) {
        const h = this.host;
        const grid = h.grid;
        const key = event.get_key_symbol();
        const state = event.get_state();
        const ctrl = state & Clutter.ModifierType.CONTROL_MASK;
        const editing = this.text.has_key_focus();
        if (this.empty && [Clutter.KEY_Return, Clutter.KEY_KP_Enter].includes(key)) {
            this.clear();
            return Clutter.EVENT_STOP;
        }
        if (editing && this.text.has_preedit())
            return Clutter.EVENT_PROPAGATE;
        if (ctrl && key === Clutter.KEY_f) {
            this.focus();
            return Clutter.EVENT_STOP;
        }
        if (this.active && key === Clutter.KEY_Escape) {
            this.clear();
            return Clutter.EVENT_STOP;
        }
        if (key === Clutter.KEY_Tab || key === Clutter.KEY_ISO_Left_Tab) {
            if (editing && h.activeGrid.apps.length)
                h.activeGrid.select(h.activeGrid.selected);
            else
                this.focus();
            return Clutter.EVENT_STOP;
        }
        if (editing && key === Clutter.KEY_Down) {
            if (h.activeGrid.apps.length)
                h.activeGrid.select(h.activeGrid.selected);
            return Clutter.EVENT_STOP;
        }
        if (this.active && [Clutter.KEY_Return, Clutter.KEY_KP_Enter].includes(key)) {
            if (grid.apps.length)
                h.item(grid.apps[grid.selected].get_id());
            return Clutter.EVENT_STOP;
        }
        if (this.active && [Clutter.KEY_Page_Down, Clutter.KEY_Page_Up].includes(key)) {
            grid.key(key);
            return Clutter.EVENT_STOP;
        }
        if (editing && key !== Clutter.KEY_Escape)
            return Clutter.EVENT_PROPAGATE;
        const edit = ctrl && [Clutter.KEY_a, Clutter.KEY_v, Clutter.KEY_BackSpace].includes(key);
        const code = Clutter.keysym_to_unicode(key);
        const printable = (code >= 32 && code !== 127) || key === Clutter.KEY_Multi_key ||
            (key >= Clutter.KEY_dead_grave && key <= Clutter.KEY_dead_greek);
        const shortcut = state & (Clutter.ModifierType.MOD1_MASK | Clutter.ModifierType.SUPER_MASK);
        const start = (!ctrl && printable && (key !== Clutter.KEY_space || this.active)) ||
            (this.active && [Clutter.KEY_BackSpace, Clutter.KEY_Delete].includes(key)) || edit;
        if (!editing && !shortcut && start && (this.type || this.active)) {
            this.focus();
            // Same first-event handoff as GNOME Shell's SearchController.
            this.text.event(event, false);
            return Clutter.EVENT_STOP;
        }
        if (this.active) {
            grid.key(key);
            return Clutter.EVENT_STOP;
        }
        return null;
    }
}
