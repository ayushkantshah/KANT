import {Frosted} from './icons/frosted.js';
import {Textures} from './icons/textures.js';
import {colour} from './config/values.js';
import {pageStarts} from './arrangement.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {layout} from './layout.js';
import {interaction} from './motion.js';

function iconInfo(app) {
    return app.get_app_info().get_icon() ?? new Gio.ThemedIcon({name: 'application-x-executable'});
}

function appIcon(app, size) {
    return new St.Icon({
        gicon: iconInfo(app),
        fallback_icon_name: 'application-x-executable',
        icon_size: size, x_align: Clutter.ActorAlign.CENTER,
    });
}

function preview(item, spec) {
    const size = spec.icon * spec.scale;
    const face = new St.Widget({
        width: size, height: size, x_align: Clutter.ActorAlign.CENTER,
        style_class: 'kant-preview', style: `border-radius: ${Math.round(spec.icon * 0.22)}px;`,
    });
    const n = spec.mini ?? 3;
    const step = spec.icon * 0.84 / n;
    const mini = Math.max(1, Math.floor(spec.icon * 0.72 / n));
    item.members.slice(0, n * n).forEach((app, i) => {
        const icon = appIcon(app, mini);
        const axis = index => Math.round((spec.icon / 2 + (index - (n - 1) / 2) * step - mini / 2) * spec.scale);
        icon.set_position(axis(i % n), axis(Math.floor(i / n)));
        face.add_child(icon);
    });
    return face;
}

export function iconFor(app, spec) {
    if (app.folder)
        return preview(app, spec);
    return spec.textures ? new Frosted(iconInfo(app), spec).actor : appIcon(app, spec.icon);
}

function tile(app, spec, launch, motion) {
    const name = app.get_name();
    const frosted = spec.textures && !app.folder;
    const button = new St.Button({
        style_class: frosted ? 'kant-tile' : spec.tileClass,
        accessible_name: app.folder ? 'Folder ' + name : name,
        can_focus: true, button_mask: St.ButtonMask.ONE | St.ButtonMask.THREE,
        width: spec.tileW, height: spec.tileH, clip_to_allocation: !frosted,
    });
    const column = new St.BoxLayout({
        orientation: Clutter.Orientation.VERTICAL, style: `spacing: ${spec.gap}px;`,
        y_align: Clutter.ActorAlign.CENTER, x_expand: true,
    });
    const icon = iconFor(app, spec);
    const label = new St.Label({text: name, style_class: 'kant-caption', style: spec.caption, visible: spec.labels, x_expand: true});
    label.clutter_text.single_line_mode = true;
    label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    label.opacity = spec.labelOpacity;
    column.add_child(icon);
    column.add_child(label);
    button.set_child(column);
    if (icon.frosted)
        icon.frosted.feedback(button, motion);
    else
        motion.feedback(button, icon);
    button.item = app;
    button.connect('clicked', (_, which) => launch(button.item.get_id(), which === 3));
    return button;
}

export class AppGrid {
    constructor(root, launch, motion, folder = false) {
        this.folder = folder;
        this.root = root;
        this.launch = launch;
        this.motion = motion;
        this.buttons = [];
        this.apps = [];
        this.selected = 0;
        this.page = -1;
        this.records = new Map();
        this.dots = [];
        this.caption = new St.Label({style_class: 'kant-caption', text: 'Mg', opacity: 0});
        root.add_child(this.caption);
        this.content = new St.Widget({clip_to_allocation: true});
        this.content.set_pivot_point(0.5, 0.5);
        this.strip = new St.Widget();
        this.content.add_child(this.strip);
        root.add_child(this.content);
    }

    measure(width, height, scale, textHeight) {
        const s = this.motion.settings;
        const spec = layout(width, height, scale, textHeight, this.folder, this.header, s);
        if (s.get_string('icon-style') === 'frosted')
            spec.textures = this.motion.textures ??= new Textures();
        spec.labelOpacity = Math.round(255 * s.get_double('label-opacity'));
        spec.labels = s.get_boolean('show-labels');
        spec.caption = this.caption.style + 'color: ' + colour(s, 'label-color') + ';' +
            (s.get_boolean('label-shadow') ? '' : 'text-shadow: none;');
        spec.tileClass = 'kant-tile' +
            (s.get_boolean('hover-highlight') ? ' kant-hover' : '') +
            (s.get_boolean('focus-highlight') ? ' kant-focus' : '') +
            (s.get_boolean('selection-highlight') ? ' kant-select' : '');
        return spec;
    }

