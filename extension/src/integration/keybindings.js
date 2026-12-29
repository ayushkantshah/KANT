import {debug} from '../settings.js';
import {validShortcut} from '../config/values.js';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class Keybindings {
    constructor(activation) {
        this.activation = activation;
        this.actions = new Map();
        this.working = new Map();
        this.update();
    }

    update() {
        if (this.restoring)
            return;
        this.destroy();
        const s = this.activation.settings;
        if (!s.get_boolean('keyboard-shortcut-enabled'))
            return;
        for (const action of ['toggle', 'open', 'close', 'search']) {
            const name = action + '-shortcut';
            const requested = s.get_strv(name);
            const registered = [];
            for (const key of new Set(requested)) {
                if (!validShortcut(name, key)) {
                    console.warn(`[KANT] Skipping invalid shortcut for ${action}`);
                    continue;
                }
                // Ask Mutter to reserve each accelerator independently. Named settings
                // bindings do not report collisions per accelerator.
                const id = global.display.grab_accelerator(key, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT);
                if (id === Meta.KeyBindingAction.NONE) {
                    console.warn(`[KANT] Shortcut unavailable for ${action}`);
                    continue;
                }
                Main.wm.allowKeybinding(Meta.external_binding_name_for_action(id),
                    Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW);
                this.actions.set(id, action);
                registered.push(key);
                if (debug)
                    console.log(`[KANT] Registered ${action} shortcut`);
            }
            const previous = this.working.get(name);
            if (requested.length && !registered.length && previous?.length) {
                this.restoring = true;
                try {
                    this.working.delete(name);
                    s.set_strv(name, previous);
                    Main.notify('KANT', 'Shortcut unavailable. Restoring the previous shortcut.');
                } finally {
                    this.restoring = false;
                }
                this.update();
                return;
            }
            this.working.set(name, registered);
        }
        if (this.actions.size)
            this.signal = global.display.connect('accelerator-activated', (_, id) => this.dispatch(id));
    }

    dispatch(id) {
        const action = this.actions.get(id);
        return action ? this.activation[action]() : false;
    }

    handle(event) {
        // KANT's modal grab uses NONE. Resolve only KANT's registered actions
        // inside the existing captured-event handler, preserving all other keys.
        const id = global.display.get_keybinding_action(event.get_key_code(), event.get_state());
        if (!this.actions.has(id))
            return false;
        if (!(event.get_flags() & Clutter.EventFlags.FLAG_REPEATED))
            this.dispatch(id);
        return true;
    }

    destroy() {
        if (this.signal)
            global.display.disconnect(this.signal);
        this.signal = 0;
        for (const id of this.actions.keys()) {
            Main.wm.allowKeybinding(Meta.external_binding_name_for_action(id), Shell.ActionMode.NONE);
            global.display.ungrab_accelerator(id);
        }
        this.actions.clear();
    }
}
