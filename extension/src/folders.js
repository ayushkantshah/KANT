import {move, repairPages} from './arrangement.js';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export function folderName(text) {
    if (typeof text !== 'string' || !text.trim())
        throw new Error('Enter a folder name');
    return Array.from(text.trim().replace(/[\r\n\t]/g, ' ')).slice(0, 128).join('');
}

export function validate(data) {
    if (data?.version === 1) {
        data.version = 2;
        data.breaks = [];
        for (const f of data.folders)
            f.breaks = [];
    }
    if (data?.version !== 2 || !Array.isArray(data.folders) || !Array.isArray(data.order))
        throw new Error('Unknown folder format');
    const folders = new Set();
    const seen = new Set();
    const desktop = id => typeof id === 'string' && id !== 'io.github.kant.Launcher.desktop' &&
        /^[^/\0]+\.desktop$/.test(id);
    for (const f of data.folders) {
        if (!f.id?.startsWith('folder:') || !GLib.uuid_string_is_valid(f.id.slice(7)) ||
            folders.has(f.id) || !Array.isArray(f.apps) || !f.apps.length)
            throw new Error('Invalid folder');
        folders.add(f.id);
        f.name = folderName(f.name);
        for (const id of f.apps) {
            if (!desktop(id) || seen.has(id))
                throw new Error('Invalid or repeated member');
            seen.add(id);
        }
    }
    for (const id of data.order) {
        if ((!desktop(id) && !folders.delete(id)) || seen.has(id))
            throw new Error('Invalid grid order');
        seen.add(id);
    }
    if (folders.size)
        throw new Error('Missing folder position');
    for (const list of [data, ...data.folders]) {
        const ids = list === data ? data.order : list.apps;
        if (!Array.isArray(list.breaks) || new Set(list.breaks).size !== list.breaks.length ||
            list.breaks.some(id => ids.indexOf(id) <= 0) || (list !== data && 'order' in list) ||
            (list === data && 'apps' in list))
            throw new Error('Invalid page boundary');
    }
    return data;
}

export function readLayout(file) {
    return validate(JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(file.load_contents(null)[1])));
}

// A folder item exposes only the grid-facing subset of Shell.App.
class FolderItem {
    constructor(folder, members) {
        this.folder = folder;
        this.members = members;
    }

    get_id() { return this.folder.id; }
    get_name() { return this.folder.name; }
}

