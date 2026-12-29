# Ownership and registration inventory

The table covers runtime, the GTK host and the development supervisor.
Indices below refer to the audited sources. One registration site may
produce a handler per tile, setting or barrier. IDs are process-local.

| Owner and creation point | Work while active | End of lifetime and repeat protection |
|---|---|---|
| KantExtension.enable | One settings changed ID, named changed. Reconfigure only relevant desktop controls. | disable disconnects before destroying the service, activation queue, shortcuts, corners, panel and launcher. |
| AppRegistry constructor | installed and filter observe Shell.AppSystem and parental controls. | destroy disconnects both. Invalidation drops catalogue, projections, menu and stale views, relayouts if open. |
| Launcher constructor | Login session promise uses a weak owner and destroyed check. | Only attaches session listeners during a grab. No periodic retry. |
| Launcher.build and open | Captured events on the root, one modal grab. signals stores emitter and ID for revocation, monitor, workspace, session mode, shield activity and lock, sleep, lockdown, scale, theme and login session property and Lock events. | Reversal reuses the grab. release disconnects the list, clears background and pops modal. discard destroys the reusable root and its local capture handler. |
| Launcher.configure and scroll | changeTimer coalesces visible edits. timer settles a smooth gesture. | Previous source removed before replacement. Completion clears ID. Release cancels both. No closed settings timer. |
| Glass.prepare | paint observes stage after-paint for the adaptive opening sample. | finishOpening or clear disconnects. Layer and source die on release, including interrupted entry. |
| AppGrid, Motion and Search | Each tile owns clicked and hover, pressed and focus notifications. Page dots own clicks. Search owns text, focus and clear-icon signals. empty defers clearing during selection replacement. | Rebind tile data without adding handlers. Destroy obsolete pages and dots. Clearing search cancels empty and removes query state. Hidden root keeps reusable controls until discard. |
| Motion.run | Clutter easing, two-part launcher completion with serial, page settle, indicator scale, tile feedback, activation pulse, folder and drag transitions. | New animation replaces earlier transitions. Cancel invalidates launcher completion. Actor removal or reset ends local transitions. No JS frame loop. |
| FolderPanel and context menu | Title click, entry and control focus and click, card completion. | Launcher drops old panel and dismisses menu before replacing actors. Child handlers die with actors. |
| Drag.press | One stage focus ID per ctx. Named timers for hold, exit, edge, group, open, insert and settle. Ghost, marker, partner and flight callbacks. | stop replaces by name. Context identity guards callbacks. detach disconnects focus, clears timers and previews. Completion or immediate cancel ends flight. |
| Folders.change | One async replacement for drag, prior draft retained pending completion. | Success updates tag. Failure rolls back, checking destroyed host before UI work. Do not abort an accepted write on close. |
| Activation.open | hidden, idle and timeout bridge Activities exit with a two second limit. | cancel disconnects and removes pending work on abort, completion or disable. |
| Service | Session name owner, one export. Open, Close, Toggle and GetState only. | Name loss unexports. destroy unexports and unowns. No remote command method. |
| Keybindings.update | Mutter accelerator IDs in actions, one display signal for accepted grabs. | destroy disconnects and ungrabs on update and disable. Local rearrangement uses existing capture only. |
| HotCorners | Optional layout ID signal. Each Meta.Barrier owns hit and left. One dwell timer. | leave cancels dwell, rebuild clears old barriers, destroy also disconnects the layout signal. |
| Pinch | Four-finger events routed through open launcher capture. | Cancel on conflicts, reset on release. No global gesture subscription. |
| PanelButton | Click, button press, menu action, hover and one delayed tooltip. | Leave clears tooltip and source. Destroy menu and indicator before replacement or disable. |
| Preferences window | handlers stores widget IDs, signals stores changed IDs. Boolean switches use settings bindings. Dialog responses and shortcut controllers belong to dialogs. | close-request disconnects handlers, unbinds switches, clears maps and schedules existing one-shot GTK host collection. No GC calls added to Shell. |
| GTK Data, Preview and development bus | File chooser and preview share window cancellable. Private Present and Close export, at most one closeSource. | Finish calls guard closed window. Cancel, remove queued close and release bus on close. |
| scripts/session.py | Unix signals, Gio monitors, pending debounce, child watch, forced exit timer and test deadline. | One supervisor per invocation. Child watch clears force. Stop clears pending and suppresses restart. Monitor and test deadline lifetime ends with supervisor. Only the private child process group is targeted. |
| Test fixtures | Disposable test extension timers, paint signals, virtual devices, async clipboard and bus callbacks, GTK timers. | Individual probes disconnect measurements on normal completion. Terminating the test session bounds failure-path lifetimes. These hooks never load in normal sessions. |

