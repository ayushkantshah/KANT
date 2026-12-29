// Runs as a separate probe in a disposable profile. Never included in the ZIP.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const id = 'kant@local';
const result = GLib.getenv('KANT_RESULT');
const evidence = GLib.getenv('KANT_ZIP_EVIDENCE');
const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
const log = message => console.log('[ZIP] ' + message);
const panel = () => Main.panel.statusArea[id]?.get_first_child();
const extension = () => Main.extensionManager.lookup(id)?.stateObj;
const prefs = () => global.get_window_actors().find(a => a.meta_window?.get_title() === 'KANT Preferences');
const presented = () => {
    const actor = prefs();
    return actor?.mapped && actor.opacity === 255 && actor.width > 200 && actor.meta_window.has_focus();
};

function check(ok, message) {
    if (!ok)
        throw Error(message);
}

async function until(predicate, message) {
    for (let i = 0; i < 100; i++) {
        if (predicate())
            return;
        await wait(100);
    }
    throw Error(message);
}

async function command(action) {
    const process = Gio.Subprocess.new(['gnome-extensions', action, id], Gio.SubprocessFlags.NONE);
    await new Promise((resolve, reject) => process.wait_check_async(null, (p, res) => {
        try {
            resolve(p.wait_check_finish(res));
        } catch (error) {
            reject(error);
        }
    }));
}

async function capture(name) {
    await wait(450);
    const stream = Gio.File.new_for_path(evidence + '/' + name + '.png')
        .create(Gio.FileCreateFlags.PRIVATE, null);
    try {
        await new Shell.Screenshot().screenshot(false, stream);
    } finally {
        stream.close(null);
    }
}

// Only called after verifying the disposable HOME and installed extension.
async function checkDiscovery(launcher) {
    const fixture = 'io.github.kant.ZipFixture.desktop';
    const path = GLib.get_user_data_dir() + '/applications/' + fixture;
    const listed = () => launcher.apps?.some(app => app.get_id() === fixture);
    check(!listed() && !GLib.file_test(path, GLib.FileTest.EXISTS), 'Fixture already present');
    GLib.file_set_contents(path, ['[Desktop Entry]', 'Type=Application', 'Name=KANT ZIP Fixture',
        'Exec=/usr/bin/true', 'Icon=application-x-executable', ''].join('\n'));
    try {
        await until(listed, 'New application missing from the open grid');
    } finally {
        Gio.File.new_for_path(path).delete(null);
    }
    await until(() => launcher.apps && !listed(), 'Removed application still listed');
    check(launcher.grab && !launcher.closing, 'Application change closed the launcher');
    log('Live application addition and removal passed');
}

