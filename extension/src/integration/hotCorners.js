import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const D = Meta.BarrierDirection;

const buttons = [1, 2, 3, 4, 5].reduce((mask, n) =>
    mask | Clutter.ModifierType[`BUTTON${n}_MASK`], 0);

export class HotCorners {
    constructor(activation) {
        this.activation = activation;
        this.barriers = [];
        this.hits = new Set();
        this.last = -Infinity;
        // Shell 50 refreshes hot corners after updating monitor geometry,
        // including when Activities corners are disabled.
        this.signal = Main.layoutManager.connect('hot-corners-changed', () => this.build());
        this.build();
    }

    build() {
        this.clear();
        const layout = Main.layoutManager;
        const size = this.size = this.activation.settings.get_int('hot-corner-size');
        const position = this.activation.settings.get_string('hot-corner-position');
        const left = position.endsWith('left');
        const top = position.startsWith('top');
        const rtl = Clutter.get_default_text_direction() === Clutter.TextDirection.RTL;
        for (const m of layout.monitors) {
            if (top && left !== rtl && layout.hotCorners[m.index])
                continue;
            const x = m.x + (left ? 0 : m.width);
            const y = m.y + (top ? 0 : m.height);
            // Exclude shared edges and diagonally touching monitor corners.
            if (layout.monitors.some(o => o !== m && x >= o.x - size && x <= o.x + o.width + size &&
                y >= o.y - size && y <= o.y + o.height + size))
                continue;
            const x1 = left ? x : x - size;
            const y1 = top ? y : y - size;
            const corner = {m, x1, y1};
            this.add(corner, x, y1, x, y1 + size, left ? D.POSITIVE_X : D.NEGATIVE_X);
            this.add(corner, x1, y, x1 + size, y, top ? D.POSITIVE_Y : D.NEGATIVE_Y);
        }
    }

    add(corner, x1, y1, x2, y2, directions) {
        const barrier = new Meta.Barrier({backend: global.backend, x1, y1, x2, y2, directions});
        this.barriers.push(barrier);
        barrier.connect('hit', () => this.hit(barrier, corner));
        barrier.connect('left', () => this.leave(barrier));
    }

    allowed(m, mask) {
        return !(mask & buttons) && !this.activation.host.grab && !Main.overview.visible &&
            this.activation.available() && !(this.activation.settings.get_boolean('fullscreen-suppression') &&
            global.display.get_monitor_in_fullscreen(m.index));
    }

    hit(barrier, {m, x1, y1}) {
        const first = !this.hits.size;
        this.hits.add(barrier);
        const s = this.activation.settings;
        if (!first || !this.allowed(m, global.get_pointer()[2]) ||
            GLib.get_monotonic_time() / 1000 - this.last < s.get_int('hot-corner-cooldown'))
            return;
        this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, s.get_int('hot-corner-delay'), () => {
            this.timer = 0;
            const [x, y, mask] = global.get_pointer();
            if (x >= x1 && x < x1 + this.size && y >= y1 && y < y1 + this.size &&
                this.allowed(m, mask) && this.activation.open(m))
                this.last = GLib.get_monotonic_time() / 1000;
            return GLib.SOURCE_REMOVE;
        });
    }

    leave(barrier) {
        this.hits.delete(barrier);
        if (!this.hits.size && this.timer) {
            GLib.Source.remove(this.timer);
            this.timer = 0;
        }
    }

    clear() {
        for (const barrier of this.barriers) {
            this.leave(barrier);
            barrier.destroy();
        }
        this.barriers = [];
    }

    destroy() {
        this.clear();
        Main.layoutManager.disconnect(this.signal);
    }
}
