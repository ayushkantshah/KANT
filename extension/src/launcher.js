import {Search} from './search.js';
import {Drag} from './drag.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as LoginManager from 'resource:///org/gnome/shell/misc/loginManager.js';
import {AppGrid} from './appGrid.js';
import {AppRegistry} from './appRegistry.js';
import {Motion, interaction} from './motion.js';
import {Glass} from './background.js';
import {Folders} from './folders.js';
import {FolderPanel} from './folderPanel.js';
import {context} from './folderMenu.js';

export class Launcher {
    constructor(settings) {
        this.settings = settings;
        this.folders = new Folders(settings);
        this.drag = new Drag(this);
        this.glass = new Glass(settings);
        this.motion = new Motion(settings);
        this.motion.host = this;
        this.state = 'CLOSED';
        this.lockdown = new Gio.Settings({schema_id: 'org.gnome.desktop.lockdown'});
        this.login = LoginManager.getLoginManager();
        this.signals = [];
        const weak = new WeakRef(this);
        this.login.getCurrentSessionProxy().then(session => {
            const owner = weak.deref();
            if (!owner || owner.destroyed)
                return;
            owner.session = session;
            if (owner.grab)
                owner.watchSession();
        }).catch(error => console.warn(`[KANT] Session unavailable: ${error}`));
        this.registry = new AppRegistry(() => {
            this.drag.cancel(true);
            this.registryApps = this.apps = null;
            // Shell can reuse the same app object after an icon or name change.
            this.folders.views.clear();
            this.dismissMenu(false);
            if (this.grab && !this.closing)
                this.relayout();
            else if (!this.grab)
                this.discard();
        });
        this.theme = St.ThemeContext.get_for_stage(global.stage);
    }

