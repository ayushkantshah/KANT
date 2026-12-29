import Gtk from 'gi://Gtk?version=4.0';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {validate, readLayout} from '../folders.js';
import {validShortcut, shortcutKeys} from './values.js';
import {appearance} from '../preferences/catalog.js';

const maxBytes = 4 * 1024 * 1024;
const scopes = ['appearance', 'preferences', 'layout', 'complete'];
const empty = () => ({version: 2, folders: [], order: [], breaks: []});

function check(ok, message) {
    if (!ok)
        throw Error(message);
}

// Only preferences and the offline backup tool load this module.
export function canonicalShortcut(value) {
    const [ok, key, mask] = Gtk.accelerator_parse(value);
    return ok ? Gtk.accelerator_name(key, mask) : null;
}

// File.equal() compares paths. A chooser can reach the same local file
// through a symlink, including a symlink to the configuration directory.
function identity(file) {
    if (!file?.is_native())
        return null;
    try {
        return file.query_info('id::file', Gio.FileQueryInfoFlags.NONE, null)
            .get_attribute_string('id::file');
    } catch (error) {
        if (error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
            return null;
        throw error;
    }
}

function write(file, data, etag = null) {
    const bytes = new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n');
    check(bytes.length <= maxBytes, 'Configuration exceeds 4 MiB');
    file.replace_contents(bytes, etag, false, Gio.FileCreateFlags.PRIVATE, null);
}

export class Backup {
    constructor(settings, version) {
        this.s = settings;
        this.version = version;
        this.keys = settings.settings_schema.list_keys().filter(k => k !== 'single-super-key-enabled');
        this.dir = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_config_dir(), 'kant']));
        this.layout = this.dir.get_child('folders.json');
        this.recovery = this.dir.get_child('before-restore.json');
    }

    snapshot(scope) {
        check(scopes.includes(scope), 'Unknown configuration category');
        const data = {format: 'KANT', version: 1, kantVersion: this.version,
            exported: new Date().toISOString(), scope};
        if (scope !== 'layout') {
            const keys = scope === 'appearance' ? appearance : this.keys;
            data.preferences = Object.fromEntries(keys.map(k => [k, this.s.get_value(k).deepUnpack()]));
        }
        if (scope === 'layout' || scope === 'complete') {
            // Match the launcher's interrupted-write recovery. Never substitute
            // an empty grid when the only surviving layout is the previous one.
            const previous = this.dir.get_child('folders.json~');
            data.layout = empty();
            for (const file of [this.layout, previous]) {
                try {
                    data.layout = readLayout(file);
                    break;
                } catch (error) {
                    if (!error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
                        throw error;
                }
            }
        }
        return data;
    }

    export(file, scope) {
        const stores = [this.layout, this.recovery, this.dir.get_child('folders.json~')];
        const target = identity(file);
        const parent = identity(file.get_parent());
        const sameDir = parent && parent === identity(this.dir);
        check(!stores.some(store => file.equal(store) ||
            (sameDir && file.get_basename() === store.get_basename()) ||
            (target && target === identity(store))), 'Choose a separate export file');
        write(file, this.snapshot(scope));
    }

    read(file) {
        check(file.query_info('standard::size', 0, null).get_size() <= maxBytes, 'File exceeds 4 MiB');
        const bytes = file.load_contents(null)[1];
        check(bytes.length <= maxBytes, 'File exceeds 4 MiB');
        const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
        // Accept earlier standalone KANT layout exports as layout only.
        return data?.format === undefined && Array.isArray(data?.folders)
            ? {format: 'KANT', version: 1, scope: 'layout', layout: data} : data;
    }

    plan(data) {
        check(data?.format === 'KANT' && data.version === 1 && scopes.includes(data.scope),
            'Unsupported KANT backup');
        const layout = ['layout', 'complete'].includes(data.scope);
        check(layout === Object.hasOwn(data, 'layout') &&
            (data.scope !== 'layout') === Object.hasOwn(data, 'preferences'), 'Incomplete backup');
        if (layout)
            validate(data.layout);
        const changes = new Map();
        if (data.scope === 'layout')
            return changes;
        const prefs = data.preferences;
        check(prefs && typeof prefs === 'object' && !Array.isArray(prefs) &&
            Object.keys(prefs).length, 'Empty preferences');
        const allowed = data.scope === 'appearance' ? appearance : this.keys;
        for (const [key, value] of Object.entries(prefs)) {
            check(allowed.includes(key) && this.s.is_writable(key), 'Unsupported setting ' + key);
            const schema = this.s.settings_schema.get_key(key);
            const type = schema.get_value_type().dup_string();
            const valid = {b: typeof value === 'boolean', i: Number.isInteger(value) &&
                value >= -2147483648 && value <= 2147483647, d: Number.isFinite(value),
            s: typeof value === 'string' && !value.includes('\0'),
            as: Array.isArray(value) && value.length <= 16 && value.every(v =>
                typeof v === 'string' && v.length <= 80 && validShortcut(key, v) && canonicalShortcut(v))};
            check(valid[type] && (!key.endsWith('-color') || /^#[0-9a-f]{6}$/i.test(value)), 'Invalid ' + key);
            const variant = new GLib.Variant(type, value);
            check(schema.range_check(variant), 'Out of range ' + key);
            changes.set(key, variant);
        }
        const shortcuts = shortcutKeys.flatMap(k => prefs[k] ?? this.s.get_strv(k));
        check(new Set(shortcuts.map(v => canonicalShortcut(v) ?? v)).size === shortcuts.length, 'Duplicate shortcuts');
        return changes;
    }

    restore(data) {
        const changes = this.plan(data);
        const pending = new Gio.Settings({settings_schema: this.s.settings_schema});
        pending.delay();
        for (const [key, value] of changes)
            check(pending.set_value(key, value), 'Unable to stage ' + key);
        check(GLib.mkdir_with_parents(this.dir.get_path(), 0o700) === 0, 'Cannot create backup folder');
        const etag = this.layout.query_exists(null)
            ? this.layout.query_info('etag::value', 0, null).get_etag() : null;
        const before = this.snapshot('complete');
        write(this.recovery, before);
        if (data.layout)
            write(this.layout, data.layout, etag);
        try {
            pending.apply();
            Gio.Settings.sync();
            for (const [key, value] of changes)
                check(pending.get_value(key).equal(value), 'Could not save ' + key);
        } catch (error) {
            pending.revert();
            if (data.layout)
                write(this.layout, before.layout);
            for (const key of changes.keys())
                pending.set_value(key, new GLib.Variant(changes.get(key).get_type_string(), before.preferences[key]));
            pending.apply();
            throw error;
        }
    }

    resetLayout() {
        this.restore({format: 'KANT', version: 1, scope: 'layout', layout: empty()});
    }
}
