# KANT 1.0.0

KANT is a native GNOME Shell 50 extension. Click the nine-tile **KANT** icon in the top panel
to open the launcher on the panel monitor. KANT uses the existing
desktop and does not enter Activities. It runs inside GNOME Shell and is
independent of LaunchOS. The UUID is `kant@local`.

## Standalone ZIP for GNOME Shell 50

Download [KANT-Project.zip](https://github.com/ayushkantshah/KANT/releases/download/v1.0.0/KANT-Project.zip)
and its [SHA-256 checksum](https://github.com/ayushkantshah/KANT/releases/download/v1.0.0/KANT-Project.zip.sha256)
from the [1.0.0 release](https://github.com/ayushkantshah/KANT/releases/tag/v1.0.0).
Keep both files in the same folder. The [installation guide](https://github.com/ayushkantshah/KANT/releases/download/v1.0.0/INSTALL.txt)
also covers updates and removal. GitHub's automatic source archives are for development.

KANT targets GNOME Shell 50 and was tested on Ubuntu 26.04.1 LTS with
GNOME Shell 50.1 on Wayland. See [release checks and limitations](docs/testing/zip-install.md).

The ZIP includes the panel and preferences icons, the preferences page code and the settings
schema. It runs inside GNOME Shell. The development CLI, the optional
desktop entry for pinning to a Dock, test scripts and personal settings
are excluded. The panel icon, shortcuts, launcher and preferences work
independently of the desktop entry.

### Installing on a target machine

These commands install into the current user's profile. For development
use the isolated tests below instead. Check for GNOME Shell 50 first.
Run these commands in the download folder.

```sh
gnome-shell --version
sha256sum -c KANT-Project.zip.sha256
```

If the Shell version is 50 and the checksum reports `OK`, install the ZIP.

```sh
gnome-extensions install ./KANT-Project.zip
```

Start a fresh GNOME session so Shell discovers the new extension.
Enable **KANT** in Extensions or run `gnome-extensions enable kant@local`.
Click the nine-square panel icon to open KANT. Right-click and choose
**KANT Preferences…**. If you hide the button, use the settings button
in Extensions or run `gnome-extensions prefs kant@local`.
Frosted is the default. Under **Appearance → Application icons**, select
**Icon Style → Original** for native icons. Switch **Show Name** off to
hide names beneath app and folder icons. The open folder title has its
own setting under Layout.

For an update, export any settings and layouts you want to back up from
**Data**, then use `gnome-extensions install --force ./KANT-Project.zip`
and start a fresh session. To remove KANT run
`gnome-extensions disable kant@local` followed by
`gnome-extensions uninstall kant@local`. User settings and layouts may
remain after removal.

### Building and testing the ZIP in isolation

```sh
cd ~/Projects/KANT
./scripts/pack
./scripts/test-zip
./scripts/test-zip --visible
```

For a manual preview, run `./scripts/foreground --zip`. This installs the
ZIP into a disposable Devkit profile and leaves it open until you close
the window. It runs without the automated probe.

Local builds use the extension UUID for the ZIP filename and generate a
matching checksum and guide in `dist/`. Use the filenames in that guide
when installing a local build. Run one test at a
time. The default uses a headless Shell, while `--visible` opens one
temporary Mutter Devkit window. Let the virtual pointer finish its checks.
Both modes install the ZIP with GNOME's installer in an empty private
home and verify the files and compiled schema. The test enables the
installed copy, opens the launcher, checks the panel menu and preferences,
hides the panel button, opens preferences through GNOME, and checks
app discovery, label visibility, disable, re-enable and removal. The test
profile is removed when the nested Shell stops. Logs and captures remain in the printed `.dev/zip-test-*` directory.
The ZIP contains no test probe. No command in this build/test block
installs to the main session.

The [Phase 10A engineering report](docs/audit/phase-10a-report.md) links
the runtime manifest, dependency and event inventories, regression results
and known limitations. The audit keeps version 0.9.0 and the existing schema.

The [Phase 10B performance report](docs/performance/phase-10b-report.md)
records the five-run comparison, stress tests, known regressions and
measurement limits. Earlier phase measurements below are historical.

## Background QA

The [Phase 10C report](docs/testing/phase-10c-report.md) separates
headless results from [pending foreground checks](docs/testing/foreground-validation.md).
Run the full suite from the checkout with `./scripts/qa`. It creates
a private copy, runs one headless Shell at a time and prints its log
directory. Allow about 40 minutes. No desktop installation is needed.

Run specific cases with `./scripts/qa recovery matrix model` or
`./scripts/qa lifecycle folders`. For an explicitly requested visible
manual session, `./scripts/foreground` starts a disposable Devkit.
The ordinary development commands below still use the development profile.

## Performance and staging

Use one nested session at a time. Each measurement creates an isolated
copy and saves logs under `.dev/perf-*`. The command prints the directory.
Allow several minutes for a complete sample series.

```sh
./scripts/performance samples
./scripts/performance mixed
./scripts/performance cycles
./scripts/performance navigation
./scripts/performance editing
./scripts/performance preferences
./scripts/performance capture
./scripts/performance evict
./scripts/performance defer
gjs -m tests/costs.js
./scripts/stage
```

Staging creates a new private tree and tar.xz under .dev and prints JSON
with their paths and sizes. It installs nothing. Only the staged CLI uses
its calling session. Keep using `./bin/kant` from this checkout for isolated
development. That archive is a historical size estimate. Distribute the ZIP built by `./scripts/pack`.

## Develop

From a terminal in your Wayland session run

```sh
cd ~/Projects/KANT && ./scripts/dev --watch
```

Wait for the devkit desktop and the panel button. The nested Shell may
start in Activities. Escape returns to its desktop. KANT waits for Activities to close before opening.

- Start once with `./scripts/dev`.
- Stop with **Ctrl+C** in the launching terminal. Rerun to start fresh.
- Watch mode observes .js, .json and .css changes directly in extension/
  and extension/src/, integration modules, schemas, desktop entries, icons and bin/kant. After 400 ms without another edit, it restarts
  the nested Shell. Restart manually for edits to scripts or tests.
- Read the complete log with `less .dev/latest.log`. Each invocation
  replaces this log. Run one session at a time.
- For adaptive fallback and accelerator registration diagnostics run
  `KANT_DEBUG=1 ./scripts/dev --watch`. Check the actual final probe marker
  for each seed and verification session as well as the exit code.
- Run `./scripts/test` from the repository root for the integration suite.
  Leave its window alone while the probe controls the nested seat. Look for
  `[KANT] PASS` and exit status 0. The timeout is 210 seconds.
- Filter the results with
  `grep -E 'KANT|Motion|Glass|JS ERROR|Clutter|CRITICAL' .dev/latest.log`.

## Application icons

In a running development session, run `./bin/kant prefs` from this directory.
Choose **Appearance → Application icons → Icon Style**. **Original** uses
GNOME icons directly. **Frosted** is the default and places the installed
artwork on translucent rounded squares. The choice persists in the private
profile. Reopen the launcher with `./bin/kant open`. For live comparisons
use `./scripts/settings icon-style frosted` or `./scripts/settings icon-style original`.
Frosted zooms only the icon to 105% over 350 ms. App and folder names stay still.
Hovering or focusing a Frosted app with Tab or the arrow keys uses the
same scale and shadow. The icon stays upright, with no tile outline or fill.
Reduced motion keeps a static focus shadow without zooming.

Run `./scripts/qa material icons` for headless artwork and interaction checks.
See the [Phase 9B report](docs/testing/phase-9b-report.md) for screenshots,
cache limits, measurements and outstanding display checks.

## Phase 9 preferences

From the project directory use `./bin/kant prefs` or `./bin/kant preferences`
while an interactive devkit is running. Right-click the KANT panel button
for the preferences action. The CLI selects the private bus, dismisses
the modal launcher and runs `gnome-extensions prefs kant@local` there.
Running that bare command in an ordinary terminal targets the host session.
Use the wrapper for development. `./scripts/preferences close` and
`./scripts/preferences restart` operate on the private window. The latter
allows time for GNOME's preferences service to exit before opening it again.

The six searchable pages use the native GNOME extension preferences window.
General has the real launcher preview. Escape returns to the window.
Appearance covers application icons, the backdrop, captions and indicators. Layout includes grid
fitting, folders and dragging. Motion controls timing and easing. Input
covers keyboard shortcuts, touchpad gestures and local search. Data holds
backups, reset actions and About. See [all 130 controls, keys, defaults
and ranges](SETTINGS.md). Rebuild the table after schema changes with
`gjs -m scripts/settings-reference.js > SETTINGS.md` after compiling the schema.

The controls write through Gio.Settings. Layout and tint changes are
coalesced for 100 ms while open. Hidden changes are applied on the next
open. A layout edit reuses the last application list. Installed application
and parental control notifications invalidate it. A changed capture source, resolution or
performance profile takes effect on the next open. KANT does not capture
its own overlay. The plain fallback retains a minimum 58% tint. Reduced
decorative motion suppresses icon zoom. Turning off animations removes
transitions altogether. GNOME can disable motion independently.

### Restore and reset

Use the arrow beside a setting for its default, the circular arrow beside
a section for a group reset, or the reset row at the foot of a page.
**Data → Reset all preferences** preserves layout. **Reset application
layout** is separate and asks for confirmation before clearing folders,
app order and page breaks. The next projection is alphabetical.

Choose an export scope on Data and select a local JSON file. Appearance
includes the Appearance page, visual layout and motion. Preferences includes all exposed
settings. Layout includes folders, page breaks and order. Complete includes
both preferences and layout. Choose Import configuration and review the
confirmation, or Recover previous configuration to undo a replacement.
Close KANT before a layout replacement. Reopen to read the new layout.
The equivalent project commands are

```sh
./scripts/config export complete .dev/my-kant.json
./scripts/config restore .dev/my-kant.json
./scripts/config recover
```

CLI exports require a new file name. Replace complete with appearance,
preferences or layout for partial exports. Restore and recovery require
typing YES. One recovery copy is kept at `.dev/config/kant/before-restore.json`.
Layout reset creates this copy too. Preference-only resets use schema
defaults directly. Export your preferences before resetting if you need
to keep them.

The UTF-8 JSON envelope has format KANT, version 1, kantVersion, exported
(UTC), scope, and the appropriate preferences and/or layout objects.
Preference keys hold native booleans, numbers, choice strings, #RRGGBB
colours and shortcut arrays. Layout uses the existing version 2 document
with order, breaks and folders. Standalone version 1 and 2 layouts are
accepted too. Omitted settings retain their values. Unknown setting keys,
out-of-range values, repeated IDs and invalid page boundaries are rejected.
Files are limited to 4 MiB. Changes are validated before staging settings
and atomically replacing the layout. The two stores do not share a single
crash-atomic transaction. Use the recovery copy after an interrupted restore.
Runtime key reservations remain subject to Mutter conflicts.

### Isolation, code and testing

The interactive devkit links its private GLib keyfile directory to
`.dev/config/glib-2.0/settings/`. This includes the devkit's GNOME settings.
Layout remains at `.dev/config/kant/folders.json`. All generated state is
ignored by Git. Test sessions use separate disposable configuration.
The Shell extension never loads GTK or Adwaita. The preferences host uses both.
The offline backup command also uses GTK’s accelerator parser without
opening a window. Imports check conflicts against the proposed shortcuts.
When only folders.json~ survives, layout exports preserve that previous copy.
`extension/src/preferences/` contains the window, catalog, widget builders,
shortcut editor and Data page. `extension/src/config/` contains shared value
checks and backup handling. No preferences process is launched at startup. A quick reopen can reuse
one set of detached GTK pages for two seconds. The window, private bus
export and pending requests are released immediately. Expiry disconnects
the remaining controls without requesting garbage collection.

With the devkit running, use

```sh
./scripts/test-preferences
ADW_DEBUG_HIGH_CONTRAST=1 ./scripts/test-preferences
./scripts/test-preferences --shared
/usr/bin/python3 tests/preferences-cycles.py
```

The first two use temporary settings, save native widget screenshots under
`.dev/` and cover configuration validation, resets and extreme layouts.
The shared test changes label size through GTK and a separate settings
process, then restores the prior value. Close preferences before starting
the 30-cycle test. It opens and closes real GNOME extension preferences.
Stop the interactive session before `./scripts/test --integration`.

### Phase 9 measurements

GNOME Shell 50.1, GTK 4.22, Libadwaita 1.9 on nested Wayland. The integration
run measured the entire Shell with no GTK preferences window.

| Sample | PSS MiB | RSS MiB | CPU % of one core over 5 s |
|---|---:|---:|---:|
| Disabled | 132.30 | 231.46 | 1.80 |
| Cold | 131.28 | 230.34 | 0.60 |
| First open | 143.01 | 242.36 | — |
| Closed after 100 toggles | 148.50 | 247.89 | 1.00 |
| Open and stationary | 148.56 | 247.95 | 0.20 |

Cold measurements are within process variation. Warm and active deltas
were 16.20 and 16.26 MiB. The preferred warm idle target remains unmet.
During a separate rapid window test GTK host PSS was 83.68 MiB on open 1,
82.42 on 5, 82.37 on 10, 82.61 on 20 and 83.03 on 30. The final window
had 175.52 MiB RSS and 63.09 MiB private dirty memory. PSS apportions
shared library pages. Immediately after closing the host still used
83.02 MiB PSS, then exited within the five-second settling check. Shell
PSS was 132.95 before and 130.37 after. Neither sample isolates GPU load.

## Phase 8 desktop integration

From another terminal in `~/Projects/KANT`, use the following commands.
The development CLI exits after its D-Bus reply. A successful request may
still be animating. Only a private devkit bus recorded by the supervisor
is eligible. Without exactly one interactive session the external CLI
refuses activation. Inside the devkit the entry uses its own session.

```sh
./bin/kant --version
./bin/kant --help
./bin/kant status
./bin/kant open
./bin/kant toggle
./bin/kant close
```

Exit codes are 0 for success, 2 for usage, 3 for missing service or
session and 4 for a declined request. The provisional bus name and
interface are `io.github.kant.Launcher` at `/io/github/kant/Launcher`.
Only Open, Close, Toggle and GetState are exported. The CLI verifies
the name belongs to the private Shell before calling its unique owner.
Disabling KANT removes the object and releases the name.

In Activities, search for KANT and choose Add to Favorites if desired.
The inspector uses stock GNOME by default. Ubuntu Dock is optional.
The desktop ID `io.github.kant.Launcher.desktop` appears in GNOME only.
The desktop entry invokes `kant toggle` with startup notification off.
KANT creates no window. While open, its modal grab takes priority over
the Dock and panel. Use Escape, the shortcut or CLI to dismiss it.

### Live configuration

`./scripts/settings` lists settings. Pass one key to read it or use
`reset KEY` to restore its default. Changes apply in the private keyfile
and survive watch reloads and fresh interactive sessions. Examples follow.

```sh
./scripts/settings toggle-shortcut "['<Super>k', '<Super><Alt>space']"
./scripts/settings open-shortcut "['<Super><Alt>o']"
./scripts/settings close-shortcut "['<Super><Alt>c']"
./scripts/settings search-shortcut "['<Super><Alt>s']"
./scripts/settings search-shortcut '[]'
./scripts/settings reset toggle-shortcut
./scripts/settings keyboard-shortcut-enabled true
./scripts/settings panel-button-position center
./scripts/settings panel-button-mode text
./scripts/settings panel-button-enabled true
./scripts/settings monitor-policy pointer
./scripts/settings hot-corner-position bottom-left
./scripts/settings hot-corner-delay 250
./scripts/settings hot-corner-cooldown 500
./scripts/settings fullscreen-suppression true
./scripts/settings hot-corner-enabled true
./scripts/settings gesture-direction outward
./scripts/settings gesture-threshold 0.35
./scripts/settings touchpad-gestures-enabled true
```

- Only Super+Alt+Space (toggle) is assigned by default. Super+Space
  and Shift+Super+Space switch input sources here. Mutter reserves each
  accelerator separately and rejects occupied keys. Check `.dev/latest.log`.
  Choose combinations including Ctrl, Alt or Super. Bare Super remains
  GNOME's overlay key. The single-super-key-enabled setting is reserved
  and inert because replacing that handler would interfere with Activities.
- Panel modes are icon (default), text or hidden. Positions are left
  (default), center or right. Monitor policies are pointer (default),
  primary or focused with pointer fallback. Panel and corner actions use
  their own monitor. Desktop activation carries no Dock monitor ID.
- Hot corners are off initially. Choose top-left, top-right, bottom-left
  or bottom-right. Push against an outer edge within four logical pixels
  of the corner. The two barriers share one dwell timer. Leave the edge
  before trying again. Times are milliseconds. GNOME Activities corners
  and shared monitor edges are skipped.
- Horizontal scrolling still pages. Optional four-finger pinch closes
  from the main grid. Scale change controls fade and zoom. Reverse or
  cancel to return, or finish past the threshold to close. Direction can
  be outward or inward. Global pinch-to-open and swipe activation would
  require observing input outside KANT. Folder pinch is deferred. The
  host may intercept shortcuts and gestures before the devkit sees them.

### Implementation and checks

`extension/src/integration/activation.js` selects the monitor and checks
Shell state before entering the existing launcher. It can cancel a queued
Activities handoff. `dbusService.js`, `keybindings.js`, `panelButton.js`,
`gestures.js` and `hotCorners.js` share that controller. The devkit links
`data/io.github.kant.Launcher.desktop` and the two editable SVGs from
`extension/icons/` into private XDG applications and hicolor directories.

Stop the inspector with `./scripts/settings stop` first. Run
`./scripts/test --integration` for the 100-toggle and activation suite,
then `./scripts/test --dock` where Ubuntu Dock is installed. Only disposable
test keyfiles exercise pinning and Dock preferences. See
`tests/probe/integration.js` for the exact checks. These probes use
native calls and actor handlers without synthesizing keystrokes or clicks.
Verify physical input, edge dwell, fullscreen suppression, lock and resume,
and monitor hotplug separately on compatible hardware.

## Controls

Click an icon to activate the application. Arrow keys move the selection.
Home and End select the first and last apps. Enter or Space activates the
selection, initially the first app. Use Page Up, Page Down, the wheel,
horizontal touchpad scrolling or the dots to switch pages. Escape or a
click in a blank margin or gap closes the launcher.

## Local search

Open KANT and type, click **Search** or press **Ctrl+F**. The first typed key
goes to the native St.Entry using GNOME Shell's own event handoff pattern.
The entry supports selection, paste and input methods. Search covers
visible installed apps, including folder members, and the names of
KANT folders. Selecting a folder result opens it on its original page.
Clearing the search restores the previous page, folder and selection
when those items still exist.

| Key or action | Behaviour |
|---|---|
| Ctrl+F | Focus the entry, including in hidden-bar mode |
| Ctrl+A, Ctrl+V, Ctrl+Backspace | Select all, paste or delete a word in the entry |
| Left, Right, Home, End, Delete, Backspace | Native editing while the entry has focus |
| Down or Tab | Enter results from the entry |
| Arrows, Page Up, Page Down | Move between results and pages |
| Tab or Shift+Tab | Switch between the results and entry |
| Type again | Resume editing after navigating |
| Enter or click | Open the selected result. Nothing launches when the list is empty. |
| Escape | Let the input method handle composition, then clear search, then use normal dismissal |
| Clear icon | Return to the previous layout without closing KANT |

The global search view is temporary. Dragging, moves and layout menus are
disabled there. Search does not intercept folder-name editing, context
menus or an active drag. Queries clear on close. No history, usage counters,
file search, web providers or on-disk search index are involved.

### Matching

KANT applies the same visibility and parental-control checks as the grid.
The installed Shell search API returns pre-ranked groups. To support
configurable field ranking and custom folder names, KANT indexes selected
desktop-entry fields from the existing registry in memory. Metadata
changes invalidate records by desktop ID. Folder edits refresh the folder
list independently. App activation rechecks native visibility.

Unicode case folding, Latin accent handling and separator normalization
preserve original display names. Exact names rank above name prefixes,
whole words, word prefixes, initials and name substrings. Generic names,
keywords, executable basenames, desktop IDs, descriptions and categories
follow. Multiword matches require every token. Scores from repeated
metadata fields do not stack. Ties use locale-aware alphabetical ordering
then desktop ID. No usage frequency is recorded.

Fuzzy matching uses a bounded edit-distance band on name words beginning
with the same character. It allows one edit for lengths 3–5, two for 6–14
and three for 15–60. Shorter, longer and punctuation-sensitive tokens
skip fuzzy matching. The entry is limited to 128 characters and matching
to 12 tokens. Punctuation-only queries have no results.

### Search settings

Use `./scripts/settings KEY VALUE` during an interactive devkit session.
Reopen KANT to apply changes. Use `./scripts/settings KEY` to inspect a value.

| Key | Default | Range |
|---|---:|---|
| search-enabled | true | boolean |
| search-bar-visible | true | boolean |
| type-to-search | true | boolean |
| fuzzy-matching | true | boolean |
| abbreviation-matching | true | boolean |
| keyword-matching | true | boolean |
| description-matching | true | boolean |
| folder-matching | true | boolean |
| search-bar-width | 300 | 160–800 logical pixels |
| search-bar-height | 36 | 30–60 logical pixels |
| search-bar-opacity | 0.12 | 0.05–1 |
| search-bar-radius | 18 | 0–36 logical pixels |
| search-animation-duration | 120 | 0–600 ms, scales related fades |

The bar adapts to small viewports and shares the launcher backdrop.
Reduced motion bypasses the fades. To show the field only on demand use
`./scripts/settings search-bar-visible false`.

Run `gjs -m tests/search.js` for matcher checks and synthetic timings.
Run `./scripts/test --search` with the interactive devkit stopped for
both the matcher checks and graphical probe. The probe uses disposable
apps and a test phrase for paste in the private Shell. Logs go to
`.dev/search-unit.log` and `.dev/search-shell.log`. It records timings
and counts, with no query history.

## Organise the grid

Use a primary mouse button or touchpad click and drag. A movement of more
than 8 logical pixels picks up a tile. Touch also supports a 350 ms hold.
A short click launches as usual. Right-click opens the existing menu.
Release on a highlighted destination to place the item. Escape or release
outside a valid destination cancels. If a group preview has not appeared,
releasing directly over an app cancels grouping.

| Intent | Interaction |
|---|---|
| Reorder | Aim beside a tile. The insertion marker appears after 120 ms. |
| Create a folder | Hold an app over the central 55% of another icon for 450 ms. Release on the two-icon preview, then optionally press F2. |
| Add to a folder | Release over the highlighted folder after 450 ms. |
| Place inside a folder | Stay over the folder for 650 ms, then choose an insertion point. |
| Take a member out | Hold outside the panel for 350 ms, then choose a destination on the main grid or in another folder. |
| Move a folder | Drag it like an app. Folders cannot nest or merge. |
| Change page | Hold at a side edge for 500 ms. Allow 650 ms dwell for each further page after the slide. |
| Create a page | Continue past the last page and drop in the temporary page. Cancellation removes it. |

With the launcher focused, use **F6** on the selected app or folder to
start a keyboard move. Use arrows to choose a slot, Page Up or Page Down
to switch pages and Enter to commit. Space over another app previews a
folder. Space over a folder enters it. Backspace leaves the folder.
Escape cancels. These bindings apply only within KANT. Use the regular
folder menus for additional membership operations.

The controller in `extension/src/drag.js` handles captured Clutter events
inside the existing launcher modal grab. GNOME Shell 50's built-in DND
handler normally pushes a second modal grab. Keeping the current grab
lets the same drag continue when a folder panel is destroyed. The
`dragSettings` object holds fixed interaction constants. Each press reads
adjustable thresholds and timing values from GSettings. An operation
has one nonreactive icon, a cached set of slot positions, a temporary
focus listener and one-shot intent timers. Neighbours move by translation.
The controller records offsets on reused buttons at commit to smooth the
last part of the move. A drop animates for 180 ms and a cancellation
for 200 ms. Reduced motion bypasses those transitions.

## Folders

Right-click an application or use the Menu key or Shift+F10 on a focused
tile. Choose **Create Folder**, leave the suggested name or enter your own,
select any additional apps, then choose **Create**. The starting app is
already checked. The order of selection determines the preview order.
Folder names accept up to 128 Unicode code points. Blank names are rejected.

- Click the folder or press Enter. Scroll horizontally, use the wheel,
  click a dot or use Page Up and Page Down inside the panel.
- Click its title, use F2 or choose **Rename** from its menu. Enter saves.
  Escape cancels editing, closes a menu, closes a folder or exits KANT,
  one level at a time. Clicking outside the folder returns to the grid.
- In menus use Up, Down or Tab to move and Space or Enter to select.
  **Add Applications** on a folder supports multiple selections. Existing
  members show their folder name. **Add to Folder** on a free app offers
  the available destinations.
- Right-click a member to **Move to Another Folder** or **Remove from Folder**.
  Removing the last member removes the folder. A single app can stay grouped.
  **Dissolve Folder** asks for confirmation and returns members in order.
  These operations only change KANT's arrangement.
- The panel uses the existing background, a dim layer, a translucent card
  and a paged grid of up to 4 × 3 apps. A uniform scale and translation
  expands from the preview in 280 ms and collapses in 220 ms. Both timings
  respect reduced motion and the speed setting. Use the settings keys
  `folder-open-duration` and `folder-close-duration` to tune them.

### Layout commands

Run these from `~/Projects/KANT`. Export creates a new file and refuses
to overwrite one. Stop the interactive devkit before replacing its data.
Each replacing command requires typing `YES`. Run only the action needed.

```sh
./scripts/layout export "$HOME/KANT-layout.json"
./scripts/settings stop
./scripts/layout import "$HOME/KANT-layout.json"
```

- `./scripts/layout restore` loads the previous valid version.
- `./scripts/layout reset-keep-folders` sorts apps and folders by name, sorts
  the members and removes explicit breaks. Folder identities are retained.
- `./scripts/layout reset` dissolves every folder and sorts all apps by name.

Restart with `./scripts/dev --watch`. Name sorting in the offline utility
uses the local Gio application catalogue. KANT applies Shell visibility
filters when projecting the saved IDs. New IDs append on discovery.
Back up after a completed drop. If the file is damaged, make a separate
copy before using restore. Files contain private application IDs.

### Storage and backup

The interactive devkit maps its private XDG configuration subdirectory
`kant` to `.dev/config/kant` across launches and watch restarts.
The first edit creates `folders.json`. A standalone installation would
use `$XDG_CONFIG_HOME/kant/folders.json` (normally `~/.config/kant/folders.json`).
The version 2 JSON document contains an ordered top-level `order` array and
a `folders` array of objects with `id` (folder:UUID), `name` and ordered
`apps` desktop IDs. Missing desktop IDs remain dormant for reinstalls.
The top level and every folder have a `breaks` array of IDs that begin
explicit pages. Automatic overflow is computed from available slots.
Changing resolution does not rewrite this data. Phase 5 files gain empty
break arrays in memory. Before saving the first change KANT copies the
original to `folders.json.phase5-*`. A damaged primary falls back to a
validated previous copy or the full app list. Damaged files are archived
as `folders.json.damaged-*` before a repair. Drag saves use asynchronous
Gio replacement. An overlapping edit is rejected while a write is pending.
A failed write rolls back the draft and reports the error. Gio atomically
replaces the file on a changed edit and retains the previous version as
`folders.json~`. Keep a separate backup outside the disposable devkit tree.

```sh
cd ~/Projects/KANT
mkdir -p ~/Backups/KANT
cp -p .dev/config/kant/folders.json ~/Backups/KANT/folders-$(date +%Y%m%d-%H%M%S).json
```

To restore, stop the interactive session with `./scripts/settings stop`,
copy the chosen file back to `.dev/config/kant/folders.json` and restart.
Deleting the whole .dev directory also deletes the development arrangement.

Run `./scripts/test --folders` with the interactive devkit stopped. The
two nested sessions share only a disposable `.dev/folder-test/kant` store.
The first seeds a malformed file then creates a 17-app folder. The second
checks restoration, membership, launch, motion and 100 cycles. Logs are
`.dev/folders-seed.log` and `.dev/folders-verify.log`.

Run `./scripts/test --model` for 1,200 seeded operations in a private
temporary store plus CLI round trips. Run `./scripts/test --drag` for
two devkit sessions sharing only `.dev/drag-test/kant`. The probe calls
the live controller on real Shell actors and uses the nested virtual
keyboard for F6, navigation and cancellation. It does not inject pointer
events into the drag workflow. It includes a 100-move loop, edge navigation, folder changes,
cancellation and restart. Logs are `.dev/drag-seed.log` and
`.dev/drag-verify.log`. Keep the test window undisturbed.

## Motion controls

Run these in a second terminal while the interactive devkit is open.
Settings take effect on a fresh opening. Larger speeds shorten durations.

```sh
cd ~/Projects/KANT
./scripts/settings animation-speed 1.25
./scripts/settings opening-scale 1.08
./scripts/settings page-duration 240
./scripts/settings animations-enabled false
./scripts/settings animations-enabled true
```

GNOME's reduced-motion setting always takes priority. With motion off the
launcher, focus and pages update immediately. Pointer feedback uses opacity.
Setting an individual duration to zero also bypasses its transition.

| Key | Default | Valid range |
|---|---:|---|
| animations-enabled | true | true or false |
| animation-speed | 1.0 | 0.25–4 |
| opening-scale | 1.12 | 1–1.50 |
| closing-scale | 1.12 | 1–1.50 |
| hover-scale | 1.06 | 1–1.30 |
| press-scale | 0.94 | 0.70–1 |
| opening-duration | 250 ms | 0–1500 ms |
| closing-duration | 200 ms | 0–1500 ms |
| folder-open-duration | 280 ms | 0–1500 ms |
| folder-close-duration | 220 ms | 0–1500 ms |
| background-open-duration | 220 ms | 0–1500 ms |
| background-close-duration | 180 ms | 0–1500 ms |
| hover-duration | 120 ms | 0–1500 ms |
| press-duration | 80 ms | 0–1500 ms |
| return-duration | 150 ms | 0–1500 ms |
| page-duration | 300 ms | 0–1500 ms |
| indicator-duration | 150 ms | 0–1500 ms |

Enter durations as integers without the ms suffix. Launcher entrance and
slides use cubic ease-out. Dismissal uses cubic ease-in. In Original mode, hover, focus and
press affect only the icon. Focus has a 1.035× emphasis and a visible ring.
Activation immediately requests the app, with a 1.045× confirmation pulse.
The adaptive profile drops decorative zoom and confirmation when it
steps down, keeping focus, hover, press and paging available.

Smooth scroll movement controls the strip directly. A quarter-page
displacement commits the gesture. A fast flick can commit from 10%.
Native finish flags settle the gesture, with one 105 ms inactivity timeout
for devices that omit them. Discrete wheel steps ignore emulated duplicates.

## Glass controls

Open a second terminal in the repository while one interactive devkit is
running. These commands target its private GSettings keyfile. Close KANT
and open it again to see a change. Settings persist in the ignored development keyfile.

```sh
cd ~/Projects/KANT
./scripts/settings                         # list values
./scripts/settings blur-mode wallpaper
./scripts/settings blur-mode live
./scripts/settings blur-mode cached
./scripts/settings blur-mode auto           # follow the profile
./scripts/settings performance-profile adaptive
./scripts/settings adaptive-enabled true
./scripts/settings blur-enabled true        # false for a plain tint
./scripts/settings blur-radius 32           # 0 to 100 logical pixels
./scripts/settings snapshot-scale half      # half or native
./scripts/settings brightness 0.85          # 0.10 to 1
./scripts/settings tint-color '#000000'
./scripts/settings tint-opacity 0.15        # 0 to 1
```

Use `./scripts/settings stop` from the second terminal to stop this
interactive session. The script refuses to guess when multiple sessions exist.

| Profile | Initial mode in auto | Behaviour |
|---|---|---|
| efficiency | wallpaper | The desktop background manager follows the active wallpaper and colour scheme. |
| balanced | cached | One frozen monitor texture per opening. |
| quality | live | The compositor blurs the changing desktop behind the launcher. |
| adaptive | cached | Starts with a frozen background and reduces work after sustained slow openings. |

Manual modes take priority. Adaptive samples stage paint timestamps only
during an animated opening. If at least half the sampled intervals exceed
27 ms for three consecutive measured openings, the next opening uses
wallpaper. Three further slow openings switch to a plain tint. There is
no automatic upgrade until the extension is re-enabled. Turning adaptation
off uses cached mode under the adaptive profile. Selecting a fixed mode
bypasses sampling. Blur off and the last fallback use at least 58% tint
to keep labels legible over unblurred content.

## Architecture

- `extension/extension.js` adds the panel button and owns one launcher.
  `metadata.json` declares Shell 50, revision 10 and version 1.0.0.
  `stylesheet.css` defines the text and interaction states.
- `extension/src/searchIndex.js` isolates matching and ranking from
  graphical code. `search.js` owns the native entry, input routing and
  restoration. `appGrid.js` reuses a page of tiles as the query changes.
  `tests/search.js` covers matching and `tests/probe/search.js` exercises
  the live Shell.
- `extension/src/arrangement.js` applies moves to a draft and projects logical
  page boundaries. `drag.js` owns pickup, placement and cleanup.
  `dragVisuals.js` computes slot geometry, previews and drop transforms.
  `scripts/layout` and `scripts/layout.js` manage offline layouts.
- `extension/src/folders.js` validates, stores and resolves folder membership.
  `folderMenu.js` provides native menus, selection and confirmation.
  `folderPanel.js` owns the temporary panel, title editor and transitions.
  `tests/probe/folders.js` exercises them inside the devkit.
- `extension/src/launcher.js` owns the modal grab, current monitor,
  backdrop, input routing, native fades and teardown. Shell's easing
  helpers respect reduced motion. The backdrop can be replaced separately.
- `extension/src/motion.js` resolves timing and scale settings at open
  and coordinates independent foreground and glass transitions. A generation
  counter prevents stale completions from taking down a reopened launcher.
  The launcher moves between CLOSED, OPENING, OPEN and CLOSING. Reversals
  reuse the same grab and glass. Entering and leaving use the actual current
  values, with duration proportional to the opacity distance remaining.
- `extension/src/background.js` places a separate surface and tint below
  every grid actor. Cached mode calls Clutter Stage.paint_to_content on
  the monitor rectangle before showing the overlay, with cursors excluded.
  The actor holds compositor content in memory only. By default the stage
  renders directly at half the native width and height. No intermediate
  full-size copy or separate resize pass is needed. Cached and wallpaper
  sources use Shell.BlurEffect ACTOR. Live uses BACKGROUND. The compositor
  controls internal blur scaling. GNOME 50.1 exposes no saturation or
  rendering quality property on this effect. KANT fades opacity over
  220 ms in and 180 ms out for the glass layer. It releases content, effects and background
  managers on close. Capture or effect setup failures fall back to
  wallpaper and then tint.
- `extension/src/settings.js` resolves the profile and tracks adaptive
  performance. `extension/schemas/` contains the schema. The devkit
  compiles it locally before starting the Shell.
- `extension/src/appRegistry.js` queries Shell.AppSystem and filters
  desktop entries using Gio and Shell's parental controls. It listens for
  installation and filter changes, invalidating the cached list while closed.
  Only entries visible to the nested Shell are included. System desktop
  directories remain available, while host per-user application data may
  be absent because development uses a private XDG data directory.
- `extension/src/layout.js` contains grid dimensions in logical pixels.
  It accounts for theme scaling and measured text height. The target at
  1920×1080 and 1× is seven columns by five rows with 96-pixel icons.
- `extension/src/appGrid.js` builds the current page and a bounded strip
  of indicators, using themed St icons and single-line ellipsized labels.
  A translated strip holds visible pages under a clipped foreground. The
  indicator buttons are siblings of the strip. An incoming page is built
  on demand. One hidden neighbour can be reused after a slide. Closing
  keeps only the selected page. Monitor and theme listeners
  are connected only during use. There is no extension polling loop.

## Isolation and requirements

The Python supervisor in `scripts/session.py` starts `dbus-run-session`
in a new process group. A short shell wrapper records the private bus
address and immediately replaces itself with `gnome-shell --devkit --wayland`.
An isolated GSettings keyfile and private XDG config, cache, state, data
and runtime paths live under ignored `.dev/`. Source directories are linked
only inside that private data tree. Each restart gets a fresh runtime
directory. The supervisor targets its own child processes only.

On systems missing GNOME's default background files the development
launcher seeds its private light and dark wallpaper settings with Ubuntu
stock images if available. Host wallpaper settings remain untouched.

Desktop capture requires an active logind session, Shell screencast
permission and an unrestricted save-to-disk policy. KANT relies on Mutter
for protected surface handling. Workspace, monitor, scale, lock, sleep,
capture policy and session transitions dismiss the launcher immediately.
Reopen after the change for a fresh background on the new geometry.

The devkit uses host Wayland and PipeWire. It runs with your user's file
access, so launching a real application can still access user data.
The test app only creates a marker inside the disposable test directory.
System portal, authentication, XKB and Mesa warnings can occur under devkit.
Check that the host Wayland and PipeWire sockets exist if startup fails.

Development requires GNOME Shell 50, Mutter devkit, GJS, D-Bus, gsettings,
glib-compile-schemas, Bash, tee and system Python 3 with PyGObject (Gio, GLib and GLibUnix).
Only the files in extension/ belong to the runtime extension.

## Motion benchmark

Stop the interactive session before testing. Run these from the repository.

```sh
KANT_MOTION_ONLY=1 ./scripts/test
KANT_MOTION_ONLY=1 KANT_MOTION_QUICK=1 ./scripts/test
```

The first command runs the interaction checks, 50 reversal sequences,
100 complete cached-background cycles and 100 page slides. The quick
command skips the two long loops. Run `./scripts/test` separately for
the regular integration and background regression suite.

The motion probe times stage after-paint signals during active transitions.
First paint starts at the programmatic command. The 95th percentile
uses the nearest rank. Intervals above 25 ms indicate slow paints, without
claiming a count of missed hardware presentations. CPU samples include
the probe and waits between actions. VmHWM is process-wide peak RSS.
The counters and measurement callbacks are confined to the test extension.

## Test methodology

The helper in tests/probe/ starts alone, samples the nested Shell, then
enables KANT. The test directory contains 40 disposable desktop files,
including a NoDisplay entry and intentionally unavailable icons. The probe
uses virtual keyboard and pointer input, virtual wheel and touchpad events
and several layout inputs. It exercises 50 open/close cycles before the
layout stress tests. It also checks dynamic registry updates and, when
available, enables Ubuntu Dock inside the nested session for a smoke test.
Its trash icon is disabled there because the local GIO backend lacks trash support.

The probe reads Linux process counters and smaps_rollup for this nested
Shell only. PSS divides shared pages among processes. RSS counts all
resident pages. CPU percentages are relative to one core. Samples include
Shell activity, compositor caches, the test helper and garbage collection.
Compare enabled and disabled samples within a run. These observations
cannot establish a precise extension allocation or frame rate.

For manual validation resize the devkit, change scaling in an isolated test
display, use a physical touchpad and switch to an already running application.
Shell.App.activate() accepts a launch request without returning an application
readiness result. KANT reports synchronous errors and closes on acceptance.

### Background comparison

Run `KANT_GLASS_ONLY=1 ./scripts/test` for a shorter background check.
The complete test includes this comparison. The probe renders a two-colour
test scene behind KANT and changes one side 15 times at 100 ms intervals.
Native colour samples check live updates, wallpaper exclusion and frozen
content through close and reopen. Reported CPU is for this moving scene.
Transition timing measures the request to the final opacity or hide event.
Stage paint intervals are a proxy for animation cadence, not display timing.
DRM memory is the sum of resident system memory for distinct i915 clients
visible in the Shell's fdinfo. It can overlap PSS and includes driver caches.
The test feeds synthetic slow intervals to the adaptive logic separately
from real transition measurements. It simulates a capture restriction
only in the private keyfile. Physical lock/suspend, protected video,
monitor hotplug and fractional scaling still need hardware verification.

### Phase 3 reference run

GNOME Shell 50.1 devkit, 1366×690, Intel i915, 105 visible entries
including 39 fixtures. The full suite passed. These are individual
whole-Shell observations with a moving test scene after layout stress.

| Mode | PSS MiB | DRM resident MiB | CPU % | Open / close ms | Mean paint interval in / out ms |
|---|---:|---:|---:|---:|---:|
| Tint only | 130.64 | 146.28 | 3.97 | 235.5 / 166.5 | 21.2 / 20.0 |
| Wallpaper | 130.76 | 148.12 | 9.25 | 230.3 / 179.4 | 23.4 / 22.4 |
| Cached, 683×345 | 130.79 | 148.39 | 4.64 | 236.5 / 167.7 | 19.4 / 28.0 |
| Live | 130.54 | 163.27 | 5.95 | 237.6 / 168.6 | 24.3 / 24.1 |

The separate initial baseline was 117.68 MiB PSS disabled and 117.66 MiB
enabled before opening. First open measured 125.21 MiB. After closing,
PSS went from 125.25 to 125.01 MiB over 50 cached cycles. Five-second
idle samples were 1.60% disabled, 0.80% enabled cold and 0.20% warm.
DRM resident memory was 140.21 MiB before the cycles and 150.75 MiB after.
After the later display, app, colour scheme and Dock tests, the immediate
post-disable sample was 164.94 MiB PSS and 241.19 MiB DRM. This run did
not establish the source or lifetime of that higher allocation. Do not
interpret the figures as a leak test for every mode or a GPU busy percentage.

### Phase 4 motion reference run

GNOME Shell 50.1 devkit, Intel i915, cached background, default speed.
Each row represents 100 completed actions. All timing columns use ms.

| Action | Configured | Completion | First paint | Mean interval | P95 interval | Intervals over 25 ms |
|---|---:|---:|---:|---:|---:|---:|
| Open | 250 | 283.77 | 21.59 | 20.21 | 25.53 | 100 / 1297 |
| Close | 200 | 216.04 | 8.22 | 19.05 | 25.26 | 57 / 1091 |
| Page | 300 | 331.01 | 23.66 | 20.27 | 28.12 | 161 / 1516 |

The test checked 50 close/reopen interruptions with one modal grab and
one background source. It found no residual scale, translation or opacity
transitions after the long loops. PSS before the cycle loop was 140.27 MiB,
then 136.96 MiB after 100 cycles and 138.11 MiB after the slides and final
close. Peak Shell RSS was 270.06 MiB. The CPU samples were 3.40% during a
five-second closed interval after the reversals, 26.62% during repeated
open/close and 40.68% during paging, each relative to one core. Whole-Shell
DRM resident memory was 156.55 MiB before and 152.48 MiB after the loops.
These figures do not measure display latency or GPU utilisation.

### Phase 5 folder reference run

Ubuntu 26.04.1, GNOME Shell 50.1 devkit. The folder probe first checked
the available app IDs, then exercised two nested sessions. In the second
session the five-second CPU samples were 1.40% disabled and 0.80% enabled
cold. Corresponding PSS was 113.39 and 111.48 MiB. These measurements
include startup noise and do not establish a negative extension cost.

| Nested Shell sample | PSS (MiB) | RSS (MiB) | DRM resident (MiB) |
|---|---:|---:|---:|
| Launcher visible before loop | 140.62 | 252.75 | 155.32 |
| First folder open | 140.66 | 252.79 | 162.09 |
| After 20 closes | 140.85 | 252.84 | 162.27 |
| After 60 closes | 140.41 | 252.34 | 164.43 |
| After 100 closes | 139.94 | 251.87 | 165.23 |

With the launcher kept open in cached mode, 100 folder cycles averaged
39.33% of one CPU core. Stage paint intervals during panel opacity
transitions averaged 23.01 ms with a 34.30 ms 95th percentile. Phase 4
measured launcher transitions, so the workloads differ. Both show uneven
frame delivery. The nested Shell retained more DRM memory at the end of
this run. These counters include shared graphics caches and cannot
isolate a GPU leak or establish GPU utilisation.

All 100 closes restored three launcher root children and one KANT modal
grab. No folder panel, pending scroll timer or main page translation
transition remained. The 3,271-byte test arrangement was unchanged
throughout the loop. The final launcher close restored the baseline grab
count. No repeated PSS growth was evident in this sample.

### Phase 6 drag reference run

Ubuntu 26.04.1, GNOME Shell 50.1 devkit, 1366 × 690. The integration
probe measured whole-Shell PSS of 113.76 MiB disabled, 114.25 MiB cold
and 120.08 MiB after 50 launcher cycles. The corresponding five-second
CPU samples were 1.60%, 0.00% and 0.20% of one core. These are short
samples with compositor, test and cache activity included.

| Drag probe | PSS (MiB) | RSS (MiB) | Resident DRM (MiB) |
|---|---:|---:|---:|
| Before the loop | 127.25 | 237.77 | 156.39 |
| First pickup | 127.31 | 237.82 | 156.39 |
| After 20 moves | 131.42 | 241.99 | 147.05 |
| After 60 moves | 130.09 | 240.61 | 146.05 |
| After 100 moves | 130.59 | 240.98 | 146.05 |

The 100-move loop used 37.41% of one core. Mean stage paint interval was
17.51 ms and p95 was 39.35 ms during active operations. A first run with
synchronous persistence measured 21.76 ms mean and 69.19 ms p95.
Phase 5 measured 23.01 ms mean, 34.30 ms p95 and 39.33% CPU for a
different workload of opening and closing folders. Paint intervals include
gaps between transitions. They do not establish input latency or steady
60 FPS. PSS increased 3.34 MiB overall and stayed below its 20-move sample
for the remaining checkpoints. Longer physical-device sessions are needed
to assess sustained memory use, touchscreen handling and frame pacing.

### Phase 7 search reference run

On GNOME Shell 50.1 the matcher passed 49 fixture checks. Timings below
are medians in milliseconds after warm-up. The installed set
excludes all disposable probe apps. The synthetic set uses generated metadata.

| Apps | Normal | Fuzzy |
|---|---:|---:|
| 66 installed | 0.034 | 0.039 |
| 100 synthetic | 0.049 | 0.072 |
| 250 synthetic | 0.138 | 0.156 |
| 500 synthetic | 0.280 | 0.299 |
| 1,000 synthetic | 0.464 | 0.583 |
| 2,000 synthetic | 1.306 | 1.449 |

The ordinary integration run measured 113.90 MiB whole-Shell PSS disabled,
114.70 MiB cold and 122.25 MiB warm after 50 launcher cycles. Phase 6
measured 113.76, 114.25 and 120.08 MiB respectively. Warm five-second CPU
samples were 0.60% and 0.20% of a core respectively. Short samples include
other Shell and compositor work. No persistent search index is written.

The final devkit search probe used 40 ordinary queries and 100 rapid
search, refine and clear cycles. Median/p95 query-to-next-stage-paint
times were 19.65/28.69 ms for installed-app queries and 43.18/51.72 ms
for the full-page fixture workload with missing icons. Paint timestamps
exclude physical input and display latency. Earlier full-page runs
exceeded 65 ms median. The 50 ms target is workload-dependent.

The full-page loop used 55.05% of one core. Whole-Shell PSS was 145.93 MiB
before, 146.53 MiB halfway and 143.12 MiB after. The index for 66 apps
serialized to 43,802 bytes. The probe estimated 139.8 KiB private dirty
memory per additional index from 60 copies after warm-up and garbage
collection. This is an allocator-level estimate. The production extension
never creates these benchmark copies.

Sixteen synthetic geometry checks covered 1×, 1.25×, 1.5× and 2×.
Physical fractional scaling and interactive composition with different
input methods still require manual validation.

### Phase 8 reference run

Ubuntu 26.04.1, GNOME Shell 50.1, nested Wayland, December 27.
These are whole-Shell measurements from `./scripts/test --integration`.
CPU uses process tick deltas over about five seconds on one core.

| Sample | PSS MiB | RSS MiB | Resident DRM MiB | CPU % |
|---|---:|---:|---:|---:|
| Disabled | 130.62 | 229.34 | 154.16 | 1.80 |
| Enabled before opening | 134.42 | 233.98 | 117.48 | 3.33 |
| First open | 146.76 | 245.45 | 146.93 | — |
| Closed after 100 toggles | 146.29 | 245.33 | 154.04 | 0.00 |
| Open and stationary | 146.50 | 245.29 | 153.61 | 0.00 |

PSS above the disabled baseline was 3.80 MiB cold, 15.67 MiB warm
and 15.88 MiB open. Phase 7 recorded 0.80 MiB cold and 8.35 MiB
warm with 0.60% warm CPU. Phase 8 also exercises desktop entry
launches, favorites, Activities, search, folders and drag. Differences
include Shell caches and run-to-run variation. The warm sample exceeded
the preferred 10 MiB idle budget. PSS at toggles 25/50/75/100 was
146.38/146.00/146.60/146.23 MiB. The CPU counter did not advance
during the two final samples. Resident graphics memory does not measure
GPU activity. Neither continuous GPU idle nor DEB size was verified.
