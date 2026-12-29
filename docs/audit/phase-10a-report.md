# KANT Phase 10A engineering audit

28 December 2026 · main · starting commit `8117496098a475d25c2b761e217f8d08e5ac19a7`

## Executive summary

KANT remains a native GNOME Shell 50 extension at 0.9.0. The audit
preserves the schema, stored formats, artwork, stylesheet and effect
quality. It removes repeated discovery, rendering, sorting and signal
work, tightens teardown and fixes layout backup and shortcut validation.
The safety checks and tests add source bytes. No RAM, CPU, GPU, battery
or latency gain is inferred from code size, callback counts or screenshots.
The size below is a loose-file estimate. No package was built.

See the [file manifest](runtime-file-manifest.md), [dependencies](dependency-inventory.md),
[registration inventory](registrations.md) and [open findings](known-issues.md).
Only the manifest's distribution candidates are considered for payload.

## Scope, baseline and methods

The working tree and index were clean. No untracked, nonignored files or
other user changes needed merging. Before editing, the audit recorded the
Git tree and archived tracked contents, history and all local ignored
state, including the keyfile, layout directory, test layouts, previous
copies and compiled schema. The interactive layout directory was empty.
Archive checksums and the complete Git bundle were verified locally.
No interactive devkit was running at baseline. Tests used private extracted copies
under `.dev/a10`, including for corrupt files, activation fixtures,
schema writes, resets, backups, screenshots and restart testing.

| Measurement | Before | After |
|---|---:|---:|
| Whole directory in bytes including Git and local files [1] | 2,378,759 | 8,030,325 |
| Directory excluding audit scratch and recovery [1] | 2,378,759 | 2,382,303 |
| Git directory [1] | 472,722 | 472,722 |
| Ignored development directory excluding audit work | 1,513,293 | 1,465,594 |
| Generated compiled schema | 9,965 | 9,965 |
| Tracked content in bytes incl. docs | 382,779 | 434,022 |
| Runtime, config, tools and tests combined | 322,710 | 327,522 |
| Runtime source including CLI and CSS | 187,699 | 190,189 |
| Schema and metadata | 12,539 | 12,539 |
| Runtime assets incl. desktop entry | 1,899 | 1,899 |
| Estimated runtime inputs | 202,137 | 204,627 |
| With a local compiled schema | 212,102 | 214,592 |
| Development scripts | 22,988 | 23,244 |
| Tests | 99,484 | 101,550 |
| Documentation incl. audit | 58,115 | 104,546 |
| Tracked files | 64 | 69 |
| JavaScript / CSS / XML / SVG files | 44 / 1 / 1 / 2 | 44 / 1 / 1 / 2 |
| Configuration files [2] | 4 | 4 |
| Source lines incl. tests and tools [2] | 7,609 | 7,725 |
| Runtime lines incl. schema | 4,647 | 4,716 |
| Runtime JS modules / entry surfaces | 30 / 4 | 30 / 4 |
| Direct GI namespaces / extra frameworks | 13 / 0 | 13 / 0 |
| Unused tracked files removed | 0 | 0 |
| Redundant ignored files removed | 0 | 8 |
| Duplicate implementations consolidated [3] | 0 | 3 |
| Dead functions / unused assets removed | 0 / 0 | 0 / 0 |
| Lifecycle paths corrected [3] | 0 | 5 |
| Redundant signal handlers removed | 0 | 1 |
| Recurring timers removed / unnecessary scheduling paths eliminated | 0 / 0 | 0 / 1 |
| Automated suites passed / failed [4] | 6 / 3 | 9 / 0 |

1. Apparent bytes via GNU du -sb, including directories. After is a
   pre-commit snapshot with the five audit documents present. Local
   archives, results and captures account for the difference between
   the first two rows. Git grows on staging and committing. Tracked content
   sums file lengths. Local backup bytes never enter the payload.