export class Folders {
    constructor(settings = null) {
        this.settings = settings;
        this.file = Gio.File.new_for_path(GLib.build_filenamev(
            [GLib.get_user_config_dir(), 'kant', 'folders.json']));
        this.data = {version: 2, folders: [], order: [], breaks: []};
        this.views = new Map();
        this.etag = null;
        this.previous = Gio.File.new_for_path(this.file.get_path() + '~');
        try {
            const [, bytes, etag] = this.file.load_contents(null);
            this.etag = etag;
            const raw = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
            this.legacy = raw.version === 1;
            this.data = validate(raw);
        } catch (error) {
            const missing = error.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND);
            if (missing && !this.previous.query_exists(null))
                return;
            this.recovered = true;
            if (!missing)
                console.warn(`[KANT] Ignoring unreadable organisation: ${error.message}`);
            if (this.previous.query_exists(null)) {
                try {
                    this.data = readLayout(this.previous);
                } catch (backupError) {
                    console.warn('[KANT] Backup unreadable: ' + backupError.message);
                }
            }
        }
    }

    // Preferences can replace the layout while the launcher is hidden.
    changedOnDisk() {
        if (this.pending)
            return false;
        if (!this.etag)
            return this.file.query_exists(null);
        try {
            return this.file.query_info('etag::value', Gio.FileQueryInfoFlags.NONE, null)
                .get_etag() !== this.etag;
        } catch (error) {
            if (error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND))
                return true;
            throw error;
        }
    }

    move(id, destination, onFailure = null) {
        return this.change(d => move(d, id, destination, () => 'folder:' + GLib.uuid_string_random()), onFailure);
    }

    owner(id) {
        return this.data.folders.find(f => f.apps.includes(id));
    }

    // Resolve desktop IDs from Shell on registry changes. Missing members stay
    // dormant and reappear in their original position when their ID returns.
    project(apps, prepend = false) {
        const available = new Map(apps.map(app => [app.get_id(), app]));
        const next = new Map();
        for (const f of this.data.folders) {
            const members = f.apps.map(id => available.get(id)).filter(Boolean);
            for (const id of f.apps)
                available.delete(id);
            const old = this.views.get(f.id);
            const same = old && old.get_name() === f.name &&
                old.members.length === members.length && members.every((app, i) => old.members[i] === app);
            const item = same ? old : new FolderItem(f, members);
            if (same)
                item.folder = f;
            next.set(f.id, item);
            available.set(f.id, item);
        }
        this.views = next;
        const order = [...this.data.order];
        const known = new Set(order);
        for (const id of available.keys()) {
            if (!known.has(id))
                order.push(id);
        }
        if (prepend)
            order.unshift(...order.splice(this.data.order.length));
        this.order = order;
        return order.map(id => available.get(id)).filter(Boolean);
    }

    // Publish one draft per drop. Reject overlapping edits until Gio confirms
    // the atomic replacement, and retain the last valid state for rollback.
    change(edit, onFailure = null) {
        if (this.pending)
            throw new Error('The previous layout is still saving. Please retry.');
        const before = JSON.stringify({...this.data, order: this.order});
        const draft = JSON.parse(before);
        const result = edit(draft);
        // Only collapse a folder on an explicit move that takes it down to one.
        if (this.settings && !this.settings.get_boolean('keep-single-folder')) {
            for (const f of [...draft.folders]) {
                if (f.apps.length !== 1 || !this.data.folders.some(old => old.id === f.id && old.apps.length > 1))
                    continue;
                draft.order = draft.order.map(id => id === f.id ? f.apps[0] : id);
                draft.breaks = draft.breaks.map(id => id === f.id ? f.apps[0] : id);
                draft.folders.splice(draft.folders.indexOf(f), 1);
            }
        }
        repairPages(this.data, draft);
        validate(draft);
        const json = JSON.stringify(draft);
        if (json === before && !this.recovered)
            return result;
        const directory = this.file.get_parent().get_path();
        if (GLib.mkdir_with_parents(directory, 0o700) !== 0)
            throw new Error('Cannot create KANT configuration directory');
        if (!this.etag && this.file.query_exists(null))
            throw new Error('Layout changed or unreadable. Reload KANT.');
        if ((this.legacy || this.recovered) && this.etag) {
            const suffix = this.legacy ? '.phase5-' : '.damaged-';
            this.file.copy(Gio.File.new_for_path(this.file.get_path() + suffix + GLib.get_real_time()),
                Gio.FileCopyFlags.NONE, null, null);
        }
        const bytes = new TextEncoder().encode(json + '\n');
        if (onFailure) {
            const previous = this.data;
            const order = this.order;
            this.file.replace_contents_bytes_async(new GLib.Bytes(bytes), this.etag,
                !this.recovered, Gio.FileCreateFlags.PRIVATE, null, (file, result) => {
                    this.pending = false;
                    try {
                        [, this.etag] = file.replace_contents_finish(result);
                        this.legacy = this.recovered = false;
                    } catch (error) {
                        this.data = previous;
                        this.order = order;
                        this.views.clear();
                        onFailure(error);
                    }
                });
            this.pending = true;
        } else {
            [, this.etag] = this.file.replace_contents(bytes, this.etag,
                !this.recovered, Gio.FileCreateFlags.PRIVATE, null);
            this.legacy = this.recovered = false;
        }
        this.data = draft;
        this.order = draft.order;
        return result;
    }

    create(name, ids) {
        return this.change(d => {
            const apps = [...new Set(ids)];
            const position = d.order.indexOf(apps[0]);
            if (!apps.length || apps.some(id => !d.order.includes(id)))
                throw new Error('Choose available applications');
            const id = 'folder:' + GLib.uuid_string_random();
            d.folders.push({id, name: folderName(name), apps});
            d.order = d.order.filter(key => !apps.includes(key));
            d.order.splice(position, 0, id);
            d.breaks = d.breaks.map(b => b === apps[0] ? id : b);
            return id;
        });
    }

    rename(id, name) {
        this.change(d => {
            d.folders.find(f => f.id === id).name = folderName(name);
        });
    }

    add(target, ids) {
        this.change(d => {
            const folder = d.folders.find(f => f.id === target);
            if (!folder)
                throw new Error('Folder unavailable');
            for (const id of new Set(ids)) {
                if (folder.apps.includes(id))
                    continue;
                const previous = d.folders.find(f => f.apps.includes(id));
                if (previous)
                    previous.apps.splice(previous.apps.indexOf(id), 1);
                else if (!d.order.includes(id))
                    throw new Error('Application unavailable');
                d.order = d.order.filter(key => key !== id);
                folder.apps.push(id);
            }
            for (const f of d.folders.filter(f => !f.apps.length))
                d.order.splice(d.order.indexOf(f.id), 1);
            d.folders = d.folders.filter(f => f.apps.length);
        });
    }

    remove(id) {
        const owner = this.owner(id);
        if (!owner)
            return;
        if (owner.apps.length === 1)
            return this.dissolve(owner.id);
        this.change(d => {
            const f = d.folders.find(item => item.id === owner.id);
            f.apps.splice(f.apps.indexOf(id), 1);
            d.order.splice(d.order.indexOf(f.id) + 1, 0, id);
        });
    }

    dissolve(id) {
        this.change(d => {
            const folder = d.folders.find(f => f.id === id);
            d.order.splice(d.order.indexOf(id), 1, ...folder.apps);
            d.breaks = d.breaks.map(b => b === id ? folder.apps[0] : b);
            d.folders = d.folders.filter(f => f !== folder);
        });
    }
}