No connectObject site was found. Repeated enable/disable probes can detect
stale panels, modal counts and registration conflicts. They cannot prove
the absence of retained native memory.

## Registration and callback locations

Line numbers include wrapper invocations as well as the underlying
registration sites. The generators of per-key and per-tile handlers are
shown once at each source location.

<!-- index -->

| File | Lines and entry points |
|---|---|
| `extension/extension.js` | 18 connect |
| `extension/src/appGrid.js` | 65 connect, 280 run, 329 connect, 341 run |
| `extension/src/appRegistry.js` | 8 connect, 9 connect |
| `extension/src/background.js` | 66 connect |
| `extension/src/drag.js` | 111 connect, 123 after, 130 timeout_add, 164 run, 210 after, 223 after, 253 after, 255 after, 265 after, 392 after, 550 run |
| `extension/src/dragVisuals.js` | 38 run, 41 run, 58 run, 75 run, 94 run |
| `extension/src/folderMenu.js` | 49 connect, 63 connect, 64 connect |
| `extension/src/folderPanel.js` | 39 connect, 71 animate, 98 run, 99 run, 100 run |
| `extension/src/folders.js` | 191 replace_contents_bytes_async |
| `extension/src/integration/activation.js` | 51 monitor, 57 connect, 58 idle_add, 67 timeout_add |
| `extension/src/integration/dbusService.js` | 13 bus_own_name, 17 wrapJSObject, 23 this.object.export |
| `extension/src/integration/hotCorners.js` | 19 connect, 49 new Meta.Barrier, 51 connect, 52 connect, 68 timeout_add |
| `extension/src/integration/keybindings.js` | 34 grab_accelerator, 62 connect |
| `extension/src/integration/panelButton.js` | 29 addAction, 30 connect, 37 connect, 41 connect, 44 timeout_add, 59 addToStatusArea |
| `extension/src/launcher.js` | 29 then, 35 watchSession, 36 catch, 71 timeout_add, 116 connect, 128 connect, 136 watch, 137 watch, 150 launcher, 165 fade, 193 pushModal, 194 watch, 200 watch, 201 watch, 202 watch, 203 watch, 204 watch, 205 watch, 206 watch, 207 watch, 208 watch, 212 watchSession, 318 animate, 350 animate, 476 timeout_add, 506 confirm, 519 fade, 521 fade, 522 animate, 524 launcher |
| `extension/src/motion.js` | 47 ease, 47 onComplete, 68 run, 70 run, 98 run, 102 connect, 111 run, 112 run |
| `extension/src/preferences/controls.js` | 23 bind, 27 watch, 28 on, 37 watch, 42 on, 60 watch, 66 on, 77 button |
| `extension/src/preferences/data.js` | 24 confirm, 36 dialog[method], 52 action, 54 action, 55 action, 58 action, 59 confirm, 61 action, 62 confirm, 69 action |
| `extension/src/preferences/shortcuts.js` | 39 watch, 40 on, 44 connect, 58 add_controller, 63 button |
| `extension/src/preferences/window.js` | 29 on, 52 idle_add, 58 connect, 62 connect, 73 on, 81 on, 97 connect, 119 call, 138 bus_own_name, 142 wrapJSObject, 147 idle_add, 153 this.object.export, 169 on, 177 button, 178 confirm, 191 action, 192 confirm, 197 watch, 208 expose |
| `extension/src/search.js` | 28 connect, 29 connect, 30 connect, 35 connect, 72 fade, 76 run, 116 idle_add, 135 fade, 167 fade, 231 fade |
| `scripts/session.py` | 83 run, 95 run, 114 signal_add, 117 monitor, 121 monitor, 122 monitor, 123 monitor, 125 monitor, 126 timeout_add_seconds, 129 monitor_directory, 131 connect, 146 timeout_add, 200 timeout_add_seconds, 232 run, 242 child_watch_add, 261 run |
| `tests/model.js` | 82 timeout_add, 86 run |
| `tests/preferences-cycles.py` | 40 run |
| `tests/preferences-shared.js` | 32 await, 32 timeout_add |
| `tests/preferences.js` | 30 timeout_add, 36 await, 48 await, 51 await, 54 await, 58 await, 59 await, 61 await, 148 await |
| `tests/probe/drag.js` | 237 connect |
| `tests/probe/extension.js` | 310 timeout_add, 316 timeout_add |
| `tests/probe/folders.js` | 262 connect |
| `tests/probe/glass.js` | 41 then, 43 catch, 53 connect, 60 connect |
| `tests/probe/integration.js` | 18 communicate_utf8_async, 85 pushModal, 147 monitor, 201 monitor |
| `tests/probe/motion.js` | 177 connect |
| `tests/probe/search.js` | 246 connect |
