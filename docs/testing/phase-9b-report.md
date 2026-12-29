# Phase 9B • Frosted application icons

## Using the two styles

Start the isolated development desktop from a Wayland terminal.

```sh
cd ~/Projects/KANT && ./scripts/dev --watch
```

In a second terminal run the following when the private desktop is ready.

```sh
cd ~/Projects/KANT
./bin/kant prefs
```

Choose **Appearance → Application icons → Icon Style → Original** or **Frosted**.
The existing Appearance page previously displayed the shorter name Style.
The single new GSettings string `icon-style` defaults to `original`. Changes
use KANT's existing live layout refresh and persist in the development
profile. The preferences command dismisses the modal launcher. Use
`./bin/kant open` to see the result. With the launcher open, use
`./scripts/settings icon-style frosted` and `./scripts/settings icon-style original`
to compare in place. Ctrl+C in the first terminal ends the session.
Rerun the first command for a fresh session. Watch mode includes the new
icon directory.

## Scope and recovery

The starting point was a clean local checkout at `8d7f5d2`. The local
restore files are `.dev/i9/start.bundle` (Git history), `.dev/i9/config.tgz`
and `.dev/i9/sums`. Keep these private. The original grid capture is in
`.dev/i9/base/.dev/perf-WhoGdC/.dev/grid.png`. No installation, host
theme change, system icon edits, Dock changes or LaunchOS access are
needed. The development captures and benchmarks use disposable settings,
layouts and fixture applications. No Debian package was built.

Original still uses the installed Gio.Icon through St.Icon with the executable
fallback. The old button feedback and clipping remain on this path. Frosted
uses the same icon lookup input for the grid, search results, open folder
applications and drag previews. Folder containers and miniature previews
retain their previous rendering. Labels stay in the tile's vertical box.
The icon layers are nonreactive. Full-size Frosted app buttons allow the
shadow to paint outside the tile while preserving its allocation.

## Rendering and invalidation

1. Resolve the installed Gio.Icon with St.IconTheme at 192 logical pixels
   and the Shell scale. Load asynchronously with up to three in flight.
   A missing icon gets a generic executable fallback.
2. Bilinearly sample a 28 × 28 analysis image. Keep alpha strictly above
   100. RGB inputs use the whole source. Empty bounds produce no face or
   shadow. Map the inclusive extrema back through the source width and
   height independently using the exclusive far edge. Use fractional
   bounds for a single bilinear transform of the original. Centre the crop
   with its longer side at 122/160 of the final square. A 70 px icon has a
   theoretical 53.375 px span. Internal transparency reveals the material.
   Sparse details below the sampling threshold can disappear.
3. Rasterise at the allocated physical size. The 160-unit design has a
   158-unit fill inset by one unit with radius 36. The premultiplied RGBA
   gradient runs from (0,0) to (28,160), from (236,247,255,142) to
   (210,229,255,52). The antialiased outer radius is 23% with a one
   logical pixel inward white rim at alpha 85. The rim and centred artwork
   do not overlap, so the shared base includes the rim. Composite source
   colours over the base and upload once as Cogl RGBA_8888_PRE through
   St.ImageContent. There is no extra backdrop filter on each tile.
4. A per-launcher Frosted store keys completed faces by serialised icon
   identity (hash fallback), physical size and scale, which also determine
   logical size. Changing size or scale selects a separate entry. Theme
   changes invalidate the generation. Monitored local Gio.FileIcon changes
   evict that entry. Virtual or unmonitorable files can require cache
   expiry or a theme refresh. Returning to Original destroys the store.
5. Mapped actors share jobs and textures. The least recently used faces
   are evicted over 64 entries or 6 MiB of raw pixels. Three size/scale
   bases with shadow sets can be retained separately. These limits exclude
   live actor references, native decoder caches, compositor and driver
   allocations. When the last view unmaps, pending jobs are cancelled,
   faces are trimmed to 2 MiB and a single timer expires the cache after
   about eight seconds. Reopening cancels the timer. Disable disconnects
   the theme signal, cancels jobs, file watches and timers, and releases
   the store. KANT writes no generated icon files.

## Motion and shadow

The face and a separate shadow layer share a centred transform. The native
actor uses cached masks so there is no per-frame pixel processing or
per-icon framebuffer. Each mask uses distance to the outer rounded square
with a smoothstep falloff over ±0.8 times the reference blur radius.
The normal, hover and press states use the following proportions of width S.

| State | RGBA | Blur/S | Y/S |
|---|---|---:|---:|
| Normal | 5,10,20,82 | 0.16 | 0.048 |
| Hover | 5,11,24,112 | 0.25 | 0.098 |
| Press | 5,10,20,82 | 0.09 | 0.017 |