    configure(key) {
        if (key === 'icon-style' && !this.grab && this.motion.textures) {
            this.discard();
            this.motion.textures.destroy();
            this.motion.textures = null;
        }
        if (key.startsWith('drag-') || key === 'layout-locked') {
            this.drag.cancel(true);
            if (key === 'layout-locked')
                this.dismissMenu(false);
            return;
        }
        if (/^(panel-|keyboard-|hot-corner-|touchpad-|gesture-|monitor-|fullscreen-|single-super-)|-shortcut$/.test(key))
            return;
        if (['remember-page', 'close-on-launch', 'close-on-empty', 'wheel-navigation',
            'keep-single-folder'].includes(key))
            return;
        if (/^(blur-radius|brightness|tint-)/.test(key))
            this.refreshBlur = true;
        else if (!/^(blur-|snapshot-|adaptive-|performance-|animation-|reduced-motion)|-(duration|scale)$/.test(key))
            this.refreshGrid = true;
        // Closed launchers read the dirty flags on their next open.
        if (!this.grab || this.closing)
            return;
        this.cancelRefresh();
        this.changeTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            this.changeTimer = 0;
            if (this.state === 'OPEN')
                this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    cancelRefresh() {
        if (this.changeTimer)
            GLib.Source.remove(this.changeTimer);
        this.changeTimer = 0;
    }

    refresh() {
        this.cancelRefresh();
        this.motion.refresh(this.glass.config.penalty > 0 && this.glass.config.read().adaptive);
        if (!this.motion.decorative)
            this.activeGrid?.resetFrosted();
        if (this.refreshBlur)
            this.glass.refresh(this.theme.scale_factor);
        this.refreshBlur = false;
        if (!this.refreshGrid || this.panel?.entry.visible)
            return;
        this.refreshGrid = false;
        this.drag.cancel(true);
        this.cancelGesture();
        this.dismissMenu(false);
        const folder = this.panel?.id;
        this.dropPanel(false);
        if (!this.settings.get_boolean('search-enabled'))
            this.search.clear(null, true);
        this.search.configure();
        this.grid.layoutKey = null;
        this.organised(folder, false);
        if (this.motion.textures && this.settings.get_string('icon-style') !== 'frosted') {
            this.motion.textures.destroy();
            this.motion.textures = null;
        }
        if (folder && !this.search.active)
            this.item(folder);
    }

    build() {
        this.root = new St.Widget({
            name: 'kant-launcher', reactive: true, can_focus: true,
            clip_to_allocation: true, visible: false,
        });
        this.grid = new AppGrid(this.root, (id, menu) => this.item(id, menu), this.motion);
        this.search = new Search(this);
        this.grid.onSelect = show => this.search.highlight(show);
        this.root.connect('captured-event', (_, event) => this.event(event));
        Main.uiGroup.add_child(this.root);
    }

    get blocked() {
        return this.destroyed || Main.sessionMode.isLocked || Main.sessionMode.isGreeter ||
            Main.screenShield?.active || Main.screenShield?.locked ||
            this.login.preparingForSleep || this.session?.Active === false;
    }

    watch(object, signal, callback) {
        if (object)
            this.signals.push([object, object.connect(signal, callback)]);
    }

    watchSession() {
        const check = () => {
            if (this.blocked)
                this.release();
        };
        this.watch(this.session, 'g-properties-changed', check);
        this.watch(this.session, 'g-signal', (_session, _sender, name) => {
            if (name === 'Lock')
                this.release();
        });
        check();
    }

    get closing() {
        return this.state === 'CLOSING';
    }

    enter(fresh) {
        this.state = 'OPENING';
        this.motion.launcher(this.grid.content, this.glass.layers, true, fresh, () => {
            this.state = 'OPEN';
            this.glass.finishOpening();
            if (this.refreshGrid || this.refreshBlur)
                this.refresh();
        });
    }

    open(monitor = null) {
        if (this.blocked)
            return;
        if (this.grab) {
            if (this.closing && !this.activating) {
                this.search.style(this.search.text.has_key_focus());
                if (this.search.active)
                    this.search.fade(this.grid.records.get(this.grid.page).actor, 255, 120);
                this.enter(false);
            }
            return;
        }
        try {
            if (!this.root)
                this.build();
            if (this.folders.changedOnDisk()) {
                this.folders = new Folders(this.settings);
                this.apps = null;
            }
            if (this.refreshGrid) {
                this.grid.layoutKey = null;
                this.apps = null;
            }
            this.refreshGrid = this.refreshBlur = false;
            this.monitor = monitor ?? Main.layoutManager.currentMonitor ?? Main.layoutManager.primaryMonitor;
            Main.uiGroup.set_child_above_sibling(this.root, null);
            if (!this.monitor)
                return;
            const canCapture = this.session?.Active && Main.sessionMode.allowScreencast &&
                !this.lockdown.get_boolean('disable-save-to-disk');
            this.glass.prepare(this.root, this.monitor, this.theme.scale_factor, canCapture);
            const config = this.glass.config;
            this.motion.refresh(config.penalty > 0 && config.read().adaptive);
            this.search.configure();
            this.root.show();
            this.grab = Main.pushModal(this.root);
            this.watch(this.grab, 'notify::revoked', () => {
                if (this.grab?.is_revoked())
                    this.drag.cancel(true);
            });
            // Drop snapshots synchronously before any session or geometry transition.
            const dismiss = () => this.release();
            this.watch(Main.layoutManager, 'monitors-changed', dismiss);
            this.watch(global.workspace_manager, 'active-workspace-changed', dismiss);
            this.watch(Main.sessionMode, 'updated', dismiss);
            this.watch(Main.screenShield, 'active-changed', dismiss);
            this.watch(Main.screenShield, 'locked-changed', dismiss);
            this.watch(this.login, 'prepare-for-sleep', dismiss);
            this.watch(this.lockdown, 'changed::disable-save-to-disk', dismiss);
            this.watch(this.theme, 'notify::scale-factor', dismiss);
            this.watch(this.theme, 'changed', () => {
                this.drag.cancel(true);
                this.relayout();
            });
            this.watchSession();
            this.relayout();
            if (!this.grab)
                return;
            const page = this.settings.get_boolean('remember-page') ? this.lastPage ?? 0 : 0;
            this.grid.select(this.grid.starts[Math.min(page, this.grid.pages - 1)] ?? 0, false, true);
            this.enter(true);
        } catch (error) {
            console.error('[KANT] Cannot open launcher', error);
            this.release();
            this.discard();
        }
    }

    relayout() {
        if (!this.grab || this.closing)
            return;
        if (!this.monitor) {
            this.close();
            return;
        }
        const {x, y, width, height} = this.monitor;
        this.root.set_position(x, y);
        this.root.set_size(width, height);
        if (!this.apps) {
            this.registryApps ??= this.registry.list();
            this.organised(null, false);
        } else if (this.search.active) {
            this.search.render(false, false);
        } else {
            this.grid.update(this.apps, width, height, this.theme.scale_factor);
        }
    }

    get activeGrid() {
        return this.panel?.grid ?? this.grid;
    }

    organised(prefer, reuse = true) {
        this.dismissMenu(false);
        this.cancelGesture();
        this.apps = this.folders.project(this.registryApps, this.settings.get_string('new-apps') === 'start');
        this.search.refresh(reuse);
        if (this.search.active)
            return;
        const folder = this.panel && this.folders.views.get(this.panel.id);
        if (this.panel && !folder)
            this.dropPanel(false);
        const target = this.apps.findIndex(app => app.get_id() === (folder?.get_id() ?? prefer));
        if (target >= 0)
            this.grid.selected = target;
        this.grid.update(this.apps, this.monitor.width, this.monitor.height,
            this.theme.scale_factor, reuse, this.folders.data.breaks);
        if (folder)
            this.panel.update(folder, reuse);
        else if (reuse)
            this.grid.select(this.grid.selected);
    }

    item(id, menu = false, rename = false) {
        if (this.closing || !this.grab || this.menu)
            return;
        const grid = this.activeGrid;
        const index = grid.apps.findIndex(app => app.get_id() === id);
        if (index < 0)
            return;
        const item = grid.apps[index];
        if (this.search.active) {
            if (!menu) {
                if (item.folder)
                    this.search.clear(id);
                else
                    this.launch(id);
            }
            return;
        }
        if (!menu && !item.folder) {
            this.launch(id);
            return;
        }
        this.cancelGesture();
        grid.select(index);
        const button = grid.buttons[index - grid.first];
        grid.resetFrosted();
        if (menu) {
            if (!this.settings.get_boolean('layout-locked'))
                context(this, item, button);
        } else {
            this.panel = new FolderPanel(this, item, button.get_child().get_first_child());
            if (rename)
                this.panel.edit();
        }
    }

    dismissMenu(focus = true) {
        if (!this.menu)
            return;
        this.menu.destroy();
        this.menu = null;
        if (focus)
            this.activeGrid.select(this.activeGrid.selected);
    }

    closePanel() {
        if (!this.panel || this.panel.closing)
            return;
        this.cancelGesture();
        this.panel.animate(false);
    }

    dropPanel(focus) {
        if (!this.panel)
            return;
        const old = this.panel;
        this.panel = null;
        old.destroy();
        if (focus && this.grab && !this.closing)
            this.grid.select(this.grid.selected);
    }

    key(event) {
        if (this.menu)
            return this.menu.key(event);
        const key = event.get_key_symbol();
        const panel = this.panel;
        if (panel?.entry.visible) {
            if (key === Clutter.KEY_Escape)
                panel.finishEdit(false);
            else if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter)
                panel.finishEdit(true);
            else if (key !== Clutter.KEY_Tab)
                return Clutter.EVENT_PROPAGATE;
            return Clutter.EVENT_STOP;
        }
        const grid = this.activeGrid;
        const item = grid.apps[grid.selected];
        this.cancelGesture();
        if (panel?.closing) {
            if (key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter)
                panel.animate(true);
            else if (key === Clutter.KEY_Escape)
                this.close();
        } else if (key === Clutter.KEY_Escape) {
            if (panel)
                this.closePanel();
            else
                this.close();
        } else if (key === Clutter.KEY_F2) {
            if (panel)
                panel.edit();
            else if (item?.folder)
                this.item(item.get_id(), false, true);
        } else if (key === Clutter.KEY_Menu ||
            (key === Clutter.KEY_F10 && event.get_state() & Clutter.ModifierType.SHIFT_MASK)) {
            if (item)
                this.item(item.get_id(), true);
        } else {
            grid.key(key);
        }
        return Clutter.EVENT_STOP;
    }

