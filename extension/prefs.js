import Gtk from 'gi://Gtk?version=4.0';
import {PACKAGE_VERSION} from "resource:///org/gnome/Shell/Extensions/js/misc/config.js";
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {build} from './src/preferences/window.js';

export default class KantPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        // Resolve the logo in General and About without a host icon theme install.
        const theme = Gtk.IconTheme.get_for_display(window.get_display());
        const path = this.dir.get_child('icons').get_path();
        if (!theme.get_search_path().includes(path))
            theme.add_search_path(path);
        build(window, this.getSettings(), {...this.metadata, currentShell: PACKAGE_VERSION});
    }
}