async function run() {
    const root = GLib.get_home_dir();
    check(GLib.get_user_data_dir() === root + '/data_home' &&
        GLib.get_user_config_dir() === root + '/config_home' &&
        GLib.get_user_runtime_dir().startsWith(root + '/run-') &&
        result === root + '/result' && !GLib.getenv('KANT_DEV_SESSION'), 'Private profile required');
    await wait(5000);
    Main.overview.hide();
    await wait(900);
    check(!panel(), 'Panel appeared before enable');
    await command('enable');
    await until(() => panel()?.mapped, 'No panel after enable');
    const e = extension();
    const installed = root + '/data_home/gnome-shell/extensions/' + id;
    check(e.dir.get_path() === installed, 'Running wrong copy');
    check(e.settings.get_string('icon-style') === 'frosted' && e.settings.get_boolean('show-labels'), 'Fresh settings');
    const icon = panel().get_first_child();
    check(icon.gicon instanceof Gio.FileIcon &&
        icon.gicon.get_file().get_path() === installed + '/icons/kant-symbolic.svg' &&
        icon.mapped && icon.width > 0 && icon.height > 0, 'Missing package icon');
    log('Enabled installed extension, panel SVG ' + icon.width + ' × ' + icon.height);
    await capture('panel');

    const pointer = global.stage.context.get_backend().get_default_seat()
        .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    async function click(actor, button = 1) {
        const [x, y] = actor.get_transformed_position();
        const [w, h] = actor.get_transformed_size();
        pointer.notify_absolute_motion(GLib.get_monotonic_time(), Math.round(x + w / 2), Math.round(y + h / 2));
        await wait(130);
        const [px, py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(),
            Math.round(x + w / 2) - px, Math.round(y + h / 2) - py);
        await wait(170);
        const [tx, ty] = global.get_pointer();
        const target = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, tx, ty);
        check(target === actor || (target && actor.contains(target)),
            'Pointer at ' + [tx, ty] + ' picked ' + target + ' instead of ' + actor);
        if (actor === panel() && button === 1) {
            await until(() => extension().panel.tip?.mapped, 'Panel tooltip missing');
            await capture(extension().settings.get_string('icon-style') === 'frosted' ? 'tooltip' : 'tooltip-reenabled');
        }
        pointer.notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.PRESSED);
        await wait(80);
        pointer.notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.RELEASED);
        await wait(500);
    }
    await click(panel());
    await until(() => e.activation.getState() === 'OPEN', 'Panel click failed');
    await until(() => e.launcher.grid?.buttons.some(b =>
        b.get_child().get_first_child().frosted?.face.content), 'Default Frosted rendering failed');
    await capture('frosted');
    await checkDiscovery(e.launcher);
    e.settings.set_boolean('show-labels', false);
    const labelsVisible = visible => e.launcher.grid.buttons.length &&
        e.launcher.grid.buttons.every(b => b.get_child().get_last_child().visible === visible);
    await until(() => labelsVisible(false), 'Show Name did not hide labels');
    e.settings.reset('show-labels');
    await until(() => labelsVisible(true), 'Show Name did not restore labels');
    log('Show Name off and on passed');
    e.activation.close();
    await wait(650);
    await click(panel(), 3);
    const menu = e.panel.menu;
    check(menu.isOpen, 'Right-click menu failed');
    await capture('menu');
    await click(menu.firstMenuItem);
    await until(presented, 'Panel failed to open preferences');
    await wait(1700);
    await capture('preferences');
    log('Panel primary click, right-click and preferences passed');
    prefs().meta_window.delete(Math.floor(GLib.get_monotonic_time() / 1000) >>> 0);
    await until(() => !prefs(), 'Preferences did not close');
    e.settings.set_boolean('panel-button-enabled', false);
    await wait(300);
    check(!panel(), 'Panel toggle failed');
    await command('prefs');
    await until(presented, 'Preferences unavailable while panel hidden');
    await wait(750);
    prefs().meta_window.delete(Math.floor(GLib.get_monotonic_time() / 1000) >>> 0);
    await until(() => !prefs(), 'Second preferences close failed');
    e.settings.reset('panel-button-enabled');
    e.settings.set_string('icon-style', 'original');
    await wait(500);
    await command('disable');
    await until(() => !panel() && !e.launcher, 'Disable did not clean up');
    await command('enable');
    await until(() => panel()?.mapped, 'Panel lost on re-enable');
    const again = extension();
    check(again.settings.get_string('icon-style') === 'original', 'Settings lost on re-enable');
    await click(panel());
    await until(() => again.activation.getState() === 'OPEN', 'Original launcher failed');
    check(!again.launcher.motion.textures, 'Original still using Frosted');
    await capture('original');
    again.activation.close();
    await wait(600);
    await command('disable');
    await until(() => !panel(), 'Final disable failed');
    log('Hidden-panel preferences, settings persistence, re-enable and Original passed');
    await command('uninstall');
    await until(() => !GLib.file_test(installed, GLib.FileTest.EXISTS), 'Uninstall left extension directory');
    log('Uninstalled private copy');
}

export default class ZipProbe extends Extension {
    enable() {
        if (result && evidence && GLib.getenv('GSETTINGS_BACKEND') === 'keyfile')
            run().then(() => GLib.file_set_contents(result, 'PASS'))
                .catch(error => GLib.file_set_contents(result, 'FAIL ' + error + ' ' + error.stack));
    }

    disable() {}
}
