import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

export class PanelButton {
    constructor(activation, extension) {
        const s = activation.settings;
        const mode = s.get_string('panel-button-mode');
        if (!s.get_boolean('panel-button-enabled') || mode === 'hidden')
            return;
        this.indicator = new PanelMenu.Button(0, 'KANT', true);
        this.indicator.can_focus = false;
        const button = new St.Button({accessible_name: 'KANT — Show Applications',
            can_focus: true, track_hover: true});
        if (mode === 'text')
            button.label = 'KANT';
        else {
            const file = extension.dir.get_child('icons').get_child('kant-symbolic.svg');
            button.set_child(new St.Icon({gicon: new Gio.FileIcon({file}), style_class: 'system-status-icon'}));
        }
        this.indicator.add_child(button);
        const menu = new PopupMenu.PopupMenu(button, 0.5, St.Side.TOP);
        this.menu = menu;
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        this.manager = new PopupMenu.PopupMenuManager(button);
        this.manager.addMenu(menu);
        menu.addAction('KANT Preferences…', () => extension.openPreferences());
        button.connect('button-press-event', (_, event) => {
            if (event.get_button() !== 3)
                return Clutter.EVENT_PROPAGATE;
            this.hide();
            menu.toggle();
            return Clutter.EVENT_STOP;
        });
        button.connect('clicked', () => {
            this.hide();
            activation.toggle(Main.layoutManager.findMonitorForActor(button));
        });
        button.connect('notify::hover', () => {
            this.hide();
            if (button.hover && s.get_boolean('panel-tooltip')) {
                this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 450, () => {
                    this.timer = 0;
                    if (button.mapped && !menu.isOpen && !activation.isOpen()) {
                        const [x, y] = button.get_transformed_position();
                        this.tip = new St.Label({text: 'KANT', style_class: 'dash-label'});
                        Main.layoutManager.addChrome(this.tip);
                        const m = Main.layoutManager.findMonitorForActor(button);
                        const width = this.tip.get_preferred_width(-1)[1];
                        this.tip.set_position(Math.max(m.x, Math.min(m.x + m.width - width,
                            Math.round(x + (button.width - width) / 2))), y + button.height);
                    }
                    return GLib.SOURCE_REMOVE;
                });
            }
        });
        Main.panel.addToStatusArea(extension.uuid, this.indicator, 1, s.get_string('panel-button-position'));
    }

    hide() {
        if (this.timer)
            GLib.Source.remove(this.timer);
        this.timer = 0;
        this.tip?.destroy();
        this.tip = null;
    }

    destroy() {
        this.hide();
        this.menu?.destroy();
        this.indicator?.destroy();
    }
}
