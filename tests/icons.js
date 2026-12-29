// Only installed into an isolated copy of the Shell test extension.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const result = GLib.getenv('KANT_RESULT');
const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
const icon = b => b.get_child().get_first_child();
const shape = grid => JSON.stringify(grid.buttons.map(b => {
    const l = b.get_child().get_last_child();
    return [b.x,b.y,b.width,b.height,...l.get_transformed_position(),l.width,l.height,l.text];
}));
function check(ok, label) {
    if (!ok)
        throw Error(label);
}
async function capture(name) {
    await wait(260);
    const dir = Gio.File.new_for_path(result).get_parent().get_parent();
    const stream = dir.get_child(name + '.png').create(Gio.FileCreateFlags.PRIVATE, null);
    try {
        await new Shell.Screenshot().screenshot(false, stream);
    } finally {
        stream.close(null);
    }
}
async function ready(h) {
    await wait(420);
    const store = h.motion.textures;
    for (let i = 0; i < 100 && (store.jobs.size || store.active); i++)
        await wait(60);
    check(!store.jobs.size && !store.active, 'Texture jobs stuck');
    check(store.bytes <= 6 * 1024 * 1024 && store.cache.size <= 64, 'Cache budget');
    for (const b of h.activeGrid.buttons) {
        if (b.item.folder)
            check(!icon(b).frosted, 'Nested glass preview');
        else
            check(icon(b).frosted?.face.content, 'Unresolved ' + b.item.get_id());
    }
    console.log('Icons ready', store.views.size, store.cache.size, store.bytes);
}
async function run(uuid) {
    await wait(5200);
    Main.overview.hide();
    global.settings.set_strv('enabled-extensions', [uuid,'kant@local']);
    await wait(1600);
    const {launcher: h,settings: s} = Main.extensionManager.lookup('kant@local').stateObj;
    const style = value => s.set_string('icon-style',value);
    check(s.get_string('icon-style') === 'frosted' && s.get_boolean('show-labels'), 'Fresh defaults');
    style('original');
    h.open();
    await wait(850);
    const grid = h.grid;
    const original = shape(grid);
    check(!h.motion.textures && icon(grid.buttons[0]) instanceof St.Icon, 'Original choice');
    check(grid.buttons[1].has_style_class_name('kant-hover'), 'Original hover highlight');
    check(['kant-focus', 'kant-select'].every(c => grid.buttons[1].has_style_class_name(c)),
        'Original keyboard highlights');
    await capture('original');
    s.reset('icon-style');
    await ready(h);
    check(original === shape(grid), 'Label or tile displacement');
    await capture('frosted');
    const store = h.motion.textures;
    const pointer = global.stage.context.get_backend().get_default_seat()
        .create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
    const move = (x,y) => {
        const [px,py] = global.get_pointer();
        pointer.notify_relative_motion(GLib.get_monotonic_time(), x-px, y-py);
    };
    const button = grid.buttons[1];
    const face = icon(button);
    const label = b => b.get_child().get_last_child();
    const stationary = b => {
        const l = label(b);
        const [w, height] = l.get_transformed_size();
        return Math.abs(w - l.width) < 0.01 && Math.abs(height - l.height) < 0.01;
    };
    const zoomed = b => Math.abs(icon(b).scale_x - 1.05) < 0.001 &&
        Math.abs(icon(b).scale_y - 1.05) < 0.001 && stationary(b) && shape(grid) === original;
    const content = face.frosted.face.content;
    const shade = face.frosted.shade;
    const restingY = shade.translation_y;
    const restingOpacity = shade.opacity;
    const [x,y] = face.get_transformed_position();
    const size = face.width;
    const point = () => move(Math.round(x+size*0.8),Math.round(y+size*0.2));
    move(x+8,y+10);
    await wait(160);
    point();
    await wait(350);
    console.log('Hover',button.hover,face.scale_x,face.rotation_angle_x,face.rotation_angle_y);
    check(button.hover && zoomed(button) &&
        !face.rotation_angle_x && !face.rotation_angle_y, 'Upright Frosted hover');
    check(!button.has_style_class_name('kant-hover'), 'Frosted tile highlight');
    check(!shade.translation_x && shade.translation_y > restingY && shade.opacity > restingOpacity,
        'Frosted hover shadow');
    const hoverY = shade.translation_y;
    const hoverOpacity = shade.opacity;
    await capture('hover');
    const keyboard = global.stage.context.get_backend().get_default_seat()
        .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
    const key = async symbol => {
        for (const state of [Clutter.KeyState.PRESSED, Clutter.KeyState.RELEASED])
            keyboard.notify_keyval(GLib.get_monotonic_time(), symbol, state);
        await wait(460); // Allow the 350 ms zoom and input delivery to finish.
    };
    const focused = b => {
        const a = icon(b);
        const shadow = a.frosted.shade;
        check(b.has_key_focus() && !b.has_style_class_name('kant-focus') &&
            !b.has_style_class_name('kant-select'), 'Frosted focus rectangle');
        check(zoomed(b) && !a.rotation_angle_x && !a.rotation_angle_y &&
            shadow.translation_y === hoverY && shadow.opacity === hoverOpacity, 'Keyboard hover feedback');
    };
    move(1,75);
    await wait(240);
    h.search.focus();
    await key(Clutter.KEY_Tab);
    focused(grid.buttons[0]);
    await key(Clutter.KEY_Right);
    focused(button);
    check(icon(grid.buttons[0]).scale_x === 1, 'Previous focus scale');
    await capture('keyboard');
    point();
    await wait(230);
    await key(Clutter.KEY_Left);
    focused(grid.buttons[0]);
    check(face.scale_x === 1 && shade.opacity === restingOpacity && shade.translation_y === restingY,
        'Previous focus under stationary pointer');
    await key(Clutter.KEY_Tab);
    check(h.search.text.has_key_focus() && icon(grid.buttons[0]).scale_x === 1, 'Tab back to search');
    move(1,75);
    await wait(200);
    point();
    await wait(230);
    pointer.notify_button(GLib.get_monotonic_time(),1,Clutter.ButtonState.PRESSED);
    await wait(180);
    check(button.get_child().scale_x === 1 && Math.abs(face.scale_x-0.94)<0.001 && !face.rotation_angle_x && !face.rotation_angle_y, 'Press');
    await capture('pressed');
    move(x+face.width+80,y+40);
    await wait(200);
    check(h.drag.ctx?.ghost?.frosted?.face.content === content, 'Drag texture reuse');
    h.drag.cancel(true);
    pointer.notify_button(GLib.get_monotonic_time(),1,Clutter.ButtonState.RELEASED);
    await wait(350);
    check(!h.drag.ctx && button.get_child().scale_x === 1 && face.scale_x === 1 && !face.rotation_angle_x && !face.rotation_angle_y, 'Drag reset');
    for (let i=0; i<15; i++) {
        move(x + (i%3)*169 + 15,y+20);
        await wait(20);
    }
    point();
    await wait(180);
    h.item(button.item.get_id(),true);
    await wait(230);
    check(h.menu && !face.rotation_angle_y && face.scale_x === 1,'Menu reset');
    h.dismissMenu();
    move(1,75);
    grid.changePage(1);
    await ready(h);
    console.log('Second page IDs',grid.buttons.map(b=>b.item.get_id()).join(','));
    await capture('page-two');
    grid.changePage(-1);
    await ready(h);
    h.search.focus();
    h.search.entry.set_text('zzz');
    await ready(h);
    h.search.entry.set_text('zzz kant test 1');
    await ready(h);
    h.search.clear();
    await ready(h);
    const id = h.folders.create('Testing', h.apps.slice(0,6).map(a => a.get_id()));
    h.organised(id);
    await ready(h);
    const folder = grid.buttons.find(b => b.item.get_id() === id);
    check(folder && label(folder).visible, 'Folder name');
    folder.grab_key_focus();
    await wait(450);
    check(stationary(folder), 'Folder text scaled');
    s.set_boolean('show-labels', false);
    await ready(h);
    check(grid.buttons.some(b => b.item.folder) &&
        grid.buttons.every(b => !label(b).visible && b.accessible_name), 'Hide names');
    h.item(id);
    await ready(h);
    check(h.panel.grid.buttons.every(b => !label(b).visible), 'Names hidden in folder');
    h.closePanel();
    await wait(480);
    s.reset('show-labels');
    await ready(h);
    check(grid.buttons.every(b => label(b).visible), 'Restore names');
    h.item(id);
    await ready(h);
    check(h.panel?.id === id,'Open folder');
    h.closePanel();
    await wait(480);
    h.folders.dissolve(id);
    h.organised();
    await ready(h);
    s.set_boolean('reduced-motion',true);
    await wait(220);
    point();
    await wait(230);
    check(icon(grid.buttons[1]).scale_x === 1 && icon(grid.buttons[1]).frosted.state === 0, 'Reduced motion');
    s.reset('reduced-motion');
    move(1,75);
    const desktop = new Gio.Settings({schema_id:'org.gnome.desktop.interface'});
    const previous = desktop.get_string('icon-theme');
    const old = icon(grid.buttons[0]).frosted.face.content;
    desktop.set_string('icon-theme', previous === 'Adwaita' ? 'Yaru' : 'Adwaita');
    await wait(950);
    await ready(h);
    check(icon(grid.buttons[0]).frosted.face.content !== old,'Theme invalidation');
    desktop.set_string('icon-theme',previous);
    await wait(700);
    s.set_boolean('custom-grid',true);
    s.set_int('grid-rows',4);
    for (const size of [48,80,32,96,70]) {
        s.set_int('icon-size',size);
        await wait(155);
    }
    await ready(h);
    check(grid.spec.icon===70, '70-pixel calibration');
    const backdrop = new St.Widget({width:h.root.width,height:h.root.height});
    h.root.insert_child_below(backdrop,grid.content);
    for (const [name,background] of [['bright','#f5f6f8'],['dark','#11131b'],['neutral','#888888'],['blue','#072789']]) {
        backdrop.style = 'background-color: '+background+';';
        await capture(name);
    }
    console.log('Calibration', JSON.stringify(grid.buttons.map(b=>[b.item.get_id(),
        ...icon(b).get_transformed_position(),icon(b).width])));
    backdrop.destroy();
    for (let i=0;i<3;i++) {
        style('original');
        await wait(300);
        check(!h.motion.textures && icon(grid.buttons[0]) instanceof St.Icon,'Original switch');
        style('frosted');
        await ready(h);
    }
    const last = h.motion.textures;
    const file = Gio.File.new_for_path(GLib.path_get_dirname(result) + '/fixture.svg');
    const testIcon = icon(grid.buttons[1]).frosted;
    const systemIcon = testIcon.icon;
    const write = color => GLib.file_set_contents(file.get_path(),
        '<svg xmlns="http://www.w3.org/2000/svg" width="124" height="62"><rect width="124" height="62" fill="'+color+'"/></svg>');
    write('#dd3333');
    testIcon.bind(new Gio.FileIcon({file}));
    await ready(h);
    const red = testIcon.face.content;
    write('#3388dd');
    await wait(900);
    await ready(h);
    check(testIcon.face.content !== red, 'File replacement');
    testIcon.bind(systemIcon);
    await ready(h);
    h.close();
    await wait(9800);
    check(!last.expiry && !last.jobs.size && !last.cache.size && !last.materials.size &&
        !last.views.size && !last.active && !last.bytes, 'Cold cache expiry');
    h.open();
    await ready(h);
    for (let i=0;i<15;i++) {
        const t=icon(grid.buttons[0]);
        h.motion.confirm(grid.buttons[0]);
        await wait(60);
        h.close();
        await wait(320);
        check(!last.views.size && !last.jobs.size && !last.idle && last.bytes <= 2*1024*1024 &&
            !h.grab && t.scale_x===1 && !t.rotation_angle_y, 'Close cleanup '+i);
        h.open();
        await wait(360);
    }
    point();
    await wait(60);
    global.settings.set_strv('enabled-extensions',[uuid]);
    await wait(600);
    check(!last.expiry && !last.cache.size && !last.active && !last.materials.size && !last.views.size &&
        !h.root && !Main.modalCount,'Disable cleanup');
    GLib.file_set_contents(result,'PASS');
}

export default class Icons extends Extension {
    enable() {
        if (result && GLib.getenv('KANT_HEADLESS') === '1' &&
            GLib.getenv('GSETTINGS_BACKEND') === 'keyfile')
            run(this.uuid).catch(e => GLib.file_set_contents(result,'FAIL '+e+' '+e.stack));
    }
    disable() {}
}