2. Two metadata JSON files including the probe, the schema and desktop
   entry. The separate .gitignore is 55 bytes. Lines include whitespace
   and comments in JS, CSS, XML, Python and extensionless scripts. The
   byte categories include metadata and fixtures. No compressed estimate.
3. Counts record changes made during the audit. Shared icon fallback,
   tint construction and colour validation are three consolidation sites.
   The five lifecycle paths are launcher settings debounce, entry fade, window-bound
   async requests, queued preferences close and supervisor restart. The
   debounce and entry fade showed stale work after release. The other three are
   preventive corrections based on reachable code paths.
4. Counted at suite level using terminal probe markers, requiring both
   sessions for seed/verify. Individual assertions, static checks, extra
   diagnostics, visual captures and repeated attempts are separate.

## Before and after structure

The original top level remains intact. The only new tracked directory
tree is docs/audit. The local .dev/a10 directory is ignored.

```text
extension/
  extension.js  prefs.js  metadata.json  stylesheet.css  schemas/
  src/   launcher, registry, grid, layout, folders, drag, search, motion, glass
    config/        shared values and backup handling
    integration/   activation, bus, keyboard, panel, gestures, corners
    preferences/   GTK pages, controls, shortcuts and data
bin/kant           private session activation
data/              desktop entry and two SVGs
scripts/           supervisor, offline tools and test launchers
tests/             models, GTK and nested probe extension
README.md  SETTINGS.md  .gitignore
docs/audit/        added in 10A
```

All 30 runtime modules are reachable. The Shell entry reaches 23, the
preferences entry 10. They share arrangement.js, folders.js and
config/values.js. The relative import graph is acyclic. GTK, GDK and
Adwaita are absent from the Shell graph. The offline configuration tool
also uses GTK's accelerator parser without initializing a display.
No new distribution dependency is needed. The offline backup helper now
uses the existing GTK installation.

## Files removed and retained

Seven duplicate logs were removed from .dev after byte comparisons
and archiving. They were phase9-run.log, phase9-final.log, dock8-check.log,
p9-gtk.log, ui-test.log, ui-test2.log and ui-test3.log. The eighth file,
prefs-readme.md, was an existing README excerpt. Total removed from the
active state was 47,699 bytes. Historical captures, uncertain diagnostics,
prior recovery artifacts and artwork were retained. No unused complete
function, class, import, other tracked file or licence was established.
No extra stylesheet, translation bundle or alternative launcher was found.
GNOME conventions, fixture activation and dynamically assembled styles
were considered alongside literal references and hashes.

## Changes and reasons

All paths below are relative to extension/src unless otherwise indicated.

| Files | Review outcome and intentional correction |
|---|---|
| appGrid.js, background.js, settings.js | Reuse the fallback GIcon resolver and compute label opacity per layout. One tint function serves creation and refresh. Invalid colours follow schema defaults. Adaptive diagnostics require KANT_DEBUG=1. |
| motion.js, drag.js | Remove unused dim timing and overridden defaults. Read adjustable values at press. Detach resets tile state once. Keep fixed gesture and visual constants local. |
| launcher.js, folders.js | Pass settings at construction and move disk change detection into the layout owner. Avoid a redundant existence query for a known tag and handle a missing primary. Defer hidden work, cancel stale timers and reuse the registry across layout edits. Invalidation still handles application changes, filtering and activation failure. Release views at destruction. |
| search.js, searchIndex.js | Track catalogue and folder array replacement. End a lingering search entry fade when the launcher closes immediately. Only rebuild the relevant index when inputs change. Redraw active results through one path. Read member policy once per render. Remove two presorts because the final rank and tie sort determines display order. |
| ../extension.js, integration/keybindings.js, integration/hotCorners.js | Keep local F-key edits separate from global grabs. Hide binding details from diagnostics. Use Shell 50's single native corner refresh notification. Retain the open launcher's separate monitor dismissal. |
| config/backup.js, preferences/shortcuts.js, preferences/data.js | If the primary is missing, export the last valid previous layout. Propagate actual read and parse errors. Reject equivalent accelerators with GTK normalization, including changed modifier order and case. Compare imported actions against the proposed set so valid swaps are possible. Finish file operations safely after window close. |
| preferences/window.js | Cancel pending chooser and preview callbacks on close, guard late toasts and deduplicate queued close requests. |
| scripts/session.py at root | Stop wins over an outstanding watch debounce or an in-progress restart. Ignore later filesystem events during teardown. |
| tests/preferences.js, tests/probe/integration.js | Assert surviving layout export, duplicate rejection, stable accelerator registration, closed timer absence and catalogue reuse in isolated state. |
| tests/probe/motion.js, tests/probe/extension.js, tests/probe/glass.js | Exercise drag-owned press and native button press separately. Allow bounded extra compositor frames for delayed completion. Keep final modal, visibility and paint assertions. No runtime timings changed. |
| README.md and docs/audit | Update operating instructions, isolation, registration, evidence, recovery and risks. |

