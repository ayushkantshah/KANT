import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk?version=4.0';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import {pages} from './catalog.js';
import {control} from './controls.js';
import {dataPage} from './data.js';

// GNOME may reuse the preferences process for several quick opens. Keep
// one detached set of controls briefly, never a closed window or dialog.
let recent = null;

class Preferences {
    constructor(settings) {
        this.s = settings;
        this.widgets = new Map();
        this.signals = [];
        this.handlers = [];
        this.pages = [];
    }

    attach(window) {
        this.window = window;
        this.cancellable = new Gio.Cancellable();
        window.search_enabled = true;
        window.title = 'KANT Preferences';
        window.set_default_size(1020, 680);
        for (const page of this.pages) {
            window.add(page);
            page.scroll_to_top();
        }
        const close = window.connect('close-request', () => {
            window.disconnect(close);
            this.cancellable.cancel();
            if (this.closeSource)
                GLib.Source.remove(this.closeSource);
            this.closeSource = 0;
            this.object?.unexport();
            if (this.owner)
                Gio.bus_unown_name(this.owner);
            this.owner = 0;
            this.object = null;
            for (const page of this.pages)
                window.remove(page);
            this.window = null;
            if (recent || window.get_visible_dialog()) {
                this.release();
            } else {
                recent = this;
                this.expiry = GLib.timeout_add(GLib.PRIORITY_LOW, 2000, () => {
                    recent = null;
                    this.release();
                    return GLib.SOURCE_REMOVE;
                });
            }
            return false;
        });
        this.expose();
    }

    release() {
        for (const [widget, handler] of this.handlers)
            widget.disconnect(handler);
        for (const id of this.signals)
            this.s.disconnect(id);
        for (const widget of this.widgets.values()) {
            if (widget instanceof Gtk.Switch)
                Gio.Settings.unbind(widget, 'active');
        }
        this.handlers = [];
        this.signals = [];
        this.widgets.clear();
        this.pages = [];
    }

    on(widget, signal, callback) {
        this.handlers.push([widget, widget.connect(signal, callback)]);
    }

    watch(key, callback) {
        this.signals.push(this.s.connect('changed::' + key, callback));
        callback();
    }

    toast(text) {
        this.window.add_toast(new Adw.Toast({title: GLib.markup_escape_text(text, -1)}));
    }

    button(icon, label, run) {
        const button = new Gtk.Button({icon_name: icon, tooltip_text: label,
            valign: Gtk.Align.CENTER, css_classes: ['flat']});
        this.on(button, 'clicked', run);
        return button;
    }

    action(group, title, icon, run) {
        const row = new Adw.ActionRow({title, activatable: true});
        row.add_prefix(new Gtk.Image({icon_name: icon}));
        row.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
        this.on(row, 'activated', () => {
            try {
                run();
            } catch (error) {
                this.toast(error.message);
            }
        });
        group.add(row);
    }

    confirm(heading, body, label, run) {
        const dialog = new Adw.AlertDialog({heading, body});
        dialog.add_response('cancel', 'Cancel');
        dialog.add_response('apply', label);
        dialog.default_response = dialog.close_response = 'cancel';
        dialog.set_response_appearance('apply', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', (_, response) => {
            if (response === 'apply') {
                try {
                    run();
                } catch (error) {
                    this.toast(error.message);
                }
            }
        });
        dialog.present(this.window);
    }

    reset(keys) {
        const pending = new Gio.Settings({settings_schema: this.s.settings_schema});
        pending.delay();
        for (const key of keys)
            pending.reset(key);
        pending.apply();
        this.toast('Defaults restored');
    }

    preview() {
        const request = this.cancellable;
        Gio.DBus.session.call('io.github.kant.Launcher', '/io/github/kant/Launcher',
            'io.github.kant.Launcher', 'Open', null, null, Gio.DBusCallFlags.NO_AUTO_START,
            2500, request, (bus, result) => {
                try {
                    if (bus.call_finish(result).deepUnpack()[0])
                        return;
                } catch {
                    // The extension may be disabled independently of this window.
                }
                if (!request.is_cancelled() && this.window)
                    this.toast('KANT is unavailable in this session');
            });
    }

    // Devkit-only window reuse. No service remains after close.
    expose() {
        if (!GLib.getenv('KANT_DEV_SESSION'))
            return;
        const id = 'io.github.kant.Preferences';
        this.owner = Gio.bus_own_name(Gio.BusType.SESSION, id, Gio.BusNameOwnerFlags.DO_NOT_QUEUE,
            null, connection => {
                if (!this.owner)
                    return;
                this.object = Gio.DBusExportedObject.wrapJSObject(
                    `<node><interface name="${id}"><method name="Present"/><method name="Close"/></interface></node>`,
                    {Present: () => this.window.present(), Close: () => {
                        if (this.closeSource)
                            return;
                        this.closeSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                            this.closeSource = 0;
                            this.window.close();
                            return GLib.SOURCE_REMOVE;
                        });
                    }});
                this.object.export(connection, '/io/github/kant/Preferences');
            }, null);
    }
}

