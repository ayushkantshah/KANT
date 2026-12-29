import GLib from 'gi://GLib';

// Keep combining marks in scripts where removing them changes the word.
export function normalize(text) {
    if (!text)
        return '';
    return GLib.utf8_casefold(text, -1).normalize('NFD')
        .replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
        .replace(/[^\p{L}\p{N}\p{M}+#.]+/gu, ' ').trim();
}

function metadata(app) {
    const info = app.get_app_info?.();
    const names = [...new Set([app.get_name(), info?.get_display_name?.(), info?.get_name?.()]
        .filter(Boolean))];
    return {
        id: app.get_id(), names,
        generic: info?.get_generic_name?.(),
        keywords: info?.get_keywords?.()?.join(' '),
        executable: GLib.path_get_basename((info?.get_executable?.() || '/').split(/\s/)[0]),
        description: info?.get_description?.(),
        categories: info?.get_categories?.(),
    };
}

function record(raw) {
    const names = [...new Set(raw.names.map(normalize).filter(Boolean))];
    const words = [...new Set(names.flatMap(name => name.split(' ')))];
    const initials = names.filter(n => n.includes(' ')).map(n =>
        n.split(' ').map(w => String.fromCodePoint(w.codePointAt(0))).join(''));
    return {
        id: raw.id, title: raw.names[0] ?? raw.id, names, words, initials,
        generic: normalize(raw.generic), keywords: normalize(raw.keywords),
        executable: normalize(raw.executable), desktop: normalize(raw.id.replace(/\.desktop$/, '')),
        description: normalize(raw.description), categories: normalize(raw.categories),
    };
}

// Banded Levenshtein, with bounded word lengths and reusable scratch rows.
const rowA = new Uint8Array(66);
const rowB = new Uint8Array(66);
function distance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit || a[0] !== b[0])
        return limit + 1;
    let prev = rowA;
    let next = rowB;
    for (let j = 0; j <= b.length; j++)
        prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
        const start = Math.max(1, i - limit);
        const end = Math.min(b.length, i + limit);
        next[start - 1] = start === 1 ? i : limit + 1;
        let best = limit + 1;
        for (let j = start; j <= end; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            next[j] = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + cost);
            best = Math.min(best, next[j]);
        }
        if (best > limit)
            return limit + 1;
        next[end + 1] = limit + 1;
        const tmp = prev;
        prev = next;
        next = tmp;
    }
    return prev[b.length];
}

function score(r, q, options) {
    if (r.names.includes(q)) return 1000;
    if (r.names.some(n => n.startsWith(q))) return 900;
    if (r.words.includes(q)) return r.names[0].split(' ').includes(q) ? 850 : 840;
    if (r.words.some(w => w.startsWith(q))) return 800;
    if (options.abbreviation && r.initials.includes(q)) return 750;
    if (r.names.some(n => n.includes(q))) return 700;
    if (r.folder) return 0;
    if (r.generic.includes(q)) return 650;
    if (options.keyword && r.keywords.includes(q)) return 600;
    if (r.executable.includes(q)) return 550;
    if (r.desktop.includes(q)) return 500;
    if (options.description && r.description.includes(q)) return 350;
    if (r.categories.includes(q)) return 340;
    return 0;
}

function fuzzy(r, q) {
    if (q.length < 3 || q.length > 60 || /[.+#]/.test(q))
        return 0;
    const limit = q.length <= 5 ? 1 : q.length <= 14 ? 2 : 3;
    let best = limit + 1;
    for (const word of r.words) {
        if (word.length >= 3)
            best = Math.min(best, distance(q, word, limit));
    }
    return best <= limit ? 320 - best * 60 : 0;
}

const collator = new Intl.Collator(undefined, {sensitivity: 'base', numeric: true});
const compare = (a, b) => collator.compare(a.title, b.title) || a.id.localeCompare(b.id);
export const defaults = {keyword: true, description: true, abbreviation: true, fuzzy: true, folder: true};

export class SearchIndex {
    constructor() {
        this.apps = [];
        this.folders = [];
    }

    update(apps) {
        const old = new Map(this.apps.map(r => [r.id, r]));
        const unique = new Map();
        for (const app of apps) {
            const raw = metadata(app);
            if (unique.has(raw.id))
                continue;
            const cached = old.get(raw.id);
            // Desktop strings cannot contain NUL. Fixed trailing fields keep
            // name boundaries unambiguous. The map already holds the ID.
            const signature = [...raw.names, raw.generic, raw.keywords, raw.executable,
                raw.description, raw.categories].join('\0');
            unique.set(raw.id, cached?.signature === signature ? cached : {...record(raw), signature});
        }
        // Only the final hit list needs ordering, including ties across folders and apps.
        this.apps = [...unique.values()];
    }

    updateFolders(folders) {
        this.folders = folders.map(f => ({...record({id: f.id, names: [f.name]}), folder: true}));
    }

    find(text, options = defaults) {
        if (text.length > 256)
            return [];
        const query = normalize(text);
        const tokens = query.split(' ');
        if (!/[\p{L}\p{N}]/u.test(query) || tokens.length > 12)
            return [];
        const hits = [];
        const lists = options.folder ? [this.apps, this.folders] : [this.apps];
        for (const list of lists) {
            for (const r of list) {
                let rank = score(r, query, options);
                if (tokens.length > 1 && rank < 700) {
                    let sum = 0;
                    let weakest = 1000;
                    for (const token of tokens) {
                        const value = score(r, token, options) || (options.fuzzy ? fuzzy(r, token) : 0);
                        weakest = Math.min(weakest, value);
                        if (!weakest)
                            break;
                        sum += value;
                    }
                    if (weakest)
                        rank = Math.max(rank, Math.min(weakest < 340 ? 300 : 699, sum / tokens.length));
                } else if (!rank && options.fuzzy) {
                    rank = fuzzy(r, query);
                }
                if (rank)
                    hits.push({r, rank});
            }
        }
        hits.sort((a, b) => b.rank - a.rank || compare(a.r, b.r));
        return hits.map(hit => hit.r.id);
    }
}