## Architecture, resource and privacy review

**Closed.** Shell owns the installed catalogue, visibility information
and app objects. AppRegistry builds a deduplicated view keyed by desktop ID.
Launcher retains reusable widgets, a bounded working set of grid pages,
the current catalogue and search records. Closures on the root and tiles
live with those widgets. Settings, app notifications and specifically
enabled integrations remain event-driven. No runtime polling, disk icon
cache, background process or continuous rendering loop was found.

**Open.** Launcher owns the modal, monitor and dismissal subscriptions.
AppGrid and layout.js own geometry. A grid, folder, drag ghost and search
tile have distinct parented actors. St resolves themed GIcons, Pango
measures text and Clutter handles easing. The panel uses its own symbolic
asset. A theme change requests relayout. The schema owns adjustable
defaults. Dynamic tile, caption and backdrop styles serve user settings.
Repeated style values with different selectors or fallback roles were
retained. No unsupported browser-only constructs were introduced.

**Graphics.** One Glass owner selects a wallpaper manager, a single
in-memory compositor capture, live background blur or the existing plain
fallback. Each applicable source has its own effect and tint. Capture
excludes cursors and precedes overlay display. Release discards layers,
effects, wallpaper manager and texture references. Session state, capture
policy, monitor and scale transitions dismiss the overlay. No duplicate
image decode pipeline or pixel readback was added. Live mode can still
repaint with changing content. Only disposable test probes save captures.
A hidden launcher retains reusable actors but no active background.
The adaptive paint hook is limited to opening. Reduced motion, explicit
quality choices and interruption handling remain available.

**Interaction.** The native entry handles editing and clipboard actions.
Search normalizes installed metadata into records, ranks matches on input
and restores selection on cancellation. No query execution, persistence or
query logging was found. Page motion temporarily retains neighbouring
actors. Folder views reuse matched members. Drag caches slot geometry
for one operation, updates temporary transforms on input and commits a
single draft on a valid drop. No new global input listener was introduced.
The open-only four-finger pinch is separate from scrolling.

**Persistence.** Folders owns versioned application and folder IDs,
ordered members, order and page anchors. arrangement.js owns logical
moves and break repair. A temporarily absent desktop ID remains in stored
order. Validation rejects duplicate membership and invalid boundaries.
Layout v1 is read through existing migration. Gio replacements use tags
where available and previous copies for recovery. A malformed primary is
not silently exported as an empty layout. Backups are data, with size,
scope, type, range and shortcut checks. Recovery is prepared before
replacement. No schema migration was needed. The 130 schema keys include
129 preferences controls and a reserved single-Super key. No keys removed.

