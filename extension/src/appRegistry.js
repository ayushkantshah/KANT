import Shell from 'gi://Shell';
import * as ParentalControls from 'resource:///org/gnome/shell/misc/parentalControlsManager.js';

export class AppRegistry {
    constructor(changed) {
        this.system = Shell.AppSystem.get_default();
        this.controls = ParentalControls.getDefault();
        this.installed = this.system.connect('installed-changed', changed);
        this.filter = this.controls.connect('app-filter-changed', changed);
    }

    visible(info) {
        return info && info.get_id() !== 'io.github.kant.Launcher.desktop' && !info.get_is_hidden() && !info.get_nodisplay() &&
            this.controls.shouldShowApp(info);
    }

    list() {
        const apps = new Map();
        for (const info of this.system.get_installed()) {
            try {
                const id = info.get_id();
                if (!id || apps.has(id) || !this.visible(info))
                    continue;
                const app = this.system.lookup_app(id);
                if (app)
                    apps.set(id, app);
            } catch (error) {
                console.warn(`[KANT] Skipping invalid desktop entry: ${error}`);
            }
        }
        const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
        return [...apps.values()].sort((a, b) =>
            collator.compare(a.get_name(), b.get_name()) ||
            collator.compare(a.get_id(), b.get_id()));
    }

    activate(id, action = null) {
        const app = this.system.lookup_app(id);
        if (!app || !this.visible(app.get_app_info()))
            throw new Error(`Application no longer available: ${id}`);
        if (action) {
            if (!app.get_app_info().list_actions().includes(action))
                throw new Error('Application action no longer available');
            app.launch_action(action, global.get_current_time(), -1);
        } else {
            app.activate();
        }
    }

    destroy() {
        this.system.disconnect(this.installed);
        this.controls.disconnect(this.filter);
    }
}
