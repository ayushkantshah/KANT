import Clutter from 'gi://Clutter';
import St from 'gi://St';

const OUT = Clutter.AnimationMode.EASE_OUT_CUBIC;
const IN = Clutter.AnimationMode.EASE_IN_CUBIC;
const durations = ['opening', 'closing', 'background-open', 'background-close',
    'folder-open', 'folder-close', 'page', 'indicator', 'press', 'hover', 'return'];

export const interaction = {
    focus: 1.035, pulse: 1.045, dot: 1.35, pressed: 210,
    scrollUnits: 4, threshold: 0.25, flick: 0.003, minFlick: 0.1, settleDelay: 105,
};

export class Motion {
    constructor(settings) {
        this.settings = settings;
        this.serial = 0;
        this.time = {};
        this.scale = {};
    }

    refresh(adapted) {
        const s = this.settings;
        this.enabled = s.get_boolean('animations-enabled') && St.Settings.get().enable_animations;
        const speed = s.get_double('animation-speed');
        for (const name of durations)
            this.time[name] = this.enabled ? Math.round(s.get_int(name + '-duration') / speed) : 0;
        for (const name of ['opening', 'closing', 'hover', 'press'])
            this.scale[name] = this.enabled ? s.get_double(name + '-scale') : 1;
        // Under sustained load retain hover, focus and paging, but drop decorative zoom.
        this.decorative = this.enabled && !adapted && !s.get_boolean('reduced-motion') &&
            s.get_string('performance-profile') !== 'efficiency';
        this.ease = {linear: Clutter.AnimationMode.LINEAR, cubic: OUT,
            quart: Clutter.AnimationMode.EASE_OUT_QUART, 'in-out': Clutter.AnimationMode.EASE_IN_OUT_CUBIC
        }[s.get_string('animation-easing')];
        if (!this.decorative)
            this.scale.opening = this.scale.closing = 1;
    }

    run(actor, values, duration, done, mode = OUT) {
        actor.remove_all_transitions();
        if (!duration || !this.enabled || !St.Settings.get().enable_animations) {
            actor.set(values);
            done?.();
            return;
        }
        actor.ease({...values, duration, mode: this.ease ?? mode, onComplete: done});
    }

    // Both layers finish independently. A cancelled pair cannot release a newer grab.
    launcher(grid, glass, opening, fresh, done) {
        const serial = ++this.serial;
        if (fresh) {
            grid.set_scale(this.scale.opening, this.scale.opening);
            grid.opacity = glass.opacity = 0;
        }
        const opacity = opening ? 255 : 0;
        const scale = opening ? 1 : this.scale.closing;
        const mode = opening ? OUT : IN;
        let pending = 2;
        const complete = () => {
            if (serial === this.serial && --pending === 0)
                done();
        };
        const length = (actor, name) => Math.round(this.time[name] *
            (fresh || Math.abs(opacity - actor.opacity) === 255
                ? 1 : Math.abs(opacity - actor.opacity) / 255));
        this.run(glass, {opacity}, length(glass, opening ? 'background-open' : 'background-close'),
            complete, mode);
        this.run(grid, {opacity, scale_x: scale, scale_y: scale},
            length(grid, opening ? 'opening' : 'closing'), complete, mode);
    }

    cancel(grid, layers) {
        this.serial++;
        layers?.remove_all_transitions();
        if (grid) {
            grid.remove_all_transitions();
            grid.set_scale(1, 1);
            grid.opacity = 255;
        }
    }

    feedback(button, icon) {
        icon.set_pivot_point(0.5, 0.5);
        let pressed = false;
        const update = () => {
            if (!button.mapped || button.confirming)
                return;
            button.feedbackIcon = icon;
            const down = button.pressed;
            const focus = button.has_key_focus();
            const hover = button.hover;
            const scale = !this.decorative ? 1 : down ? this.scale.press : hover ? this.scale.hover
                : focus && this.enabled ? interaction.focus : 1;
            const duration = down ? this.time.press
                : pressed || (!hover && !focus) ? this.time.return : this.time.hover;
            pressed = down;
            this.run(icon, {scale_x: scale, scale_y: scale,
                opacity: down ? interaction.pressed : !this.enabled && hover ? 235 : 255}, duration);
        };
        for (const signal of ['notify::hover', 'notify::pressed', 'key-focus-in', 'key-focus-out'])
            button.connect(signal, update);
    }

    confirm(button) {
        if (!button || !this.decorative)
            return;
        button.confirming = true;
        const icon = button.get_child().get_first_child();
        button.feedbackIcon = icon;
        if (icon.frosted) {
            icon.frosted.confirm();
            return;
        }
        const scale = interaction.pulse;
        this.run(icon, {scale_x: scale, scale_y: scale, opacity: 255}, this.time.press, () => {
            this.run(icon, {scale_x: 1, scale_y: 1}, this.time.return);
        });
    }
}