**Desktop boundary.** Shell.App activation rechecks installed visibility
and validates action IDs. The private CLI selects an explicit nested bus
and fixed methods. Lock and session guards are in the activation and
dismissal paths. The development GTK object exposes only Present and
Close. No new permissions, network client, privileged helper, telemetry,
command evaluation, user screenshot export or third-party code. CLI
configuration filenames and backup destinations are user-selected.
The runtime uses ordinary user permissions. Isolation separates bus,
settings and application state, not all host resources. The nested
compositor necessarily uses the parent Wayland connection.

## Reproduction and restoration

Launch from a Wayland terminal. Use separate terminals for the remaining
commands. Stop the interactive session before running nested tests.

```sh
cd ~/Projects/KANT && ./scripts/dev --watch
cd ~/Projects/KANT && ./bin/kant prefs
cd ~/Projects/KANT && ./scripts/settings stop
```

Ctrl+C also stops the supervisor. Rerun the launch command for a manual
restart. See [README](../../README.md) and [settings](../../SETTINGS.md)
for keyfile locations and individual backup and reset operations.

To restore into a **new, unused sibling** without overwriting later work,
stop any active KANT devkit and run the following locally. Keep both
archives private. A clone of the current repository alone does not include
these ignored files.

```sh
cd ~/Projects/KANT
sha256sum -c .dev/a10/SHA256SUMS &&
git bundle verify .dev/a10/before.bundle &&
test ! -e ~/Projects/KANT-pre10a &&
git clone --branch main .dev/a10/before.bundle ~/Projects/KANT-pre10a &&
tar -xzf .dev/a10/private.tar.gz -C ~/Projects/KANT-pre10a &&
cd ~/Projects/KANT-pre10a &&
git rev-parse HEAD
```

Check the full starting commit above, then launch with
`cd ~/Projects/KANT-pre10a && ./scripts/dev --watch`.
The source-only alternative is .dev/a10/source.tar.gz. Copying the old
configuration into the active project would undo newer settings, so this
procedure keeps both versions independent.

## Validation and tests

Local environment was Ubuntu 26.04.1, GNOME Shell and Mutter 50.1,
Wayland and GJS 1.88.0. Shell tests launched through dbus-run-session
and gnome-shell --devkit --wayland. Tests controlled only the private
seat and disposable application entries. All changes to test stores were
confined to the audit copies.

The baseline batch wrapper printed a time substitution before recording
the previous exit code. That made its numeric status column unreliable.
The counts use actual terminal PASS or FAIL records from the individual
logs, including both phases of restart tests. Later reruns saved exit
status before formatting timestamps. Individual failures are retained
even if a subsequent run passed.

| Check from the repository root | Before | Final run and coverage |
|---|---|---|
| ./scripts/test --model | Pass | Pass, 1,200 seeded operations, inventory, migration, reload, rollback, five capacities, CLI round trip and invalid input |
| ./scripts/test | Fail during glass transition | Pass, 50 cycles, grid and input, app launch, removal and reinstall, four backgrounds, adaptive fallback, scheme change, interrupted transitions, reduced motion and disable during open |
| ./scripts/test --folders | Pass | Pass, seed and reload, 100 cycles, preview, Unicode edit, confirmation, dissolve, navigation, reversal and motion off |
| ./scripts/test --drag | Fail during repeated moves | Pass, 100 moves, pickup, grouping, drop, transfer, extraction, cross-page, cancel, keyboard, restart, synthetic lock and monitor signals, disable during drag |
| ./scripts/test --search | Pass | Pass, 49 unit checks plus nested typing, fuzzy and folder matching, paste, keyboard and pointer activation, empty state, repeated cycles and 16 geometries |
| ./scripts/test --integration | Pass | Pass, desktop and CLI, D-Bus, panel, overview, shortcut conflicts, corners and pinch callbacks, live grid, blur and search, layout lock, reset, 100 toggles and disable/enable |
| ./scripts/test --dock | Pass with diagnostics | Pass, left, right and bottom activation |
| KANT_MOTION_ONLY=1 KANT_MOTION_QUICK=1 ./scripts/dev --test | Fail on native pressed flag | Pass, hover, both presses, cancellation, activation pulse, zero duration, page reversal, gestures, resize and 50 close/reopen interruptions |
| ./scripts/test-preferences with interactive devkit | Pass | Pass, 129 controls and resets, focus, four backup scopes, invalid data, recovery, shortcuts and 20 extreme layouts |

