import {geometry, showGrouping, showInsertion, prepareDrop} from './dragVisuals.js';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {iconFor} from './appGrid.js';

// Fixed interaction constants. configure() reads adjustable values at pickup.
const dragSettings = {
    hold: 350, pickup: 120, drop: 180, cancel: 200,
    opacity: 242, sourceOpacity: 38, center: 0.55, tolerance: 8,
    edge: 0.05, minEdge: 32, maxEdge: 80, repeat: 650, slide: 250,
};

const E = Clutter.EventType;

export class Drag {
    constructor(host) {
        this.host = host;
        this.options = {...dragSettings};
    }

    configure() {
        const s = this.host.motion.settings;
        const effects = s.get_boolean('drag-effects');
        const d = this.options;
        d.threshold = s.get_int('drag-threshold');
        d.scale = effects ? s.get_double('drag-scale') : 1;
        for (const name of ['open', 'switch', 'exit', 'reorder', 'group'])
            d[name] = s.get_int('drag-' + name + '-delay');
        for (const name of ['pickup', 'drop', 'cancel', 'shift'])
            d[name] = effects ? (name === 'shift' ? s.get_int('drag-shift-duration') : dragSettings[name]) : 0;
    }

    get state() { return this.ctx?.state ?? this.flight?.state ?? 'IDLE'; }

    event(event) {
        const h = this.host;
        const c = this.ctx;
        const type = event.type();
        const s = h.motion.settings;
        if (s.get_boolean('layout-locked') || !s.get_boolean('drag-enabled'))
            return false;
        if (type === E.KEY_PRESS) {
            const key = event.get_key_symbol();
            if (c) {
                if (key === Clutter.KEY_Escape)
                    this.cancel();
                else if (c.keyboard)
                    this.key(key);
                return true;
            }
            if (s.get_strv('rearrange-shortcut').some(name => key === Clutter['KEY_' + name]) && h.activeGrid.apps.length) {
                this.press(h.activeGrid.selected, 0, 0, true);
                return true;
            }
            return false;
        }
        if (!c && type !== E.BUTTON_PRESS && type !== E.TOUCH_BEGIN)
            return false;
        const touch = [E.TOUCH_BEGIN, E.TOUCH_UPDATE, E.TOUCH_CANCEL, E.TOUCH_END].includes(type);
        if (c && (c.keyboard || touch !== !!c.sequence ||
            (touch && c.sequence.get_slot() !== event.get_event_sequence()?.get_slot())))
            return true;
        if (!touch && (type === E.BUTTON_PRESS || type === E.BUTTON_RELEASE) && event.get_button() !== 1)
            return !!c;
        if (type === E.TOUCH_CANCEL) {
            this.cancel();
            return true;
        }
        if (![E.BUTTON_PRESS, E.MOTION, E.BUTTON_RELEASE, E.TOUCH_BEGIN, E.TOUCH_UPDATE, E.TOUCH_END].includes(type))
            return !!c && type === E.SCROLL;
        const [sx, sy] = event.get_coords();
        const x = sx - h.monitor.x;
        const y = sy - h.monitor.y;
        if (!c) {
            const hit = global.stage.get_event_actor(event);
            const grid = h.activeGrid;
            const i = grid.buttons.findIndex(b => b === hit || b.contains(hit));
            if (i < 0)
                return false;
            this.press(grid.first + i, x, y, false, touch ? event.get_event_sequence() : null);
        } else if (type === E.BUTTON_RELEASE || type === E.TOUCH_END) {
            this.release(x, y);
        } else if (type === E.MOTION || type === E.TOUCH_UPDATE) {
            if (!touch && !(event.get_state() & Clutter.ModifierType.BUTTON1_MASK))
                this.cancel();
            else
                this.motion(x, y);
        }
        return true;
    }