export function build(window, settings, metadata) {
    const ui = recent ?? createControls(settings, metadata);
    if (recent) {
        GLib.Source.remove(ui.expiry);
        recent = null;
    }
    ui.attach(window);
    return ui;
}

function createControls(settings, metadata) {
    const ui = new Preferences(settings);
    for (const [title, icon, sections] of pages) {
        const page = new Adw.PreferencesPage({title, icon_name: icon, name: title});
        ui.pages.push(page);
        if (title === 'General') {
            const start = new Adw.PreferencesGroup();
            const hero = new Adw.ActionRow({title: 'KANT', subtitle: 'Press Escape to return from preview'});
            hero.add_prefix(new Gtk.Image({icon_name: 'io.github.kant.Launcher', pixel_size: 48}));
            const open = new Gtk.Button({label: 'Preview KANT', valign: Gtk.Align.CENTER,
                css_classes: ['suggested-action', 'pill']});
            ui.on(open, 'clicked', () => ui.preview());
            hero.add_suffix(open);
            start.add(hero);
            page.add(start);
        }
        for (const [name, description, keys] of sections) {
            const group = new Adw.PreferencesGroup({title: name, description});
            const list = keys.split(' ');
            group.header_suffix = ui.button('view-refresh-symbolic', 'Reset ' + name, () =>
                ui.confirm('Reset ' + name + '?', 'Restore defaults for this group only.', 'Reset', () => ui.reset(list)));
            for (const key of list)
                group.add(control(ui, key));
            page.add(group);
        }
        if (title === 'General' && GioUnix.DesktopAppInfo.new('io.github.kant.Launcher.desktop')?.should_show()) {
            const dock = new Adw.PreferencesGroup({title: 'Dock'});
            dock.add(new Adw.ActionRow({title: 'KANT is available in Activities',
                subtitle: 'In Activities, right-click KANT and choose Add to Favorites. The launcher works without a Dock.'}));
            page.add(dock);
        }
        const reset = new Adw.PreferencesGroup();
        ui.action(reset, 'Reset ' + title, 'view-refresh-symbolic', () =>
            ui.confirm('Reset ' + title + '?', 'Restore the controls on this page. Your arrangement will stay intact.',
                'Reset', () => ui.reset(sections.flatMap(g => g[2].split(' ')))));
        page.add(reset);
    }
    dataPage(ui, metadata);
    const depends = (parent, keys, test = Boolean) => ui.watch(parent, () => {
        for (const key of keys.split(' '))
            ui.widgets.get(key).sensitive = test(settings.get_value(parent).unpack());
    });
    depends('custom-grid', 'icon-size grid-columns grid-rows column-gap row-gap margin-top margin-bottom margin-side');
    depends('performance-profile', 'adaptive-enabled', v => v === 'adaptive');
    depends('touchpad-gestures-enabled', 'gesture-direction gesture-threshold');
    depends('folder-border', 'folder-border-opacity');
    depends('panel-button-enabled', 'panel-button-position panel-button-mode panel-tooltip');
    depends('hot-corner-enabled', 'hot-corner-position hot-corner-size hot-corner-delay hot-corner-cooldown fullscreen-suppression');
    depends('layout-locked', 'drag-enabled drag-grouping drag-open drag-edge drag-effects', v => !v);
    return ui;
}