Clutter crossfades masks and eases Y over 165 ms, opacity over 130 ms
and press shadow changes over 70 ms. RGB follows the mask crossfade.
Horizontal translation is −0.43 logical px per degree of horizontal lean.
The masks approximate the reference blur and can differ mid-transition.

Motion events use the unchanged button coordinates relative to the
allocated icon origin. Each axis spans seven degrees, clamped at ±3.5°.
X controls Y rotation and inverted Y controls X rotation, with a 105 ms
cubic ease. Hover defaults to 1.03 over 155 ms unless the user set hover
scale. Press uses 0.94 over 75 ms. The launch pulse uses two sine segments
peaking at 1.07 after dispatch. Closing can cut the pulse short. Existing
animation speed and reduced motion apply. Drag pickup, menus, page changes
and unmapping clear transient feedback. The grouping highlight uses 1.12
when effects are enabled. F6 starts a drag directly. There is no independent
edit mode or idle wiggle.

## Visual evidence

The following are local test captures under the ignored QA directory.
They are outside the runtime payload and will disappear if that directory
is cleared.

[Original](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/original.png) ·
[Frosted](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/frosted.png) ·
[Hover](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/hover.png) ·
[Press](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/pressed.png) ·
[Second page](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/page-two.png) ·
[70 px blue](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/blue.png) ·
[Dark](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/dark.png) ·
[Bright](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/bright.png) ·
[Neutral](../../.dev/qa-V1qzBl/.dev/perf-Qa3lMd/.dev/neutral.png)

The normal 1366 × 768 capture keeps the existing 7 × 5 grid with 65 px
icons, labels and the private session background. A disposable four-row
layout allowed a 70 px comparison. The supplied 1146 × 399 crop has a
different background, application set and no captions. Six corresponding
apps were compared at their actual 70 px size. The test estimates the
reference background along each row and estimates native transmission
from bright and dark captures. These are **estimated mean absolute RGB
errors** in 8-bit levels. Bands include corners and the art region also
includes some glass. They are not isolated measurements of each layer.

| Application | Glass band | Outer 2 px | Sides outside | Centre |
|---|---:|---:|---:|---:|
| App Center | 2.20 | 4.91 | 1.02 | 5.46 |
| EasyTAG | 2.40 | 6.18 | 0.72 | 8.54 |
| Chrome | 2.52 | 8.39 | 1.02 | 8.59 |
| Color Picker | 3.78 | 9.91 | 2.51 | 7.01 |
| Firmware Updater | 2.49 | 9.39 | 1.44 | 4.97 |
| Gwenview | 5.87 | 9.68 | 5.08 | 4.00 |

The exterior calibration favoured a falloff multiplier of 0.8 among
0.7, 0.8, 0.9 and 1.0. Rim coverage and artwork edges differ most on
several samples. Theme versions, rasterisation and unknown wallpaper
contribute uncertainty. The still image provides no timing reference.
Exact Qt shadow blur and SmoothedAnimation interpolation are unavailable
in this native implementation. Foreground review remains necessary for
physical pointer feel, real monitor scaling, high-refresh pacing, edge
clipping and visual approval.

## Reproduction and checks

Run from the checkout with no other QA sessions active.

```sh
./scripts/qa validate recovery matrix material model
KANT_FROSTED=1 KANT_FOLDER_QUICK=1 ./scripts/qa folders icons search drag
./scripts/qa preferences capture
./scripts/qa samples mixed
KANT_FROSTED=1 ./scripts/qa samples mixed
./scripts/stage
```

The icon probe switches styles itself. For a fresh reference comparison
supply the original 1146 × 399 PNG and the directory containing icons.log
and the .dev capture directory. The match list uses coordinates specific
to that screenshot. Missing applications are skipped.

```sh
gjs -m tests/icon-compare.js "$reference" "$run"
```

* The icon probe verified identical tile and caption geometry/text on
  live switch, 35 resolved front-page icons, hover scale 1.03 and rotations
  of 2.1° on both axes, press scale 0.94, drag texture identity, reset on
  cancellation and menu open, page changes, search, open folder, reduced
  motion, isolated theme changes and local SVG replacement.
* It changed size five times, switched styles repeatedly, checked the
  empty cache after 9.8 seconds, interrupted 15 confirmation animations
  with close and reopen, and verified cleanup on disable. This checks
  owned resources and cannot exclude all native leaks.
* The private folder probe verified persistence across restart and launch
  through a marker application. Quick mode did two repeated folder cycles.
  An earlier run stopped at the creation picker. Added diagnostics recorded
  a catalogue change in the passing retry. The existing guarded retry
  required unchanged data, no pending write, no menu and a retained grab.
  The test assertions remain intact.