Additional checks outside the nine paired suites

- Standard and high-contrast runs passed. The shared private keyfile test
  passed GTK to CLI and CLI to GTK propagation. Both prefs aliases worked.
  The separate preferences-cycles.py check completed 30 open and close
  rounds and the GTK extension service exited after its client left.
- One SVG edit in a disposable watch session produced one nested restart
  and two successful status checks. An immediate stop during another edit
  produced no extra restart. No interactive marker survived.
- A complete export, restore and recovery ran with display variables
  unset in a separate fixture. On the baseline, a previous-only layout
  loaded in Shell but exported an empty order. Afterward the exported
  order included the surviving ID. Reordered modifiers and case-equivalent
  accelerators that the offline plan accepted are now rejected.
- An instrumented settings probe exercised three disable/enable cycles.
  The initial code listed apps twice across an open and a hidden layout
  edit followed by reopening. The revised code listed once. The pending
  timer after release, closed timer and global re-grab on local shortcut
  edits each changed from present to absent. A short
  overlapping run sampled zero redraws. A serial rerun explicitly checked
  open state, active results and the new 15 px caption. It recorded one
  redraw and zero metadata updates versus two redraws and one update
  before. These are operation counts for that scenario only.
- GJS module parsing covered 44 JS files. Strict schema compilation,
  desktop-file-validate, Bash syntax, Python AST, JSON, XML and SVG
  parsing, import reachability and Git whitespace checks passed. No
  project lint configuration was found. ShellCheck, ESLint and xmllint
  were unavailable. No system tools were installed.

### Failed attempts and warnings

On the first after run the main probe checked modal release while the
desktop was under competing devkit load, search missed pointer activation
and one GTK capture returned an empty node. The failures were recorded
before rerunning serially. No timing cause was proven. The unchanged
search and GTK assertions passed in isolation. The original motion
assertion reproduced because the drag controller intercepts primary
presses. The first split probe also retained the focus it established,
so the native cancel check expected the wrong scale. The revised fixture
returns focus to the launcher between paths. That uncovered a real
zero-duration closure defect. The search entry fade could outlive a
synchronous close. Release now cancels that transition at its endpoint. The main probe now waits up
to 350 ms more only if a close or glass paint is still pending. After the last search fade correction the motion and search suites were
rerun. Other rows describe the tested revisions of their respective
subsystems. Full-length performance sampling was outside scope.
See [open findings](known-issues.md) for the native warnings.

## Visual comparison

Eleven pairs used the same test catalogue, default theme conditions,
geometry and capture procedure. RGB comparison covered the full frame.
Shell size was 1366 × 690. The maximum difference for all changed pixels
was four levels on an eight-bit channel. All changes fell within x=667–766
and y=0–65, consistent with the changing time behind the blurred top bar.
No change was found elsewhere. This cannot establish equivalence on
untested displays, themes or every animation frame.

| State | Changed pixels | Maximum channel delta |
|---|---:|---:|
| Grid | 2,348 | 2 |
| Folder | 1,309 | 1 |
| Search results | 2,348 | 2 |
| Menu | 2,348 | 2 |
| Wallpaper | 0 | 0 |
| Cached | 2,348 | 2 |
| Live | 3,182 | 4 |
| General, dark Appearance, dark Input at 900 × 600 | 0 each | 0 |
| Compact Layout at 520 × 440 | 0 | 0 |

These comparisons preceded the final hidden-entry fade cleanup. The
baseline and revised screenshots and test logs remain local to
the private audit directory in evidence.tar.gz. They are excluded from the Git tree.
