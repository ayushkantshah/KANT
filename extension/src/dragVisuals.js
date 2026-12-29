import St from 'gi://St';
import {iconFor} from './appGrid.js';

// Coordinates are local to the launcher. Use resting slot geometry throughout
// a drag so animated neighbours cannot move their own hit regions.
export function geometry(host, D) {
    const panel = host.panel;
    const grid = host.activeGrid;
    const {spec} = grid;
    const left = panel?.card.x ?? 0;
    const top = panel ? panel.card.y + panel.body.y : 0;
    const size = spec.icon * spec.scale;
    const slots = Array.from({length: spec.capacity}, (_, i) => {
        const [x, y] = spec.position(i);
        return {x: left + x + spec.tileW / 2, y: top + y + 6 * spec.scale + size / 2};
    });
    const edge = Math.min(D.maxEdge * spec.scale, Math.max(D.minEdge * spec.scale, grid.width * D.edge));
    return {grid, left, top, size, slots, edge};
}

export function showGrouping(host, c, item, i, D) {
    const {size, slots, grid} = c.geo;
    const preview = item.folder ? item : {folder: true, members: [item, c.item]};
    c.mark = iconFor(preview, grid.spec);
    c.mark.add_style_class_name('kant-target');
    c.mark.set_position(slots[i].x - size / 2, slots[i].y - size / 2);
    c.mark.set_pivot_point(0.5, 0.5);
    host.root.insert_child_below(c.mark, c.ghost);
    grid.buttons[i].opacity = D.sourceOpacity;
    if (!item.folder && host.motion.enabled) {
        // Fold the target into the first miniature while keeping the
        // dragged icon under the pointer until the actual drop.
        c.partner = iconFor(item, grid.spec);
        c.partner.set_size(size, size);
        c.partner.set_position(c.mark.x, c.mark.y);
        c.partner.set_pivot_point(0.5, 0.5);
        host.root.insert_child_below(c.partner, c.ghost);
        host.motion.run(c.partner, {scale_x: 0.24, scale_y: 0.24,
            translation_x: -size * 0.28, translation_y: -size * 0.28, opacity: 0}, D.shift);
    }
    const scale = grid.spec.textures && host.motion.decorative && D.pickup ? 1.12 : D.scale;
    host.motion.run(c.mark, {scale_x: scale, scale_y: scale}, D.pickup);
}

export function showInsertion(host, c, slot, source, at, D) {
    const {size, slots, grid} = c.geo;
    c.mark = new St.Widget({style_class: 'kant-insertion', width: size, height: size,
        x: slots[slot].x - size / 2, y: slots[slot].y - size / 2});
    host.root.insert_child_below(c.mark, c.ghost);
    grid.buttons.forEach((button, i) => {
        if (i === source)
            return;
        const j = i - Number(source >= 0 && i > source) + Number(i >= at);
        const to = slots[j];
        if (j === i && !button.translation_x && !button.translation_y &&
            !button.get_transition('translation-x') && !button.get_transition('translation-y') &&
            !button.get_transition('opacity') && button.opacity === 255)
            return;
        host.motion.run(button, {
            translation_x: to ? to.x - slots[i].x : 0,
            translation_y: to ? to.y - slots[i].y : 0,
            opacity: to ? 255 : 0,
        }, D.shift);
    });
}

export function prepareDrop(h, c, index, into, previous, D) {
    const g = h.activeGrid;
    // Reused buttons keep their last visual position across the commit.
    for (const b of g.buttons) {
        const old = previous.get(b);
        if (!old || (old[0] === b.x && old[1] === b.y))
            continue;
        b.translation_x = old[0] - b.x;
        b.translation_y = old[1] - b.y;
        h.motion.run(b, {translation_x: 0, translation_y: 0}, D.shift);
    }
    const {slots, size} = geometry(h, D);
    const pos = slots[index - g.first];
    const scale = size / c.size * (into ? 0.24 : 1);
    if (into) {
        const i = g.apps[index].members.indexOf(c.item);
        if (i >= 0 && i < 9) {
            pos.x += (i % 3 - 1) * size * 0.28;
            pos.y += (Math.floor(i / 3) - 1) * size * 0.28;
        }
    }
    h.root.set_child_above_sibling(c.ghost, null);
    const button = g.buttons[index - g.first];
    if (!into)
        button.opacity = D.sourceOpacity;
    else {
        const preview = button.get_child().get_first_child();
        button.feedbackIcon = preview;
        preview.set_pivot_point(0.5, 0.5);
        preview.set_scale(0.9, 0.9);
        h.motion.run(preview, {scale_x: 1, scale_y: 1}, D.drop);
    }
    return {button, pos, scale};
}
