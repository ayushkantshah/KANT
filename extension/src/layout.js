// Stage coordinates are scaled only after fitting the logical cells.
export function layout(width, height, scale, textHeight, folder = false, header = 0, settings = null) {
    const int = (k, fallback) => settings?.get_int(k) ?? fallback;
    const w = Math.floor(width / scale);
    const h = Math.floor(height / scale);
    const custom = !folder && settings?.get_boolean('custom-grid');
    const labels = settings?.get_boolean('show-labels') ?? true;
    const label = labels ? Math.ceil(textHeight / scale) + 2 : 0;
    const gap = labels ? int('label-gap', 8) : 0;
    const dotSize = int('dot-size', 7);
    const dot = Math.max(18, dotSize + int('dot-spacing', 21));
    const footer = Math.max(56, dot + 8);
    const above = settings?.get_string('indicator-position') === 'top';
    const inset = custom ? Math.min(w * 0.25, int('margin-side')) : w * 0.065;
    const area = Math.max(1, w - inset * 2);
    const free = Math.max(1, h - header - footer);
    const top = custom ? Math.min(free * 0.2, int('margin-top')) : free * 0.03;
    const bottom = custom ? Math.min(free * 0.2, int('margin-bottom')) : free * 0.03;
    const usable = Math.floor(free - top - bottom);
    const columns = folder ? int('folder-columns', 4) : custom ? int('grid-columns') : 7;
    const lines = folder ? int('folder-rows', 3) : custom ? int('grid-rows') : 5;
    const cols = Math.max(1, Math.min(columns, Math.floor(area / (custom ? 72 : 138))));
    const rows = Math.max(1, Math.min(lines, Math.floor(usable /
        (custom ? label + gap + 56 : Math.max(114, label + gap + 72)))));
    const preferred = folder ? int('folder-icon-size', 88) : custom ? int('icon-size') : 96;
    const cw = Math.floor(Math.min(custom ? preferred + 24 + int('column-gap') : 224, area / cols));
    const ch = Math.floor(Math.min(custom ? preferred + label + gap + 24 + int('row-gap') : 174, usable / rows));
    const icon = Math.max(1, Math.min(preferred, cw - 24, ch - label - gap - 24));
    const tileW = Math.max(1, cw - 12);
    const tileH = label + icon + gap + 12;
    return {
        cols, rows, capacity: cols * rows, icon, scale, gap, dotSize,
        mini: settings?.get_string('folder-preview') === 'two' ? 2 : 3,
        tileW: tileW * scale, tileH: tileH * scale,
        dot: dot * scale, maxDots: Math.max(1, Math.floor(area / dot)),
        footerY: Math.round((above ? header + (footer - dot) / 2 : h - (footer + dot) / 2) * scale),
        position(i) {
            return [
                Math.round((w / 2 + (i % cols + 0.5 - cols / 2) * cw - tileW / 2) * scale),
                Math.round((header + (above ? footer : 0) + top + usable / 2 +
                    (Math.floor(i / cols) + 0.5 - rows / 2) * ch - tileH / 2) * scale),
            ];
        },
    };
}