    update(apps, width, height, scale, reuse = false, breaks = this.breaks ?? []) {
        // Launcher invalidates layoutKey for appearance and layout settings.
        // Recheck native text metrics so theme and scale changes still reflow.
        if (!this.layoutKey) {
            const s = this.motion.settings;
            this.caption.style = `font-size: ${s.get_int('label-size')}px; font-weight: ${s.get_string('label-weight')};`;
        }
        const textHeight = this.caption.get_preferred_height(-1)[1];
        const key = [width, height, scale, textHeight, this.header].join('/');
        if (this.layoutKey === key && apps === this.apps)
            return;
        const spec = key === this.layoutKey ? this.spec : this.measure(width, height, scale, textHeight);
        // A layout change can destroy the currently highlighted result.
        this.onSelect?.(false);
        this.reset();
        const wasSearch = this.filtered;
        this.filtered = this.searching;
        if ((wasSearch || this.searching) && reuse && key === this.layoutKey &&
            this.page === 0 && this.apps.length && apps.length && this.selected < spec.capacity &&
            !breaks.length && !this.buttons.some(b => b.pressed)) {
            this.refill(apps, breaks);
            return;
        }
        // Reuse unchanged visible tiles across folder edits. Registry changes
        // invalidate the pool because an existing Shell.App may have a new icon.
        this.pool = new Map();
        if (key === this.layoutKey && this.apps.length && reuse) {
            this.buttons.forEach((button, i) => {
                const app = this.apps[this.starts[this.page] + i];
                button.get_parent().remove_child(button);
                this.pool.set(app, button);
            });
        }
        this.strip.destroy_all_children();
        this.records.clear();
        this.dots.forEach(dot => dot.destroy());
        this.dots = [];
        this.layoutKey = key;
        this.apps = apps;
        this.spec = spec;
        this.width = width;
        this.height = height;
        this.content.set_size(width, height);
        this.strip.set_size(width, height);
        this.breaks = breaks;
        this.starts = pageStarts(apps, breaks, spec.capacity);
        this.pages = this.starts.length;
        this.page = -1;
        this.select(Math.min(this.selected, Math.max(0, apps.length - 1)), false, true);
        for (const button of this.pool.values())
            button.destroy();
        this.pool = null;
    }

    // Keep a single page of St actors during typing. Rebind plain app tiles
    // in place, replacing only incompatible folder previews. Discard spare
    // tiles when the original page returns or the page actor is destroyed.
    refill(apps, breaks) {
        const page = this.records.get(0);
        page.actor.remove_all_transitions();
        page.actor.opacity = 255;
        const slots = page.slots ??= [...page.buttons];
        const count = Math.min(apps.length, this.spec.capacity);
        for (let i = 0; i < count; i++) {
            const app = apps[i];
            const b = slots[i];
            if (!b || (b.item !== app && (app.folder || b.item.folder))) {
                b?.destroy();
                slots[i] = tile(app, this.spec, this.launch, this.motion);
                slots[i].set_position(...this.spec.position(i));
                page.actor.add_child(slots[i]);
            } else {
                if (b.item !== app) {
                    b.item = app;
                    const column = b.get_child();
                    const face = column.get_first_child();
                    if (face.frosted)
                        face.frosted.bind(iconInfo(app));
                    else
                        face.gicon = iconInfo(app);
                    b.accessible_name = column.get_last_child().text = app.get_name();
                }
                b.show();
            }
        }
        for (let i = count; i < slots.length; i++) {
            if (this.searching)
                slots[i].hide();
            else
                slots[i].destroy();
        }
        this.buttons = page.buttons = slots.slice(0, count);
        if (!this.searching)
            delete page.slots;
        this.apps = apps;
        this.breaks = breaks;
        this.starts = pageStarts(apps, breaks, this.spec.capacity);
        if (this.pages !== this.starts.length) {
            this.dots.forEach(dot => dot.destroy());
            this.dots = [];
        }
        this.pages = this.starts.length;
        this.select(Math.min(this.selected, count - 1), false, true);
    }