* Search passed 100 cycles and Enter and pointer activation of fixtures.
  Drag passed 100 moves, grouping, extraction, page changes, cancellation,
  restart, F6 keyboard handling and disable during drag. These probes used
  virtual devices inside Mutter. No physical pointer or host focus was used.

## Runtime footprint

The original staging tree contained 38 files and 30 JS modules. The new
one contains 41 files and 33 modules. Measurements from the staging script
exclude documentation, QA, Git, restores and test screenshots.

| Bytes | Original checkout | Phase 9B | Increase |
|---|---:|---:|---:|
| Staged payload | 216,613 | 238,839 | 22,226 |
| Filesystem allocation | 380,928 | 409,600 | 28,672 |
| Compressed tar.xz | 48,732 | 53,432 | 4,700 |

The on-disk cost is the same for either selection. The test recorded
591,500 bytes for 35 cached 65 px faces, exactly 35 × 65 × 65 × 4.
This count omits masks and native allocations. No new runtime service
or dependency was added.

## File inventory

New tracked files

- `extension/src/icons/material.js`, `extension/src/icons/textures.js`, `extension/src/icons/frosted.js`
- `tests/material.js`, `tests/icons.js`, `tests/icon-compare.js`
- `docs/testing/phase-9b-report.md`

Modified tracked files

- `README.md`, `SETTINGS.md`
- `extension/schemas/org.gnome.shell.extensions.kant.gschema.xml`
- `extension/src/appGrid.js`, `extension/src/drag.js`, `extension/src/dragVisuals.js`
- `extension/src/folderPanel.js`, `extension/src/launcher.js`, `extension/src/motion.js`
- `extension/src/preferences/catalog.js`, `extension/src/preferences/window.js`
- `scripts/performance`, `scripts/qa`, `scripts/session.py`, `scripts/settings-reference.js`
- `tests/capture.js`, `tests/performance.js`, `tests/probe/extension.js`, `tests/probe/folders.js`

Local generated files include the schema cache, private backups and test
outputs under .dev. The reference image and rendered captures are excluded
from Git and the runtime.

## Headless performance

Ubuntu 26.04.1, GNOME Shell 50.1, Core i5-4570, Intel HD 4600 (i915),
8 GB RAM, private 1366 × 768 virtual monitor. Original is the pre-change
checkout. Frosted includes the new implementation and setting. These
were separate series on the same host, so background load and shared
memory can affect differences. Each value below is a median across five
runs. PSS is the Shell process change against its disabled reading in
the same run. CPU is whole Shell usage as a percentage of one core.
DRM is total resident graphics memory for the process in MiB. The driver
did not provide usable engine counters, so GPU utilisation is unknown.

| Operation | Original ΔPSS | Frosted ΔPSS | Original CPU % | Frosted CPU % | Original DRM | Frosted DRM |
|---|---:|---:|---:|---:|---:|---:|
| Before first open | -1.96 | -1.67 | 0.38 | 0.38 | 87.85 | 87.81 |
| First open | 0.92 | 6.45 | 41.52 | 73.13 | 110.26 | 113.50 |
| Closed after first open | 1.07 | 6.87 | 0.07 | 0.33 | 110.26 | 113.50 |
| Page change | 11.33 | 22.25 | 65.76 | 113.17 | 135.54 | 136.18 |
| Search | 11.67 | 23.73 | 14.30 | 26.54 | 130.41 | 126.52 |
| Folder | 13.16 | 27.91 | 26.91 | 49.43 | 121.93 | 123.96 |
| Drag | 13.89 | 28.62 | 11.91 | 27.70 | 117.63 | 121.65 |
| Reopen | 14.77 | 31.07 | 20.97 | 43.92 | 116.81 | 119.97 |
| Closed 1.2 s after mixed use | 17.03 | 32.09 | 0.83 | 13.18 | 122.54 | 126.14 |

| Metric | Original | Frosted |
|---|---:|---:|
| Peak sampled ΔPSS, MiB | 17.19 | 33.70 |
| Open to first paint, ms | 101.71 | 109.27 |
| Reopen to first paint, ms | 10.78 | 45.91 |
| Mean paint interval, ms | 17.12 | 18.20 |
| p95 interval, ms | 22.75 | 25.35 |
| p99 interval, ms | 37.38 | 64.32 |
| Estimated missed 60 Hz intervals | 48 | 100 |
| Measured intervals | 935 | 886 |

Paint intervals pool the first 300 ms after initial paint for transitions
in the five runs. First paint can precede asynchronous icon completion.
The 60 Hz estimate does not measure presentation on a physical monitor.

