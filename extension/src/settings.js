import GLib from 'gi://GLib';
import {colour} from './config/values.js';

export const debug = GLib.getenv('KANT_DEBUG') === '1';

const levels = ['live', 'cached', 'wallpaper', 'plain'];
const preferred = {quality: 0, balanced: 1, adaptive: 1, efficiency: 2};

export class GlassSettings {
    constructor(settings) {
        this.settings = settings;
        this.penalty = 0;
        this.slow = 0;
    }

    read() {
        const s = this.settings;
        const profile = s.get_string('performance-profile');
        const mode = s.get_string('blur-mode');
        const enabled = s.get_boolean('blur-enabled');
        const adaptive = enabled && mode === 'auto' && profile === 'adaptive' &&
            s.get_boolean('adaptive-enabled');
        const index = mode === 'auto' ? preferred[profile] + (adaptive ? this.penalty : 0)
            : levels.indexOf(mode);
        return {
            mode: enabled ? levels[index] : 'plain',
            adaptive,
            snapshotScale: s.get_string('snapshot-scale') === 'half' ? 0.5 : 1,
            radius: s.get_int('blur-radius'),
            brightness: s.get_double('brightness'),
            color: colour(s, 'tint-color'),
            opacity: s.get_double('tint-opacity'),
        };
    }

    // Change the next open only after three consistently slow transitions.
    // Never raise the cost again in the same enable cycle.
    sample(intervals) {
        if (!intervals.length || this.penalty >= 2)
            return;
        const missed = intervals.filter(ms => ms > 27).length;
        this.slow = missed * 2 >= intervals.length ? this.slow + 1 : 0;
        if (this.slow >= 3) {
            this.slow = 0;
            this.penalty++;
            if (debug)
                console.log(`[KANT] Slow transitions, next adaptive background: ${levels[1 + this.penalty]}`);
        }
    }
}
