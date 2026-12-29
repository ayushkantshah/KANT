import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Launcher} from './src/launcher.js';
import {Activation} from './src/integration/activation.js';
import {Service} from './src/integration/dbusService.js';
import {Keybindings} from './src/integration/keybindings.js';
import {PanelButton} from './src/integration/panelButton.js';
import {Pinch} from './src/integration/gestures.js';
import {HotCorners} from './src/integration/hotCorners.js';

export default class KantExtension extends Extension {
    enable() {
        this.settings = this.getSettings();
        this.launcher = new Launcher(this.settings);
        this.activation = new Activation(this.launcher, this.settings);
        this.launcher.bindings = new Keybindings(this.activation);
        this.service = new Service(this.activation);
        this.configure('');
        this.changed = this.settings.connect('changed', (_, key) => this.configure(key));
    }

    configure(key) {
        if (key)
            this.launcher.configure(key);
        if (!key || key.startsWith('panel-button-')) {
            this.panel?.destroy();
            this.panel = new PanelButton(this.activation, this);
        }
        if (!key || key.startsWith('hot-corner-')) {
            this.corners?.destroy();
            this.corners = this.settings.get_boolean('hot-corner-enabled')
                ? new HotCorners(this.activation) : null;
        }
        if (!key || key.startsWith('gesture-') || key === 'touchpad-gestures-enabled') {
            this.launcher.pinch?.cancel();
            this.launcher.pinch = this.settings.get_boolean('touchpad-gestures-enabled')
                ? new Pinch(this.activation) : null;
        }
        if ((key.endsWith('-shortcut') && key !== 'rearrange-shortcut') || key === 'keyboard-shortcut-enabled')
            this.launcher.bindings.update();
    }

    disable() {
        if (this.changed)
            this.settings.disconnect(this.changed);
        this.service?.destroy();
        this.activation?.cancel();
        this.launcher?.bindings?.destroy();
        this.corners?.destroy();
        this.panel?.destroy();
        this.launcher?.destroy();
        this.panel = this.corners = this.launcher = this.service = this.activation = this.settings = null;
        this.changed = 0;
    }
}
