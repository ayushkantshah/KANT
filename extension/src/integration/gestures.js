import Clutter from 'gi://Clutter';

const Phase = Clutter.TouchpadGesturePhase;

export class Pinch {
    constructor(activation) {
        this.activation = activation;
        this.host = activation.host;
        this.reset();
    }

    handle(event) {
        const type = event.type();
        if (type !== Clutter.EventType.TOUCHPAD_PINCH) {
            if ([Clutter.EventType.KEY_PRESS, Clutter.EventType.BUTTON_PRESS,
                Clutter.EventType.TOUCH_BEGIN, Clutter.EventType.SCROLL].includes(type))
                this.cancel();
            return false;
        }
        return this.step(event.get_gesture_phase(), event.get_touchpad_gesture_finger_count(),
            event.get_gesture_pinch_scale());
    }

    step(phase, fingers, scale) {
        const h = this.host;
        const s = this.activation.settings;
        if (phase === Phase.BEGIN) {
            this.cancel();
            if (fingers !== 4 || h.state !== 'OPEN' || h.panel || h.menu || h.drag.ctx ||
                h.search.active || h.search.text.has_key_focus() || !this.activation.available())
                return false;
            h.cancelGesture();
            h.search.entry.remove_all_transitions();
            this.active = true;
            this.direction = s.get_string('gesture-direction') === 'inward' ? -1 : 1;
        } else if (!this.active) {
            return false;
        } else if (phase === Phase.CANCEL || fingers !== 4 || !Number.isFinite(scale)) {
            this.cancel();
        } else if (phase === Phase.UPDATE) {
            this.progress = Math.min(1, Math.max(0, (scale - 1) * this.direction));
            if (h.motion.enabled) {
                const zoom = 1 + this.progress * (h.motion.scale.closing - 1);
                h.search.entry.opacity = Math.round(235 * (1 - this.progress));
                h.grid.content.set_scale(zoom, zoom);
                h.grid.content.opacity = h.glass.layers.opacity = Math.round(255 * (1 - this.progress));
            }
        } else if (phase === Phase.END) {
            if (this.progress >= s.get_double('gesture-threshold'))
                this.activation.close();
            else
                this.cancel();
        }
        return true;
    }

    cancel() {
        if (!this.active)
            return;
        this.reset();
        this.host.search.style(false);
        this.host.enter(false);
    }

    reset() {
        this.active = false;
        this.progress = 0;
    }
}
