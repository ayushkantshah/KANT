import Cogl from 'gi://Cogl';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {compose, shadow, surface} from './material.js';

function texture(bytes, size) {
    const image = St.ImageContent.new_with_preferred_size(size, size);
    const context = global.stage.context.get_backend().get_cogl_context();
    image.set_bytes(context, new GLib.Bytes(bytes), Cogl.PixelFormat.RGBA_8888_PRE,
        size, size, size * 4);
    return image;
}

const MiB = 1024 * 1024;

// One store per enabled launcher, created on first use of Frosted. Theme
// generations never share entries. Only mapped views subscribe to jobs.
export class Textures {
    constructor() {
        this.theme = new St.IconTheme();
        this.themeSignal = this.theme.connect('changed', () => this.invalidate());
        this.views = new Set();
        this.cache = new Map();
        this.materials = new Map();
        this.jobs = new Map();
        this.bytes = 0;
        this.active = 0;
        this.idle = 0;
        this.expiry = 0;
    }

    material(size, scale) {
        const key = size + '/' + scale;
        if (!this.materials.has(key)) {
            if (this.materials.size >= 3)
                this.dropMaterial(this.materials.keys().next().value);
            const masks = [0, 1, 2].map(state => {
                const {pad, side, bytes} = shadow(size, state);
                return {pad, side, content: texture(bytes, side)};
            });
            this.materials.set(key, {base: surface(size, scale), masks});
        }
        return this.materials.get(key);
    }

    dropMaterial(key) {
        const material = this.materials.get(key);
        for (const [id, entry] of this.cache) {
            if (entry.masks === material.masks)
                this.evict(id);
        }
        this.materials.delete(key);
    }

    bind(view) {
        this.cancelExpiry();
        this.views.add(view);
        const key = view.key;
        const cached = this.cache.get(key);
        if (cached) {
            this.cache.delete(key);
            this.cache.set(key, cached);
            view.display(cached);
            return;
        }
        if (!this.jobs.has(key))
            this.jobs.set(key, {key, icon: view.icon, size: view.size, scale: view.scale});
        this.schedule();
    }

    unbind(view) {
        if (!this.views.delete(view))
            return;
        if (!this.views.size) {
            this.cancel();
            // Keep fast reopens cheap, then release even the visible page's
            // textures. No periodic work or retained artwork while idle.
            this.expiry = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 8, () => {
                this.expiry = 0;
                this.invalidate();
                this.materials.clear();
                return GLib.SOURCE_REMOVE;
            });
            this.trim(2 * MiB);
            for (const [key, value] of this.materials) {
                if (![...this.cache.values()].some(entry => entry.masks === value.masks))
                    this.materials.delete(key);
            }
        }
    }

    schedule() {
        if (this.idle || this.active >= 3)
            return;
        this.idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this.idle = 0;
            for (const job of this.jobs.values()) {
                if (job.cancel)
                    continue;
                if (![...this.views].some(v => v.key === job.key)) {
                    this.jobs.delete(job.key);
                    continue;
                }
                job.cancel = new Gio.Cancellable();
                this.active++;
                this.load(job, job.icon);
                if (this.active >= 3)
                    break;
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    load(job, icon, fallback = false) {
        const fail = error => {
            if (!fallback && !job.cancel.is_cancelled()) {
                this.load(job, new Gio.ThemedIcon({name: 'application-x-executable'}), true);
                return;
            }
            if (!job.cancel.is_cancelled())
                console.warn('[KANT] Icon unavailable: ' + error);
            this.finish(job, null);
        };
        try {
            const info = this.theme.lookup_by_gicon_for_scale(icon, 192, job.scale, St.IconLookupFlags.FORCE_SIZE);
            if (!info)
                return fail('No theme match');
            info.load_icon_async(job.cancel, (source, result) => {
                let pixbuf;
                try {
                    pixbuf = source.load_icon_finish(result);
                } catch (error) {
                    fail(error);
                    return;
                }
                this.finish(job, pixbuf);
            });
        } catch (error) {
            fail(error);
        }
    }

    finish(job, pixbuf) {
        this.active--;
        if (this.jobs.get(job.key) !== job) {
            if (this.jobs.size)
                this.schedule();
            return;
        }
        this.jobs.delete(job.key);
        try {
            const targets = [...this.views].filter(v => v.key === job.key);
            if (!targets.length || !pixbuf)
                return;
            const {size, scale, key} = job;
            const {base, masks} = this.material(size, scale);
            const rgba = compose(pixbuf, size, base);
            const entry = {content: rgba && texture(rgba, size), masks,
                bytes: rgba ? rgba.byteLength : 0};
            if (job.icon instanceof Gio.FileIcon && job.icon.get_file().is_native()) {
                try {
                    entry.monitor = job.icon.get_file().monitor_file(Gio.FileMonitorFlags.NONE, null);
                    entry.monitor.connect('changed', () => this.invalidate(key));
                } catch {
                    // Read-only or virtual files may lack monitoring support.
                }
            }
            this.cache.set(key, entry);
            this.bytes += entry.bytes;
            this.trim(6 * MiB);
            for (const view of targets)
                view.display(entry);
        } catch (error) {
            console.error('[KANT] Cannot compose icon', error);
        } finally {
            if (this.jobs.size)
                this.schedule();
        }
    }

    evict(key) {
        const entry = this.cache.get(key);
        if (entry) {
            entry.monitor?.cancel();
            this.bytes -= entry.bytes;
            this.cache.delete(key);
        }
    }

    trim(limit) {
        while (this.bytes > limit || this.cache.size > 64)
            this.evict(this.cache.keys().next().value);
    }

    cancel() {
        if (this.idle)
            GLib.Source.remove(this.idle);
        this.idle = 0;
        for (const job of this.jobs.values())
            job.cancel?.cancel();
        this.jobs.clear();
    }

    invalidate(key = null) {
        if (key)
            this.evict(key);
        else {
            this.cancel();
            for (const k of this.cache.keys())
                this.evict(k);
        }
        for (const view of this.views) {
            if (!key || view.key === key)
                this.bind(view);
        }
    }

    cancelExpiry() {
        if (this.expiry)
            GLib.Source.remove(this.expiry);
        this.expiry = 0;
    }

    destroy() {
        this.cancelExpiry();
        this.theme.disconnect(this.themeSignal);
        this.views.clear();
        this.invalidate();
        this.materials.clear();
    }
}