    event(event) {
        const type = event.type();
        if (type === Clutter.EventType.KEY_PRESS && this.bindings?.handle(event))
            return Clutter.EVENT_STOP;
        if (this.pinch?.handle(event))
            return Clutter.EVENT_STOP;
        if (!this.search.active && !this.closing && !this.menu && !this.panel?.entry.visible &&
            (!this.panel?.closing || this.drag.ctx) && this.drag.event(event))
            return Clutter.EVENT_STOP;
        if (type === Clutter.EventType.KEY_PRESS || type === Clutter.EventType.BUTTON_PRESS ||
            type === Clutter.EventType.TOUCH_BEGIN || type === Clutter.EventType.SCROLL)
            this.drag.endFlight();
        if (type === Clutter.EventType.KEY_PRESS && this.search.enabled && !this.closing &&
            !this.drag.ctx && !this.menu && !this.panel?.entry.visible && !this.panel?.closing) {
            const handled = this.search.key(event);
            if (handled !== null)
                return handled;
        }
        if (type === Clutter.EventType.KEY_PRESS)
            return this.closing ? Clutter.EVENT_STOP : this.key(event);
        if (type === Clutter.EventType.SCROLL) {
            if (this.menu)
                return Clutter.EVENT_PROPAGATE;
            if (!this.closing && !this.panel?.closing && !this.panel?.entry.visible)
                this.scroll(event);
            return Clutter.EVENT_STOP;
        }
        if (type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) {
            if (this.closing || this.panel?.closing)
                return Clutter.EVENT_STOP;
            const hit = global.stage.get_event_actor(event);
            if (this.menu) {
                if (hit !== this.menu.layer)
                    return Clutter.EVENT_PROPAGATE;
                this.dismissMenu();
            } else if (this.panel) {
                if (this.panel.entry.visible && !this.panel.entry.contains(hit))
                    this.panel.finishEdit(false);
                else if (hit === this.panel.layer)
                    this.closePanel();
                else
                    return Clutter.EVENT_PROPAGATE;
            } else if (hit === this.root && this.settings.get_boolean('close-on-empty')) {
                this.close();
            } else {
                return Clutter.EVENT_PROPAGATE;
            }
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    cancelGesture() {
        if (this.timer)
            GLib.Source.remove(this.timer);
        this.timer = 0;
        this.gesture = null;
        if (this.activeGrid?.dragging)
            this.activeGrid.select(this.activeGrid.selected, false);
    }

    settleGesture() {
        const g = this.gesture;
        if (this.timer)
            GLib.Source.remove(this.timer);
        this.timer = 0;
        this.gesture = null;
        if (!g || !this.activeGrid.dragging)
            return;
        const flick = Math.abs(g.offset) >= interaction.minFlick &&
            Math.sign(g.velocity) === Math.sign(g.offset) &&
            Math.abs(g.velocity) > interaction.flick;
        if (Math.abs(g.offset) >= interaction.threshold || flick)
            this.activeGrid.changePage(Math.sign(g.offset));
        else
            this.activeGrid.select(this.activeGrid.selected, false);
    }

    scroll(event) {
        if (event.is_pointer_emulated() || this.activeGrid.pages < 2)
            return;
        const direction = event.get_scroll_direction();
        const D = Clutter.ScrollDirection;
        if (!this.settings.get_boolean(direction === D.SMOOTH ? 'touchpad-navigation' : 'wheel-navigation'))
            return;
        if (direction !== D.SMOOTH) {
            this.cancelGesture();
            this.activeGrid.changePage(direction === D.UP || direction === D.LEFT ? -1 : 1);
            return;
        }
        const [dx, dy] = event.get_scroll_delta();
        const delta = (Math.abs(dx) > Math.abs(dy) ? dx : dy) / interaction.scrollUnits;
        if (delta) {
            const now = GLib.get_monotonic_time() / 1000;
            const g = this.gesture ??= {progress: 0, last: 0, velocity: 0};
            if (g.last)
                g.velocity = delta / Math.max(1, now - g.last);
            g.last = now;
            g.progress = Math.max(-1, Math.min(1, g.progress + delta));
            g.offset = this.activeGrid.drag(g.progress);
            if (this.timer)
                GLib.Source.remove(this.timer);
            // Some devices omit finish flags. One idle timeout settles that gesture.
            this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, interaction.settleDelay, () => {
                this.timer = 0;
                this.settleGesture();
                return GLib.SOURCE_REMOVE;
            });
        }
        if (event.get_scroll_finish_flags() || !delta)
            this.settleGesture();
    }

    launch(id, action = null) {
        if (!this.grab || this.closing || this.activating)
            return;
        try {
            this.activating = true;
            this.registry.activate(id, action);
        } catch (error) {
            this.activating = false;
            console.error(`[KANT] Could not activate ${id}`, error);
            this.registryApps = this.apps = null;
            this.relayout();
            return;
        }
        if (!this.grab)
            return;
        if (!this.settings.get_boolean('close-on-launch')) {
            const grid = this.activeGrid;
            const tile = grid.buttons[grid.apps.findIndex(app => app.get_id() === id) - grid.first];
            if (tile?.get_child().get_first_child().frosted)
                this.motion.confirm(tile);
            this.activating = false;
            return;
        }
        const index = this.activeGrid.apps.findIndex(app => app.get_id() === id);
        this.motion.confirm(this.activeGrid.buttons[index - this.activeGrid.first]);
        this.close();
    }

    close() {
        if (!this.grab || this.closing)
            return;
        this.drag.cancel(true);
        this.pinch?.reset();
        this.state = 'CLOSING';
        this.cancelGesture();
        this.dismissMenu(false);
        if (this.search.active)
            this.search.fade(this.grid.records.get(this.grid.page).actor, 0, 100);
        if (this.search.entry.visible)
            this.search.fade(this.search.entry, 0, 100);
        this.panel?.animate(false, true);
        this.glass.finishOpening(false);
        this.motion.launcher(this.grid.content, this.glass.layers, false, false, () => this.release());
    }

    release() {
        this.cancelRefresh();
        this.pinch?.reset();
        this.drag.cancel(true);
        this.state = 'CLOSED';
        this.activating = false;
        this.cancelGesture();
        this.dismissMenu(false);
        this.dropPanel(false);
        this.search?.clear(null, true);
        if (this.grab)
            this.lastPage = this.grid.page;
        this.motion.cancel(this.grid?.content, this.glass.layers);
        for (const [object, signal] of this.signals)
            object.disconnect(signal);
        this.signals.length = 0;
        this.root?.hide();
        this.glass.clear();
        if (this.grab)
            Main.popModal(this.grab);
        this.grab = null;
        this.grid?.reset();
        if (!this.apps)
            this.discard();
    }

    discard() {
        this.root?.destroy();
        this.root = this.grid = this.search = null;
    }

    destroy() {
        this.destroyed = true;
        this.registry.destroy();
        this.release();
        this.discard();
        this.motion.textures?.destroy();
        this.motion.textures = null;
        this.folders.views.clear();
        this.registryApps = this.apps = null;
    }
}
