import Clutter from 'gi://Clutter';
import St from 'gi://St';
import {shadows} from './material.js';

const cubic = Clutter.AnimationMode.EASE_OUT_CUBIC;

function layer(size) {
    const actor = new St.Widget({width: size, height: size});
    actor.set_content_scaling_filters(Clutter.ScalingFilter.LINEAR, Clutter.ScalingFilter.LINEAR);
    return actor;
}

export class Frosted {
    constructor(icon, spec) {
        this.size = Math.round(spec.icon * spec.scale);
        this.scale = spec.scale;
        this.store = spec.textures;
        const a = this.actor = new St.Widget({width: this.size, height: this.size,
            x_align: Clutter.ActorAlign.CENTER});
        a.frosted = this;
        a.set_pivot_point(0.5, 0.5);
        this.shade = new St.Widget({width: this.size, height: this.size});
        this.face = layer(this.size);
        a.add_child(this.shade);
        a.add_child(this.face);
        this.masks = [];
        this.reset();
        this.bind(icon);
        a.connect('notify::mapped', () => {
            if (a.mapped)
                this.store.bind(this);
            else {
                this.store.unbind(this);
                this.reset();
                this.clear();
            }
        });
        a.connect('destroy', () => {
            this.store.unbind(this);
            a.frosted = null;
        });
    }

    bind(icon) {
        this.icon = icon;
        this.key = JSON.stringify([icon.to_string() ?? icon.hash(), this.size, this.scale]);
        if (this.actor.mapped) {
            this.clear();
            this.store.bind(this);
        }
    }

    clear() {
        this.face.content = null;
        this.shade.destroy_all_children();
        this.masks = [];
        this.images = null;
    }

    display(entry) {
        this.clear();
        if (!entry.content)
            return;
        this.face.content = entry.content;
        this.images = entry.masks;
        this.mask(this.state);
    }

    mask(state) {
        if (!this.images || this.masks[state])
            return;
        const {pad, side, content} = this.images[state];
        const actor = layer(side);
        actor.content = content;
        actor.opacity = this.state === state ? 255 : 0;
        actor.set_position(-pad, -pad);
        this.shade.add_child(actor);
        this.masks[state] = actor;
    }

    reset() {
        this.state = 0;
        this.actor.remove_all_transitions();
        this.actor.set_scale(1, 1);
        this.shade.remove_all_transitions();
        this.shade.translation_y = this.size * shadows[0].offset;
        this.shade.opacity = Math.round(255 * shadows[0].alpha / 112);
        this.mask(0);
        this.masks.forEach((mask, i) => {
            mask.remove_all_transitions();
            mask.opacity = i === 0 ? 255 : 0;
        });
        if (this.button)
            this.button.confirming = false;
    }

    duration(ms) {
        return this.motion.decorative
            ? Math.round(ms / this.motion.settings.get_double('animation-speed')) : 0;
    }

    available() {
        const h = this.motion.host;
        return !this.button.confirming && this.button.mapped &&
            !h.closing && !h.drag.ctx && !h.menu && !h.panel?.entry.visible &&
            (!h.panel || h.panel.grid.buttons.includes(this.button));
    }

    feedback(button, motion) {
        this.button = button;
        this.motion = motion;
        const update = (pressedOverride = null, focus = button.has_key_focus(), hover = button.hover) => {
            if (!this.available() && pressedOverride !== true)
                return;
            const down = motion.decorative && (pressedOverride ?? button.pressed);
            const elevated = focus || (motion.decorative && hover);
            const next = down ? 2 : elevated ? 1 : 0;
            if (next === this.state)
                return;
            button.feedbackIcon = this.actor;
            this.mask(next);
            this.state = next;
            const pressed = next === 2;
            const settings = motion.settings;
            const hoverScale = settings.get_user_value('hover-scale')?.unpack() ?? 1.05;
            const scale = pressed ? 0.94 : next && motion.decorative ? hoverScale : 1;
            this.actor.ease({scale_x: scale, scale_y: scale, mode: cubic,
                duration: this.duration(pressed ? 75 : 350)});
            const duration = this.duration(pressed ? 70 : 165);
            this.shade.ease({translation_y: shadows[next].offset * this.size, duration, mode: cubic});
            this.shade.ease({opacity: Math.round(255 * shadows[next].alpha / 112),
                duration: this.duration(pressed ? 70 : 130), mode: cubic});
            this.masks.forEach((mask, i) => mask.ease({opacity: i === next ? 255 : 0, duration, mode: cubic}));
        };
        this.press = down => {
            if (motion.decorative)
                update(down);
        };
        button.connect('notify::hover', () => update());
        button.connect('notify::pressed', () => update());
        button.connect('key-focus-in', () => update(null, true));
        // Restore the old selection even when the pointer is parked over it.
        button.connect('key-focus-out', () => update(null, false, false));
    }

    confirm() {
        this.reset();
        this.button.confirming = true;
        this.button.feedbackIcon = this.actor;
        // Two native half-sines form 1 + .07 sin(pi t) without a frame callback.
        const duration = Math.round((this.motion.time.press + this.motion.time.return) / 2);
        this.actor.ease({scale_x: 1.07, scale_y: 1.07, duration,
            mode: Clutter.AnimationMode.EASE_OUT_SINE, onComplete: () => {
                this.actor.ease({scale_x: 1, scale_y: 1, duration,
                    mode: Clutter.AnimationMode.EASE_IN_SINE,
                    onComplete: () => this.button.confirming = false});
            }});
    }
}
