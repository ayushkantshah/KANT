import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {Backup} from '../config/backup.js';
import {title} from './catalog.js';
import {checkShortcut} from './shortcuts.js';

export function dataPage(ui, metadata) {
    const page = new Adw.PreferencesPage({title: 'Data', icon_name: 'drive-harddisk-symbolic'});
    ui.pages.push(page);
    const backup = new Backup(ui.s, metadata['version-name']);
    const group = new Adw.PreferencesGroup({title: 'Backup and restore',
        description: 'Backups use portable JSON. Imports replace included values only. A recovery copy is saved before changes.'});
    page.add(group);
    const restore = file => {
        const data = backup.read(file);
        backup.plan(data);
        for (const [key, values] of Object.entries(data.preferences ?? {})) {
            if (key.endsWith('-shortcut')) {
                for (const v of values)
                    checkShortcut(ui.s, key, v, data.preferences);
            }
        }
        ui.confirm('Restore ' + data.scope + '?', data.layout
            ? 'Saved pages, folders and positions will be replaced. No applications will be removed.'
            : 'Included preferences will be replaced. Your layout will stay intact.', 'Restore', () => {
            backup.restore(data);
            ui.toast('Configuration restored');
        });
    };
    function choose(scope) {
        const dialog = new Gtk.FileDialog({title: scope ? 'Export ' + scope : 'Import KANT configuration'});
        const method = scope ? 'save' : 'open';
        if (scope)
            dialog.initial_name = 'KANT-' + scope + '.json';
        const request = ui.cancellable;
        dialog[method](ui.window, request, (_, result) => {
            try {
                const file = dialog[method + '_finish'](result);
                if (request.is_cancelled() || !ui.window)
                    return;
                if (!scope)
                    return restore(file);
                backup.export(file, scope);
                ui.toast('Backup exported');
            } catch (error) {
                if (!request.is_cancelled() && ui.window && !error.matches?.(Gtk.DialogError, Gtk.DialogError.DISMISSED))
                    ui.toast(error.message);
            }
        });
    }
    for (const scope of ['appearance', 'preferences', 'layout', 'complete'])
        ui.action(group, 'Export ' + ({preferences: 'all preferences', layout: 'application layout',
            complete: 'complete configuration'}[scope] ?? scope), 'document-save-symbolic', () => choose(scope));
    ui.action(group, 'Import configuration', 'document-open-symbolic', () => choose(null));
    ui.action(group, 'Recover previous configuration', 'edit-undo-symbolic', () => restore(backup.recovery));
    const resets = new Adw.PreferencesGroup({title: 'Reset'});
    page.add(resets);
    ui.action(resets, 'Reset all preferences', 'view-refresh-symbolic', () =>
        ui.confirm('Reset all preferences?', 'Restore defaults for all controls. Keep apps, folders and pages.',
            'Reset', () => ui.reset(backup.keys)));
    ui.action(resets, 'Reset application layout', 'edit-clear-all-symbolic', () =>
        ui.confirm('Reset application layout?', 'Remove folders and page breaks, then sort apps alphabetically. Your applications and settings will stay installed.',
            'Reset layout', () => {
                backup.resetLayout();
                ui.toast('Application layout reset');
            }));
    const info = new Adw.PreferencesGroup();
    page.add(info);
    ui.action(info, 'About KANT', 'help-about-symbolic', () => {
        const about = new Adw.AboutDialog({application_name: 'KANT', application_icon: 'io.github.kant.Launcher',
            comments: 'A lightweight, customisable application launcher for the GNOME desktop.',
            version: metadata['version-name']});
        about.add_credit_section('Runtime', ['GNOME Shell ' + metadata.currentShell, 'Supported Shell ' + metadata['shell-version'].join(', '),
            'GTK ' + Gtk.get_major_version() + '.' + Gtk.get_minor_version(),
            'Libadwaita ' + Adw.get_major_version() + '.' + Adw.get_minor_version()]);
        about.present(ui.window);
    });
}
