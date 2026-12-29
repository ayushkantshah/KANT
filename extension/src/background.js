import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Mtk from 'gi://Mtk';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Background from 'resource:///org/gnome/shell/ui/background.js';
import {rgba} from './config/values.js';
import {GlassSettings} from './settings.js';

function tintStyle(config, mode) {
    const opacity = mode === 'plain' ? Math.max(0.58, config.opacity) : config.opacity;
    return 'background-color: ' + rgba(config.color, opacity) + ';';
}

export class Glass {
    constructor(settings) {
        this.config = new GlassSettings(settings);
    }

    prepare(root, monitor, scale, canCapture) {
        this.clear();
        const config = this.config.read();
        const {width, height} = monitor;
        const layers = new St.Widget({width, height, clip_to_allocation: true});
        root.insert_child_at_index(layers, 0);
        this.layers = layers;
        let mode = config.mode;
        if (!canCapture && (mode === 'cached' || mode === 'live'))
            mode = 'wallpaper';
        while (mode !== 'plain') {
            try {
                this.source = new St.Widget({width, height});
                layers.add_child(this.source);
                if (mode === 'cached') {
                    // Only called with KANT hidden. Keep the compositor texture on the GPU.
                    const {x, y} = monitor;
                    const rect = new Mtk.Rectangle({x, y, width, height});
                    const [, , , captureScale] = global.stage.get_capture_final_size(rect);
                    const content = global.stage.paint_to_content(rect, captureScale * config.snapshotScale,
                        null, Clutter.PaintFlag.NO_CURSORS);
                    if (!content)
                        throw new Error('No compositor texture');
                    this.source.content = content;
                } else if (mode === 'wallpaper') {
                    this.wallpaper = new Background.BackgroundManager({
                        container: this.source, monitorIndex: monitor.index, controlPosition: false,
                    });
                }
                this.source.add_effect_with_name('kant-blur', new Shell.BlurEffect({
                    mode: mode === 'live' ? Shell.BlurMode.BACKGROUND : Shell.BlurMode.ACTOR,
                    radius: Math.round(config.radius * scale),
                    brightness: config.brightness,
                }));
                break;
            } catch (error) {
                console.warn(`[KANT] ${mode} unavailable: ${error}`);
                this.removeSource();
                mode = mode === 'wallpaper' ? 'plain' : 'wallpaper';
            }
        }
        this.mode = mode;
        layers.add_child(new St.Widget({width, height, style: tintStyle(config, mode)}));
        if (config.adaptive && mode !== 'plain' && St.Settings.get().enable_animations) {
            this.intervals = [];
            let previous = 0;
            this.paint = global.stage.connect('after-paint', () => {
                const now = GLib.get_monotonic_time() / 1000;
                if (previous && now - previous > 4)
                    this.intervals.push(now - previous);
                previous = now;
            });
        }
    }

    refresh(scale) {
        const config = this.config.read();
        const blur = this.source?.get_effect('kant-blur');
        if (blur) {
            blur.radius = Math.round(config.radius * scale);
            blur.brightness = config.brightness;
        }
        this.layers.get_last_child().style = tintStyle(config, this.mode);
    }

    finishOpening(complete = true) {
        if (!this.paint)
            return;
        global.stage.disconnect(this.paint);
        this.paint = 0;
        if (complete)
            this.config.sample(this.intervals);
        this.intervals = null;
    }

    removeSource() {
        this.wallpaper?.destroy();
        this.wallpaper = null;
        if (this.source) {
            this.source.clear_effects();
            this.source.content = null;
            this.source.destroy();
            this.source = null;
        }
    }

    clear() {
        this.finishOpening(false);
        this.removeSource();
        this.layers?.destroy();
        this.layers = null;
        this.mode = null;
    }
}