    create(page) {
        const s = this.spec;
        const actor = new St.Widget({width: this.width, height: this.height});
        const first = this.starts[page] ?? 0;
        const buttons = this.apps.slice(first, this.starts[page + 1] ?? this.apps.length).map((app, i) => {
            const button = this.pool?.get(app) ?? tile(app, s, this.launch, this.motion);
            this.pool?.delete(app);
            button.set_position(...s.position(i));
            actor.add_child(button);
            return button;
        });
        this.strip.add_child(actor);
        if (!this.apps.length) {
            const text = this.searching ? 'No applications found' : 'No applications available';
            const label = new St.Label({text, style_class: 'kant-caption'});
            actor.add_child(label);
            label.set_position((this.width - label.get_preferred_width(-1)[1]) / 2, this.height / 2);
        }
        const record = {actor, buttons, page, slot: 0};
        this.records.set(page, record);
        return record;
    }

    // Logical pages and physical slots differ for jumps such as Home or End.
    // Keep the two visible neighbours intact when an in-flight slide reverses.
    place(page, slot) {
        const existing = this.records.get(page);
        const record = existing ?? this.create(page);
        const pos = -this.strip.translation_x / this.width;
        if (!existing || !record.actor.visible || Math.abs(record.slot - pos) >= 1) {
            record.slot = slot;
        }
        for (const other of [...this.records.values()]) {
            if (other === record)
                continue;
            if (other.slot === record.slot || (other.page !== this.page && Math.abs(other.slot - pos) >= 1))
                this.drop(other);
        }
        record.actor.x = record.slot * this.width;
        record.actor.show();
        return record;
    }

    drop(record) {
        this.records.delete(record.page);
        record.actor.destroy();
    }

    settle(current) {
        this.strip.translation_x = 0;
        current.slot = 0;
        current.actor.x = 0;
        let kept = false;
        for (const other of this.records.values()) {
            if (other === current)
                continue;
            if (kept) {
                this.drop(other);
                continue;
            }
            kept = true;
            other.actor.hide();
            this.resetIcons(other);
        }
    }

    get first() { return this.starts[this.page] ?? 0; }

    select(index, focus = true, immediate = false, time = this.motion.time.page) {
        const page = Math.max(0, this.starts.findLastIndex(start => start <= index));
        if (this.page !== page) {
            this.resetFrosted();
            this.onSelect?.(false);
        }
        this.selected = index;
        if (this.page !== page || this.dragging || immediate) {
            const previous = this.page;
            const direction = Math.sign(page - previous);
            const origin = this.records.get(previous)?.slot ?? 0;
            this.dragging = false;
            this.strip.remove_all_transitions();
            const position = -this.strip.translation_x / this.width;
            const slot = direction > 0 ? Math.ceil(position) + 1 : Math.floor(position) - 1;
            const current = this.place(page, direction ? slot : origin);
            this.page = page;
            this.buttons = current.buttons;
            this.indicators(immediate);
            const distance = Math.abs(current.slot + this.strip.translation_x / this.width);
            const duration = immediate ? 0 : Math.round(time * Math.min(1, distance));
            this.motion.run(this.strip, {translation_x: -current.slot * this.width}, duration,
                () => this.settle(current));
        }
        this.onSelect?.(true);
        if (focus && this.apps.length)
            this.buttons[index - this.first]?.grab_key_focus();
        else if (!this.searching)
            this.root.grab_key_focus();
    }

    drag(progress) {
        if (!this.dragging) {
            this.strip.remove_all_transitions();
            this.dragging = true;
            this.start = -this.strip.translation_x / this.width;
        }
        const origin = this.records.get(this.page).slot;
        let offset = Math.max(-1, Math.min(1, this.start + progress - origin));
        const direction = Math.sign(offset);
        const page = this.page + direction;
        if (page < 0 || page >= this.pages)
            offset = 0;
        if (this.motion.enabled && this.motion.time.page) {
            const neighbour = this.records.get(page);
            if (direction && offset && (!neighbour?.actor.visible || neighbour.slot !== origin + direction))
                this.place(page, origin + direction);
            this.strip.translation_x = -(origin + offset) * this.width;
        }
        return offset;
    }

