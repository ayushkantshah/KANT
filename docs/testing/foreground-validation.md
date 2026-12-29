# Foreground validation

All eight checks below are **pending**. No visible Devkit is needed for
`./scripts/qa`. Only after approval, run this separate command to start a
visible, disposable copy from the checkout.

```sh
cd ~/Projects/KANT
./scripts/foreground
```

Close with Ctrl+C in that terminal. This uses the original devkit backend
and a new profile. Keep focus and any manual input inside that window.
The independent development command with the persistent development
profile remains `./scripts/dev --watch`. Avoid concurrent sessions.

| ID | Check | Pass condition |
|---|---|---|
| F1 | Physical keyboard, host-reserved combinations, repeat, Escape and input methods | Only the intended action occurs, the first character survives and focus returns on close. Record any interception by the host. |
| F2 | Real mouse and touchpad, four-finger pinch while open, wheel, edge pressure and cancellation | Correct thresholds, no unwanted activation or trapped pointer. Single Super and a global opening pinch are outside the supported contract. |
| F3 | Real pointer drag between folders and across pages, cancellation during preview, rapid hover and launch | One placement or a complete rollback, correct feedback and no dimmed leftovers. |
| F4 | Foreground frame pacing and input latency under typical load | Check animation reversals, all blur modes, moving content and close. Compare at the same refresh rate and monitor size as the visible baseline. |
| F5 | Human visual review at available scales, text scaling, high contrast and icon themes | Readable labels, appropriate ellipses, pagination, alignment, previews, search, menus, GTK dialogs and no transient black frames. |
| F6 | Ubuntu Dock and panel with physical input, wallpaper changes and desktop application activation | One instance, correct icon, expected target monitor, no duplicate launch and no stale background. Use a harmless fixture. |
| F7 | Real mixed-DPI monitor addition, removal, rotation and workspace changes | Correct monitor selection, immediate cleanup during changes and valid layout on reopening. |
| F8 | Real session lock, inactivity, sleep and resume | No visible overlay or retained snapshot over protected content. The launcher works after normal return. |

F7 and F8 require a separate authorized test environment. Do not change
the user's physical displays, lock or suspend their desktop, or install
KANT in their main session. A nested compositor cannot certify host
security boundaries, hardware hotplug or genuine display presentation.