| Single 60 s closed windows | ΔPSS at end, MiB | CPU % | Stage paints |
|---|---:|---:|---:|
| Original, first close | 8.05 | 0.067 | 1 |
| Original, mixed use | 11.55 | 0.500 | 1 |
| Frosted, first close | 15.91 | 0.117 | 1 |
| Frosted, mixed use | 23.22 | 0.432 | 1 |

These 60 s windows have one sample per style and scenario. Four of the
five warm readings in the median table are short (3 s) and precede
expiry. The 1.2 s settled window includes transient work. The longer
windows show little CPU use and no continuous repainting. Neither style
met the preferred idle memory target after mixed use. The Frosted peak
sample stayed below the active budget, though sampling can miss spikes.
The icon probe confirmed zero owned cache entries after expiry. Shell
and allocator memory can stay resident. PSS alone cannot establish why.
Negative deltas reflect variability in the baseline.

The five-run series took place several hours apart. In the consecutive
mixed runs, median reopen CPU for five opens was 35.05% Original and
44.38% Frosted. Median time to first paint was 29.75 and 48.75 ms.
This shows how much the baseline can move. The extra work is visible
in both comparisons. The headless results do not establish sustained
refresh-rate animation on real hardware.

A separate synthetic GJS check of 35 compositions of one opaque 192 px
source with the shared material ready measured 34.47 → 14.90 ms at
65 px and 54.77 → 20.94 ms at 96 px after hoisting pixel stride and
channel reads. These are the fourth sorted readings of six batches.
They exclude decoding, stage painting and texture upload.

Local performance evidence is in `.dev/i9/base/.dev/perf-2iOvVp` and
`.dev/i9/final/.dev/perf-6dD7wq` for the series and
`.dev/i9/base/.dev/perf-6Qk5Ij` and `.dev/i9/final/.dev/perf-gwV8B2`
for the mixed runs. All twelve logs contain a PASS marker.

## Final validation

The tests in `.dev/qa-V1qzBl` passed icons, folders, search and drag.
The runner was interrupted during preferences. After verifying its
private path and headless command line, only the abandoned private Shell
was stopped. A clean run in `.dev/qa-p06EAg` passed all seven selected
cases.

- Validation parsed 57 GJS modules and checked scripts, schema and assets.
  Recovery verified 130 settings. The model passed 10,000 operations,
  reload, import, export, restore and invalid input rejection.
- Material tests passed 12 fixtures, 45 size/scale combinations and 135
  masks. The sizes were 32, 48, 64, 70, 80, 96, 128, 160 and 192 px with
  scale factors 1, 1.25, 1.5, 1.75 and 2. Grid geometry passed 300 cases.
  Synthetic scale factors do not exercise real monitor switching.
- Preferences passed normal, high contrast and shared keyfile checks,
  130 controls and resets, and 50 open/close cycles. The preferences
  service exited. Original capture passed. GdkPixbuf comparison of seven
  Original scenes against the pre-change captures gave mean absolute
  differences from 0 to 0.0153 per RGBA channel on a 0–255 scale, with a
  maximum individual difference of 13. Wallpaper mode matched exactly.
  Other scenes were close, with no claim of pixel identity.
- No KANT exceptions, criticals or Clutter warnings appeared in the final
  probe logs. Private session logs include environment warnings about
  portals, display features and service shutdown. The original config
  checksum and local Git bundle verified. No test Shell remained.

This was targeted Phase 9B validation. The full endurance suite, real
desktop interaction and a physical GPU utilisation test remain outside
these measurements.

## Visible Devkit follow-up • 29 December 2026

With permission, one disposable GNOME 50 Wayland Devkit ran the Frosted
style at 1366 × 690. The test reused the interaction code in tests/icons.js
in the disposable copy, with a Clutter virtual pointer on the nested seat.
The ordinary development settings checksum still matched after the run.

The first page showed 28 icons at 79 px. Off-centre hover reached 1.03
scale and 2.08° on both axes. Press reached 0.94 with zero tilt. Drag
reused the face texture. Cancellation restored scale, tilt and brightness.
Rapid motion was followed by opening a context menu through the launcher
and checking reset. Page two and the return to page one resolved all
icons. Tile and caption geometry matched after returning. The probe logged
PASS with no GJS errors, criticals or Clutter warnings during these checks.

Local [hover](../../.dev/manual-iEotFY/.dev/hover.png),
[press](../../.dev/manual-iEotFY/.dev/pressed.png),
[drag](../../.dev/manual-iEotFY/.dev/drag.png) and
[return](../../.dev/manual-iEotFY/.dev/return.png) captures show the
existing tile highlight, focus outline, dimmed drag source and restored
grid. The 79 px rendering follows the automatic grid size. No 70 px
override was applied. Physical input latency, touchpad behaviour, human
visual acceptance and mixed-DPI switching remain unverified.