    indicators(immediate) {
        const settings = this.motion.settings;
        if (!settings.get_boolean(this.folder ? 'folder-indicators' : 'show-indicators') || this.pages <= 1)
            return;
        const s = this.spec;
        const count = Math.min(this.pages, s.maxDots);
        const start = Math.max(0, Math.min(this.page - Math.floor(count / 2), this.pages - count));
        for (let i = 0; i < count; i++) {
            let button = this.dots[i];
            if (!button) {
                const dot = new St.Widget({
                    style_class: 'kant-dot', width: s.dotSize * s.scale, height: s.dotSize * s.scale,
                    style: 'background-color: ' + colour(settings, 'dot-color') + ';',
                    x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER,
                });
                dot.set_pivot_point(0.5, 0.5);
                button = new St.Button({style_class: 'kant-page', child: dot, width: s.dot, height: s.dot});
                button.set_position(Math.round((this.width - count * s.dot) / 2) + i * s.dot, s.footerY);
                button.connect('clicked', () => this.changePage(button.page - this.page));
                this.content.add_child(button);
                this.dots.push(button);
            }
            const page = start + i;
            const selected = page === this.page;
            if (button.page === page && button.selectedDot === selected && !immediate)
                continue;
            button.page = page;
            button.selectedDot = selected;
            button.accessible_name = `Page ${page + 1} of ${this.pages}${selected ? ', current' : ''}`;
            const scale = selected && this.motion.enabled ? interaction.dot : 1;
            this.motion.run(button.get_child(), {scale_x: scale, scale_y: scale,
                opacity: Math.round(255 * settings.get_double(selected ? 'dot-active' : 'dot-inactive'))}, immediate ? 0 : this.motion.time.indicator);
        }
    }

    changePage(delta, focus = false) {
        const target = this.page + delta;
        if (target < 0 || target >= this.pages || !delta)
            return;
        const offset = focus ? this.selected - this.first : 0;
        this.select(Math.min(this.starts[target] + offset, (this.starts[target + 1] ?? this.apps.length) - 1), focus);
    }

    resetFrosted() {
        if (this.spec?.textures) {
            for (const button of this.buttons)
                button.feedbackIcon?.frosted?.reset();
        }
    }

    resetIcons(record) {
        for (const button of record.buttons) {
            button.remove_all_transitions();
            button.translation_x = button.translation_y = 0;
            button.opacity = 255;
            button.set_scale(1, 1);
            // Only motion feedback changes the icon inside the draggable tile.
            const icon = button.feedbackIcon;
            if (!icon)
                continue;
            button.feedbackIcon = null;
            button.confirming = false;
            if (icon.frosted) {
                icon.frosted.reset();
                continue;
            }
            icon.remove_all_transitions();
            icon.set_scale(1, 1);
            icon.opacity = 255;
        }
    }

    reset() {
        this.dragging = false;
        this.strip.remove_all_transitions();
        this.strip.translation_x = 0;
        for (const record of this.records.values()) {
            if (record.page !== this.page)
                this.drop(record);
            else {
                record.slot = record.actor.x = 0;
                this.resetIcons(record);
            }
        }
        for (const dot of this.dots)
            dot.get_child().remove_all_transitions();
    }

    key(symbol) {
        if (!this.apps.length)
            return;
        if (!this.motion.settings.get_boolean('keyboard-navigation') &&
            ![Clutter.KEY_Return, Clutter.KEY_KP_Enter, Clutter.KEY_space].includes(symbol))
            return;
        const {cols} = this.spec;
        let next = this.selected;
        switch (symbol) {
        case Clutter.KEY_Left: next--; break;
        case Clutter.KEY_Right: next++; break;
        case Clutter.KEY_Up: next -= cols; break;
        case Clutter.KEY_Down: next += cols; break;
        case Clutter.KEY_Home: next = 0; break;
        case Clutter.KEY_End: next = this.apps.length - 1; break;
        case Clutter.KEY_Page_Up: this.changePage(-1, true); return;
        case Clutter.KEY_Page_Down: this.changePage(1, true); return;
        case Clutter.KEY_Return:
        case Clutter.KEY_KP_Enter:
        case Clutter.KEY_space:
            this.launch(this.apps[this.selected].get_id());
            return;
        default: return;
        }
        this.select(Math.max(0, Math.min(next, this.apps.length - 1)));
    }
}
