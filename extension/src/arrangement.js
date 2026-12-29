// Boundaries follow the first ID of an explicit page, independent of display size.
export function pageStarts(items, breaks, capacity) {
    const starts = [];
    // Most grids have only automatic boundaries. No desktop ID calls are needed.
    if (!breaks.length) {
        for (let i = 0; i < items.length; i += capacity)
            starts.push(i);
        return starts;
    }
    const anchors = new Set(breaks);
    items.forEach((item, i) => {
        if (!i || i - starts.at(-1) >= capacity || anchors.has(item.get_id()))
            starts.push(i);
    });
    return starts;
}

export function repairPages(old, draft) {
    for (const list of [draft, ...draft.folders]) {
        const ids = list.order ?? list.apps;
        const previous = list === draft ? old : old.folders.find(f => f.id === list.id);
        const past = previous?.apps ?? previous?.order ?? [];
        const keep = new Set(ids);
        const anchors = new Set();
        for (const anchor of list.breaks ?? []) {
            const index = past.indexOf(anchor);
            const next = keep.has(anchor) ? anchor :
                index < 0 ? null : past.slice(index + 1).find(id => keep.has(id));
            if (next && next !== ids[0])
                anchors.add(next);
        }
        list.breaks = ids.filter(id => anchors.has(id));
    }
}

function listFor(data, id) {
    const list = id ? data.folders.find(f => f.id === id) : data;
    if (!list)
        throw new Error('Missing destination folder');
    return list;
}

// Work exclusively on a transaction draft. "before" is a stable ID, not a
// screen position. A null reference denotes the end of the sequence.
export function move(data, id, {folder, before, group, newPage, atStart, join}, makeId) {
    const source = data.folders.find(f => f.apps.includes(id)) ?? data;
    const from = source.apps ?? source.order;
    const index = from.indexOf(id);
    if (index < 0 || (id.startsWith('folder:') && (folder || group)) || group === id)
        throw new Error('Invalid source or nested folder');
    const dest = listFor(data, folder);
    const to = dest.apps ?? dest.order;
    if (join && source === dest && before === id) {
        source.breaks = source.breaks.map(b => b === id ? from[index + 1] : b).filter(Boolean);
        return id;
    }
    if (source === dest && !group && !newPage && (before === id ||
        (!atStart && (before ?? null) === (from[index + 1] ?? null))))
        return id;
    const next = from[index + 1];
    source.breaks = source.breaks.map(b => b === id ? next : b).filter(Boolean);
    from.splice(index, 1);
    if (source !== dest && !from.length && source !== data) {
        if (before === source.id)
            before = data.order[data.order.indexOf(source.id) + 1];
        data.order.splice(data.order.indexOf(source.id), 1);
        data.folders.splice(data.folders.indexOf(source), 1);
    }
    if (group) {
        const target = data.order.indexOf(group);
        if (target < 0 || folder || group.startsWith('folder:'))
            throw new Error('Invalid grouping target');
        const key = makeId();
        data.order[target] = key;
        data.breaks = data.breaks.map(b => b === group ? key : b);
        data.folders.push({id: key, apps: [group, id], name: 'Folder', breaks: []});
        return key;
    }
    const pos = before == null ? to.length : to.indexOf(before);
    if (pos < 0)
        throw new Error('Missing insertion target');
    if (atStart)
        dest.breaks = dest.breaks.map(b => b === before ? id : b);
    to.splice(pos, 0, id);
    if (newPage && pos)
        dest.breaks.push(id);
    return id;
}