    press(index, x, y, keyboard = false, sequence = null) {
        const h = this.host;
        if (this.ctx || !h.grab || h.closing)
            return;
        this.configure();
        this.endFlight();
        h.cancelGesture();
        const grid = h.activeGrid;
        const item = grid.apps[index];
        const c = this.ctx = {
            state: 'PRESSED', id: item.get_id(), item, index, source: h.panel?.id,
            outer: h.grid.selected, keyboard, sequence, x, y, startX: x, startY: y,
            geo: geometry(h, this.options), timers: new Map(),
        };
        grid.select(index);
        const b = grid.buttons[index - grid.first];
        const frost = b.get_child().get_first_child().frosted;
        if (frost)
            frost.press(true);
        else
            b.opacity = 210;
        c.focus = global.stage.connect('notify::key-focus', () => {
            const focus = global.stage.get_key_focus();
            if (focus && !h.root.contains(focus))
                this.cancel(true);
        });
        if (keyboard) {
            const p = c.geo.slots[index - grid.first];
            c.x = c.startX = p.x;
            c.y = c.startY = p.y;
            this.begin();
            this.keyboardSlot(index);
        } else if (sequence) {
            this.after('hold', this.options.hold, () => this.begin());
        }
    }

    after(name, delay, fn) {
        const c = this.ctx;
        this.stop(name);
        const timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delay, () => {
            c.timers.delete(name);
            if (this.ctx === c)
                fn();
            return GLib.SOURCE_REMOVE;
        });
        c.timers.set(name, timer);
    }

    stop(name) {
        const timers = this.ctx.timers;
        if (timers.has(name))
            GLib.Source.remove(timers.get(name));
        timers.delete(name);
    }

    begin() {
        const c = this.ctx;
        const h = this.host;
        this.stop('hold');
        c.state = 'DRAGGING';
        const {grid, size, slots} = c.geo;
        const pos = slots[c.index - grid.first];
        c.dx = pos.x - c.startX;
        c.dy = pos.y - c.startY;
        grid.resetFrosted();
        c.ghost = iconFor(c.item, grid.spec);
        c.ghost.set_size(size, size);
        c.size = size;
        c.ghost.set_pivot_point(0.5, 0.5);
        c.ghost.opacity = this.options.opacity;
        c.ghost.reactive = false;
        h.root.add_child(c.ghost);
        grid.buttons[c.index - grid.first].opacity = this.options.sourceOpacity;
        this.follow();
        h.motion.run(c.ghost, {scale_x: this.options.scale, scale_y: this.options.scale}, this.options.pickup);
        if (c.keyboard) {
            c.hint = new St.Label({style_class: 'kant-move-help'});
            h.root.add_child(c.hint);
            c.hint.set_position(12, 8);
        }
    }

    follow() {
        const c = this.ctx;
        c.ghost.set_position(Math.round(c.x + c.dx - c.size / 2), Math.round(c.y + c.dy - c.size / 2));
    }

    motion(x, y) {
        const c = this.ctx;
        c.x = x;
        c.y = y;
        if (!c.ghost) {
            if (Math.hypot(x - c.startX, y - c.startY) <= this.options.threshold * c.geo.grid.spec.scale)
                return;
            this.begin();
        }
        this.follow();
        // Page selection is synchronous. Once the pointer moves back into
        // the grid, resolve the destination even during the final slide frames.
        if (c.busy && c.state === 'PAGE_SWITCHING' &&
            x >= c.geo.left + c.geo.edge && x <= c.geo.left + c.geo.grid.width - c.geo.edge) {
            this.stop('settle');
            c.busy = false;
        }
        if (!c.busy)
            this.target();
    }

    target() {
        const c = this.ctx;
        const h = this.host;
        const {x, y, geo} = c;
        const {grid, left, top, edge, slots, size} = geo;
        const panel = h.panel;
        if (x < 0 || y < 0 || x >= h.monitor.width || y >= h.monitor.height)
            return this.invalid();
        if (panel && (x < left || x >= left + grid.width || y < panel.card.y || y >= top + grid.height)) {
            if (c.zone !== 'exit') {
                this.clear();
                c.zone = 'exit';
                this.after('exit', this.options.exit, () => this.panel(null));
            }
            return;
        }
        const direction = x < left + edge ? -1 : x > left + grid.width - edge ? 1 : 0;
        if (direction && this.host.motion.settings.get_boolean('drag-edge') && this.canTurn(direction)) {
            const zone = 'edge' + direction;
            if (c.zone !== zone) {
                this.clear();
                c.zone = zone;
                c.mark = new St.Widget({style_class: 'kant-edge', width: edge, height: grid.height,
                    x: left + (direction > 0 ? grid.width - edge : 0), y: top});
                h.root.insert_child_below(c.mark, c.ghost);
                this.after('edge', c.repeat ? this.options.repeat : this.options.switch, () => this.turn(direction));
            }
            return;
        }
        c.repeat = false;
        if (y < top || y > top + grid.spec.footerY)
            return this.invalid();
        let i = 0;
        let best = Infinity;
        for (let n = 0; n < slots.length; n++) {
            const dist = (slots[n].x - x) ** 2 + (slots[n].y - y) ** 2;
            if (dist < best) {
                i = n;
                best = dist;
            }
        }
        const p = slots[i];
        const s = grid.spec;
        if (Math.abs(p.x - x) > s.tileW * 0.65 || Math.abs(p.y - y) > s.tileH * 0.72)
            return this.invalid();
        const item = i < grid.buttons.length ? grid.apps[grid.first + i] : null;
        const tol = this.options.tolerance * s.scale;
        const center = (item?.folder || this.host.motion.settings.get_boolean('drag-grouping')) && !panel && !c.item.folder && item && item !== c.item &&
            Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= size * this.options.center / 2 +
                (c.zone === 'group' + i ? tol : 0);
        if (center) {
            if (c.zone === 'group' + i)
                return;
            this.clear();
            c.zone = 'group' + i;
            this.after('group', this.options.group, () => this.group(i, item));
            if (item.folder && this.host.motion.settings.get_boolean('drag-open'))
                this.after('open', this.options.open, () => this.panel(item.get_id()));
            return;
        }
        const after = x > p.x + (c.zone === 'insert' + (i + 1) ? -tol : tol);
        const at = Math.min(i + Number(after), grid.buttons.length);
        if (c.zone === 'insert' + at)
            return;
        this.clear(c.state === 'REORDER_PREVIEW');
        c.zone = 'insert' + at;
        c.pending = at;
        this.after('insert', this.options.reorder, () => this.insert(at));
    }

    invalid() {
        if (this.ctx.zone)
            this.clear();
    }

    group(i, item) {
        const c = this.ctx;
        c.state = 'FOLDER_PREVIEW';
        c.dest = item.folder ? {folder: item.get_id()} : {group: item.get_id()};
        showGrouping(this.host, c, item, i, this.options);
    }

    insert(at) {
        const c = this.ctx;
        const {grid, slots} = c.geo;
        const source = grid.buttons.findIndex((_, i) => grid.apps[grid.first + i] === c.item);
        const slot = Math.min(slots.length - 1, at - Number(source >= 0 && source < at));
        // Removing an earlier item shifts automatic page boundaries left.
        // Compensate only within the same uninterrupted run of pages.
        const sourceIndex = grid.apps.indexOf(c.item);
        const carry = sourceIndex >= 0 && sourceIndex < grid.first &&
            grid.page !== grid.temporary && !grid.breaks.some(id => {
                const index = grid.apps.findIndex(a => a.get_id() === id);
                return index > sourceIndex && index <= grid.first;
            });
        const offset = Math.min(at + Number(carry), grid.buttons.length);
        const before = grid.apps[grid.first + offset]?.get_id();
        c.dest = {folder: this.host.panel?.id, before, atStart: at === 0,
            join: before === c.id && sourceIndex > grid.first && at === grid.buttons.length,
            newPage: grid.page === grid.temporary};
        c.state = 'REORDER_PREVIEW';
        showInsertion(this.host, c, slot, source, at, this.options);
    }

    clear(keepShift = false) {
        const c = this.ctx;
        for (const name of c.timers.keys())
            this.stop(name);
        c.mark?.destroy();
        c.partner?.destroy();
        c.partner = null;
        c.mark = c.zone = c.dest = c.pending = null;
        if (c.ghost)
            c.state = 'DRAGGING';
        if (!keepShift)
            this.resetTiles(true);
    }

    resetTiles(dim) {
        const c = this.ctx;
        const grid = this.host.activeGrid;
        for (const record of grid.records.values()) {
            record.buttons.forEach((b, i) => {
                b.remove_all_transitions();
                b.translation_x = b.translation_y = 0;
                b.opacity = dim && grid.apps[grid.starts[record.page] + i] === c.item ? this.options.sourceOpacity : 255;
            });
        }
    }

    canTurn(delta) {
        const g = this.host.activeGrid;
        if (delta < 0)
            return g.page > 0;
        return g.page + 1 < g.pages || (g.temporary == null && g.apps.length &&
            !(g.buttons.length === 1 && g.apps[g.first] === this.ctx.item));
    }

    turn(delta) {
        const c = this.ctx;
        const g = this.host.activeGrid;
        if (!this.canTurn(delta))
            return;
        this.clear();
        const page = g.page + delta;
        if (page === g.pages) {
            g.temporary = page;
            g.starts.push(g.apps.length);
            g.pages++;
        }
        c.state = 'PAGE_SWITCHING';
        c.repeat = true;
        g.select(g.starts[page], false, false, this.options.slide);
        this.resetTiles(true);
        this.settle(this.options.slide);
    }

    trim(grid) {
        if (grid.temporary == null)
            return;
        const temp = grid.temporary;
        delete grid.temporary;
        grid.starts.pop();
        grid.pages--;
        if (grid.page === temp)
            grid.select(grid.starts.at(-1) ?? 0, false, true);
        const record = grid.records.get(temp);
        if (record)
            grid.drop(record);
        grid.dots.forEach(dot => dot.destroy());
        grid.dots = [];
        grid.indicators(true);
    }

    panel(id) {
        const h = this.host;
        const c = this.ctx;
        this.clear();
        this.resetTiles(false);
        this.trim(h.activeGrid);
        if (id)
            h.item(id);
        else
            h.closePanel();
        h.root.set_child_above_sibling(c.ghost, null);
        if (c.hint)
            h.root.set_child_above_sibling(c.hint, null);
        this.settle(h.motion.time[id ? 'folder-open' : 'folder-close']);
    }

    settle(delay) {
        const h = this.host;
        const c = this.ctx;
        c.busy = true;
        this.after('settle', h.motion.enabled ? delay + 45 : 1, () => {
            if (h.panel?.closing)
                h.dropPanel(true);
            c.busy = false;
            c.geo = geometry(h, this.options);
            this.resetTiles(true);
            if (c.keyboard)
                this.keyboardSlot(h.activeGrid.first);
            else
                this.target();
        });
    }

    keyboardSlot(index) {
        const c = this.ctx;
        const {grid, slots} = c.geo;
        this.clear();
        c.cursor = index;
        const i = index - grid.first;
        const pos = slots[i];
        c.x = pos.x;
        c.y = pos.y;
        this.follow();
        const source = grid.apps.indexOf(c.item);
        this.insert(i + Number(source >= grid.first && source < index));
        c.hint.text = `Move ${c.item.get_name()} · Page ${grid.page + 1}, position ${i + 1} · Enter to place · Esc to cancel`;
        c.hint.accessible_name = c.hint.text;
    }

    key(key) {
        const c = this.ctx;
        if (c.busy)
            return;
        const g = this.host.activeGrid;
        const i = c.cursor;
        const item = i - g.first < g.buttons.length ? g.apps[i] : null;
        switch (key) {
        case Clutter.KEY_Return:
        case Clutter.KEY_KP_Enter: this.finish(true); return;
        case Clutter.KEY_Page_Down: this.turn(1); return;
        case Clutter.KEY_Page_Up: this.turn(-1); return;
        case Clutter.KEY_BackSpace:
            if (this.host.panel)
                this.panel(null);
            return;
        case Clutter.KEY_space:
            if (item && item !== c.item && !c.item.folder && !this.host.panel) {
                this.clear();
                if (item.folder)
                    this.panel(item.get_id());
                else if (this.host.motion.settings.get_boolean('drag-grouping')) {
                    this.group(i - g.first, item);
                    c.hint.text = 'Create folder with ' + item.get_name() + ' · Enter to confirm';
                }
            }
            return;
        }
        const delta = new Map([[Clutter.KEY_Left, -1], [Clutter.KEY_Right, 1],
            [Clutter.KEY_Up, -g.spec.cols], [Clutter.KEY_Down, g.spec.cols]]).get(key);
        if (delta) {
            const append = !g.apps.includes(c.item) && g.buttons.length < g.spec.capacity;
            const last = g.first + Math.max(0, g.buttons.length - Number(!append));
            this.keyboardSlot(Math.max(g.first, Math.min(last, i + delta)));
        }
    }

    release(x, y) {
        const c = this.ctx;
        this.motion(x, y);
        if (!c.ghost) {
            this.detach();
            this.host.item(c.id);
            return;
        }
        if (c.pending != null && !c.dest)
            this.insert(c.pending);
        this.finish(!!c.dest && !c.busy);
    }

    detach() {
        const c = this.ctx;
        global.stage.disconnect(c.focus);
        this.clear(true);
        this.resetTiles(false);
        this.trim(this.host.activeGrid);
        c.hint?.destroy();
        this.ctx = null;
        if (!c.ghost)
            c.geo.grid.buttons[c.index - c.geo.grid.first]?.feedbackIcon?.frosted?.press(false);
    }

    cancel(immediate = false) {
        this.endFlight();
        if (!this.ctx)
            return;
        this.finish(false, immediate);
    }

    finish(commit, immediate = false) {
        const h = this.host;
        const c = this.ctx;
        const dest = c.dest;
        const previous = new Map();
        if (c.ghost && !immediate && h.motion.enabled) {
            for (const button of h.activeGrid.buttons)
                previous.set(button, [button.x + button.translation_x, button.y + button.translation_y]);
        }
        this.detach();
        if (!c.ghost)
            return;
        if (immediate) {
            c.ghost.destroy();
            return;
        }
        let target = c.id;
        if (commit && dest) {
            try {
                target = h.folders.move(c.id, dest, error => {
                    console.warn('[KANT] Layout rolled back: ' + error.message);
                    if (h.destroyed)
                        return;
                    this.cancel(true);
                    h.dismissMenu(false);
                    h.dropPanel(false);
                    h.apps = null;
                    if (h.grab && !h.closing)
                        h.relayout();
                    else if (!h.grab)
                        h.discard();
                    Main.notifyError('KANT restored the previous layout', error.message);
                });
            } catch (error) {
                commit = false;
                console.warn('[KANT] Layout unchanged: ' + error.message);
                Main.notifyError('KANT could not save the layout', error.message);
            }
        } else {
            commit = false;
        }
        if (commit) {
            if (dest.folder && !h.panel)
                target = dest.folder;
            h.organised(target);
        } else {
            if (h.panel && (h.panel.id !== c.source || h.panel.closing))
                h.dropPanel(false);
            h.grid.select(c.outer, true, true);
            if (c.source && !h.panel)
                h.item(c.source);
        }
        const g = h.activeGrid;
        const index = g.apps.findIndex(item => item.get_id() === target);
        if (index < 0) {
            c.ghost.destroy();
            return;
        }
        g.select(index, true, true);
        const into = commit && target !== c.id;
        const {button, pos, scale} = prepareDrop(h, c, index, into, previous, this.options);
        this.flight = {actor: c.ghost, button, state: commit ? 'DROPPING' : 'CANCELLING'};
        h.motion.run(c.ghost, {x: pos.x - c.size / 2, y: pos.y - c.size / 2,
            scale_x: scale, scale_y: scale, opacity: into ? 0 : 255},
            commit ? this.options.drop : this.options.cancel, () => this.endFlight());
    }

    endFlight() {
        if (!this.flight)
            return;
        const {button, actor} = this.flight;
        this.flight = null;
        button.remove_all_transitions();
        button.set_scale(1, 1);
        button.opacity = 255;
        actor.destroy();
    }
}
