export function colour(settings, key) {
    const value = settings.get_string(key);
    return /^#[0-9a-f]{6}$/i.test(value) ? value : settings.get_default_value(key).unpack();
}

export function rgba(hex, opacity) {
    const rgb = hex.slice(1).match(/../g).map(x => parseInt(x, 16));
    return `rgba(${rgb.join(',')},${opacity})`;
}

export const shortcutKeys = ['toggle', 'open', 'close', 'search', 'rearrange'].map(k => k + '-shortcut');

export function validShortcut(key, value) {
    if (key === 'rearrange-shortcut')
        return /^F([1-9]|1[0-2])$/.test(value) && value !== 'F2';
    return /^(?:<(?:Shift|Ctrl|Control|Primary|Alt|Super)>)+\w+$/i.test(value) &&
        /<(Ctrl|Primary|Control|Alt|Super)>/i.test(value) &&
        !/>(Super|Control|Alt|Shift|Meta|Hyper)_[LR]$/i.test(value);
}
