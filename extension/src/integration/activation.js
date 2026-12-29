import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class Activation {
    constructor(host, settings) {
        this.host = host;
        this.settings = settings;
    }

    isOpen() {
        return !!this.pending || ['OPEN', 'OPENING'].includes(this.host.state);
    }

    getState() {
        return this.pending ? 'OPENING' : this.host.state;
    }

    available() {
        const h = this.host;
        if (h.blocked || h.activating || global.display.is_grabbed())
            return false;
        if (h.grab)
            return !h.grab.is_revoked() && Main.modalCount === 1 && !Main.overview.visible;
        if (Main.overview.visible)
            return Main.actionMode === Shell.ActionMode.OVERVIEW && Main.modalCount === 1;
        return Main.actionMode === Shell.ActionMode.NORMAL && Main.modalCount === 0;
    }

    monitor() {
        const layout = Main.layoutManager;
        const policy = this.settings.get_string('monitor-policy');
        if (policy === 'primary')
            return layout.primaryMonitor;
        if (policy === 'focused') {
            const index = global.display.focus_window?.get_monitor();
            if (layout.monitors[index])
                return layout.monitors[index];
        }
        return layout.currentMonitor ?? layout.primaryMonitor;
    }

    open(monitor = null, focus = false) {
        const h = this.host;
        if (this.pending) {
            this.pending.focus ||= focus;
            return true;
        }
        if (!this.available())
            return false;
        monitor ??= this.monitor();
        if (!Main.layoutManager.monitors.includes(monitor))
            return false;
        if (Main.overview.visible) {
            // Overview releases its grab after emitting hidden.
            this.pending = {monitor, focus};
            this.hidden = Main.overview.connect('hidden', () => {
                this.idle = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                    this.idle = 0;
                    const request = this.pending;
                    this.cancel();
                    if (!Main.overview.visible)
                        this.open(request.monitor, request.focus);
                    return GLib.SOURCE_REMOVE;
                });
            });
            this.timeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 2000, () => {
                this.timeout = 0;
                this.cancel();
                return GLib.SOURCE_REMOVE;
            });
            Main.overview.hide();
            return true;
        }
        h.pinch?.cancel();
        h.open(monitor);
        if (focus && h.grab && h.search.enabled) {
            h.drag.cancel(true);
            h.dismissMenu(false);
            h.dropPanel(false);
            h.search.focus();
        }
        return !!h.grab;
    }

    search() {
        return this.open(null, true);
    }

    close() {
        this.cancel();
        this.host.close();
        return true;
    }

    toggle(monitor = null) {
        return this.isOpen() ? this.close() : this.open(monitor);
    }

    cancel() {
        if (this.hidden)
            Main.overview.disconnect(this.hidden);
        if (this.idle)
            GLib.Source.remove(this.idle);
        if (this.timeout)
            GLib.Source.remove(this.timeout);
        this.hidden = this.idle = this.timeout = 0;
        this.pending = null;
    }
}
