# KANT Phase 10B performance report

28 December 2026 · GNOME Shell 50 · isolated Wayland devkit

## Outcome

After one launch, the median additional proportional memory of the closed
launcher fell from 3.30 to 3.13 MiB. Reopening reached the next paint
17.4% sooner and search 9.4% sooner. The first launch took 7.75 ms longer
to reach a paint even though synchronous launch work fell by 3.74 ms.
Synchronous search work increased by 0.67 ms. Opening and reopening used
slightly more CPU. Blur and slide tail intervals worsened. Overall mean
and tail intervals improved, but 17.48 ms on average and 33.05 ms at
p99 fall short of consistent 60 Hz delivery.

The simple closed case met the 5 MB stretch goal. After a more demanding
mix of modes, navigation, search and edits the median closed delta was
21.62 MiB at the short checkpoint. A separate 60 s follow-up
found 15.51 MiB before and 14.28 MiB after. The idle target of 10 MB
was **missed after mixed use**. This extra pair is diagnostic only.
The median sampled peak delta of 22.65 MiB was within the launcher's
30 MB stretch goal in this series. This excludes the separate preferences
service, which by itself used about 65.54 MiB PSS while open. A combined
50 MB budget including the GTK host was not demonstrated.

One stage paint in each minute-long disabled and warm sample gives no
evidence of continuous redraw while closed. The whole Shell averaged
0.10% of one CPU core when warm. No permanent background process was
added. GPU utilization and actual display drops were unavailable.

## Before and after

Cold means enabled before opening. First means open for the first time.
Warm means closed after first use. CPU values are percentages of a core,
with absolute changes in percentage points. Memory deltas are relative to
the same nested Shell with KANT disabled. Changes use unrounded values.

| Metric | Before | After | Change | Change % |
|---|---:|---:|---:|---:|
| cold ΔPSS MiB | 1.481 | 0.985 | -0.496 | -33.5% |
| warm ΔPSS MiB | 3.298 | 3.133 | -0.165 | -5.0% |
| first ΔPSS MiB | 3.300 | 2.821 | -0.479 | -14.5% |
| settled ΔPSS MiB | 21.479 | 21.622 | +0.144 | +0.7% |
| Peak sampled ΔPSS MiB | 22.447 | 22.646 | +0.199 | +0.9% |
| Peak sampled ΔRSS MiB | 22.770 | 23.094 | +0.324 | +1.4% |
| Shell lifetime RSS high-water MiB | 285.582 | 285.492 | -0.090 | -0.0% |
| disabled 60 s CPU % | 0.433 | 0.433 | +0.000 | +0.0% |
| disabled 60 s paints | 1 | 1 | +0 | +0.0% |
| warm 60 s CPU % | 0.117 | 0.100 | -0.017 | -14.3% |
| warm 60 s paints | 1 | 1 | +0 | +0.0% |
| first to first paint ms | 87.987 | 95.737 | +7.750 | +8.8% |
| first synchronous work ms | 61.611 | 57.872 | -3.739 | -6.1% |
| reopen to first paint ms | 14.015 | 11.574 | -2.441 | -17.4% |
| reopen synchronous work ms | 9.619 | 6.484 | -3.135 | -32.6% |
| search to first paint ms | 17.743 | 16.075 | -1.668 | -9.4% |
| search synchronous work ms | 4.251 | 4.925 | +0.674 | +15.9% |
| Opening CPU % of one core | 36.041 | 37.408 | +1.368 | +3.8% |
| Reopening CPU % of one core | 21.511 | 21.890 | +0.379 | +1.8% |
| Search CPU % of one core | 14.123 | 14.127 | +0.004 | +0.0% |
| Warm ΔDRM resident MiB | -7.580 | 17.480 | +25.060 | — |
| Paint avg ms | 18.006 | 17.479 | -0.526 | -2.9% |
| Paint p95 ms | 25.234 | 24.111 | -1.123 | -4.5% |
| Paint p99 ms | 35.737 | 33.050 | -2.687 | -7.5% |
| Paint missed intervals (estimate) | 62 | 45 | -17 | -27.4% |
| source bytes | 189,470 | 191,441 | +1,971 | +1.0% |
| assets bytes | 1,899 | 1,899 | +0 | +0.0% |
| payload bytes | 213,873 | 215,844 | +1,971 | +0.9% |
| allocated bytes | 380,928 | 380,928 | +0 | +0.0% |
| compressed bytes | 48,120 | 48,556 | +436 | +0.9% |
| GTK host open PSS MiB | 63.800 | 65.535 | +1.735 | +2.7% |
| GTK host closed 50 PSS MiB | 65.010 | 66.010 | +1.000 | +1.5% |
| Closed after 200 cycles, Shell PSS MiB | 135.966 | 137.336 | +1.370 | +1.0% |

The following additional pair used a three-second disabled reference,
then the same mixed sequence and one extra minute closed. Both builds
kept 199 actors with zero open-session signals. PSS fell by more than
7 MiB during that minute on each build. Shared accounting, normal GC and
native allocations make the remainder hard to attribute to individual
objects. The single follow-up cannot establish a repeatable improvement.

| After mixed use | Before | After | Change | Change % |
|---|---:|---:|---:|---:|
| Closed 1.2 s ΔPSS MiB | 23.155 | 22.876 | −0.279 | −1.2% |
| Closed 60 s ΔPSS MiB | 15.506 | 14.281 | −1.225 | −7.9% |
| 60 s Shell CPU % | 0.250 | 0.283 | +0.033 | +13.2% |
| 60 s paints | 1 | 1 | 0 | 0% |

## Per-state measurements

Each cell gives baseline → revised. Absolute values belong to the nested Shell. ΔPSS subtracts each session’s own disabled state before taking the median. CPU includes the entire observation window.

| State | RSS MiB | PSS MiB | Private MiB | ΔPSS MiB | CPU % | DRM MiB | Actors | First paint ms |
|---|---|---|---|---|---|---|---|---|
| disabled | 233.40 → 234.39 | 130.03 → 130.73 | 109.52 → 110.16 | 0.00 → 0.00 | 1.33 → 1.66 | 143.30 → 117.71 | 0.00 → 0.00 | — |
| cold | 234.98 → 235.38 | 131.61 → 131.71 | 111.00 → 111.14 | 1.48 → 0.99 | 0.38 → 0.00 | 117.51 → 117.50 | 0.00 → 0.00 | — |
| first | 237.04 → 237.13 | 133.66 → 133.42 | 113.05 → 112.84 | 3.30 → 2.82 | 36.04 → 37.41 | 142.69 → 142.83 | 191.00 → 191.00 | 87.99 → 95.74 |
| close | 237.20 → 237.24 | 133.82 → 133.53 | 113.18 → 112.96 | 3.41 → 2.93 | 18.04 → 18.18 | 142.73 → 142.84 | 188.00 → 188.00 | 3.67 → 2.75 |
| warm | 237.61 → 237.49 | 134.13 → 133.78 | 113.53 → 113.20 | 3.30 → 3.13 | 0.12 → 0.33 | 142.73 → 142.76 | 188.00 → 188.00 | — |
| wallpaper | 237.79 → 238.20 | 134.28 → 134.49 | 113.68 → 113.91 | 3.43 → 3.78 | 20.64 → 15.15 | 140.29 → 140.29 | 192.00 → 192.00 | 17.58 → 17.57 |
| cached | 243.20 → 244.09 | 139.73 → 140.71 | 119.20 → 120.08 | 9.10 → 9.36 | 17.25 → 15.29 | 152.05 → 152.13 | 191.00 → 191.00 | 13.61 → 8.43 |
| live | 242.46 → 242.60 | 139.06 → 139.03 | 118.58 → 118.50 | 8.49 → 8.37 | 34.19 → 19.21 | 150.58 → 150.75 | 191.00 → 191.00 | 10.38 → 9.36 |
| page | 247.12 → 247.29 | 143.57 → 143.50 | 123.16 → 122.92 | 13.31 → 12.78 | 50.19 → 50.83 | 162.99 → 163.03 | 360.00 → 360.00 | 44.94 → 45.19 |
| search | 247.55 → 247.50 | 144.00 → 143.66 | 123.47 → 123.08 | 13.75 → 12.93 | 14.12 → 14.13 | 157.54 → 157.30 | 185.00 → 185.00 | 17.74 → 16.07 |
| folder | 251.69 → 250.46 | 147.90 → 146.35 | 127.36 → 125.61 | 17.63 → 15.62 | 27.99 → 28.89 | 155.82 → 155.87 | 253.00 → 253.00 | 29.10 → 24.90 |
| drag | 252.70 → 251.12 | 148.90 → 147.03 | 128.36 → 126.29 | 18.65 → 16.31 | 14.86 → 14.85 | 157.39 → 155.03 | 207.00 → 207.00 | 11.23 → 11.19 |
| reopen | 255.26 → 253.24 | 151.46 → 149.16 | 130.92 → 128.37 | 21.31 → 18.39 | 21.51 → 21.89 | 155.22 → 155.39 | 202.00 → 202.00 | 14.02 → 11.57 |
| settled | 256.27 → 256.66 | 152.32 → 152.55 | 131.48 → 131.81 | 21.48 → 21.62 | 1.65 → 0.83 | 159.60 → 160.13 | 199.00 → 199.00 | — |

## Paint intervals

| Group | Intervals | Mean ms | p95 ms | p99 ms | Estimated missed slots |
|---|---|---|---|---|---|
| opening | 416.00 → 443.00 | 18.50 → 17.35 | 25.85 → 23.32 | 50.83 → 38.12 | 33.00 → 17.00 |
| blur | 220.00 → 214.00 | 17.72 → 17.89 | 23.37 → 23.99 | 25.87 → 28.94 | 10.00 → 10.00 |
| slides | 84.00 → 84.00 | 17.33 → 17.48 | 25.84 → 27.79 | 35.74 → 40.23 | 5.00 → 6.00 |
| transitions | 934.00 → 960.00 | 18.01 → 17.48 | 25.23 → 24.11 | 35.74 → 33.05 | 62.00 → 45.00 |

## Lifecycle checkpoints

Absolute Shell PSS in MiB. Each cell shows before → after. The first measurement follows one operation. Midpoint uses the nearest saved checkpoint.

| Operation | Count | First | Middle | Last | Range of revised actors | Revised signal count |
|---|---|---|---|---|---|---|
| cycles | 200 | 136.65 → 139.95 | 137.43 → 137.96 | 135.97 → 137.34 | 188–188 | 0 |
| pages | 200 | 138.52 → 139.78 | 142.11 → 141.01 | 140.88 → 139.43 | 360–360 | 12 |
| folders | 100 | 142.48 → 141.16 | 143.47 → 142.71 | 143.67 → 143.44 | 202–202 | 12 |
| queries | 100 | 139.70 → 136.42 | 143.35 → 140.51 | 142.99 → 139.32 | 191–191 | 12 |
| drops | 100 | 143.16 → 139.39 | 145.27 → 142.68 | 145.48 → 143.15 | 191–191 | 12 |
| enable | 30 | 145.72 → 143.38 | 146.76 → 143.78 | 146.86 → 143.89 | 0–0 | 0 |

Preferences host, measured separately on the private bus. Private dirty is a subset of private memory.

| Checkpoint | RSS MiB | PSS MiB | Private dirty MiB |
|---|---|---|---|
| open 1 | 152.33 → 152.74 | 59.90 → 60.27 | 43.24 → 43.61 |
| open 5 | 156.04 → 155.74 | 63.52 → 63.23 | 46.82 → 46.56 |
| open 25 | 156.62 → 158.11 | 64.11 → 65.54 | 47.40 → 48.81 |
| open 50 | 157.15 → 158.28 | 65.02 → 66.01 | 48.28 → 48.92 |
| closed 50 | 157.12 → 158.28 | 65.01 → 66.01 | 48.27 → 48.92 |

## Storage

The full project occupied 8,154,615 bytes before work and 20,157,493 bytes
at the final pre-commit snapshot (`du -sb .`, including Git, local recovery
material, evidence and staging). These totals vary with development history.
The production tree is `.dev/stage-4vfbip17/usr`. Its sibling archive
`.dev/stage-4vfbip17.tar.xz` is a measured compression proxy. Debian
installer size and installed package overhead remain unknown.

The 38 staged files include 30 imported GJS modules, CSS, metadata, schema
XML and compiled schema, two native icons, desktop entry and CLI. Source
counts JS, CSS and CLI. Assets count SVG and desktop entry. The original
checkout's development CLI adds 719 bytes to each source total. Allocated
size includes directories. The same staging rules were applied to both
versions. The final 215,844 logical bytes and 48,556 compressed bytes are
well within the storage goals for this tree. No standalone licence file
was present. Source notices remain intact.

The development CLI stays on the private bus. The staged CLI uses its
caller's session bus and checks Shell ownership. Test this tree only in
an isolated session. No package was built or installed.

## Decisions backed by tests

**Grid and icons.** Reuse measured geometry and label styling when dimensions,
text height, scale, header and settings are unchanged. Settings invalidation
still rebuilds the grid. Skip icon cleanup for tiles that never received
motion feedback. Drag transforms on their outer buttons still reset.
An automatic page boundary no longer requires querying every Shell.App ID.
In five synthetic trials, 200 automatic pagination calls on 106 entries
went from 20,400 ID reads to zero. Median time was 2.198 → 0.038 ms for
the whole batch on JS fixtures. At 2,000 entries it was 55.487 → 0.094 ms.
Explicit page anchors keep their ID logic. Layout edits also avoid a
second JSON serialization of the identical pre-edit draft.

**Search.** Replaced JSON metadata signatures with a compact NUL-separated
key. Desktop strings cannot contain NUL. Fixed trailing fields and the ID
map preserve identity and boundaries. A refresh still reuses unchanged
records and replaces changed metadata. The 106-record serialized index
was 46,295 → 38,455 bytes. At 2,000 records it was 894,231 → 743,341
bytes, about 17% smaller. These lengths measure serialization only.
Median rebuilds of an unchanged 2,000-entry fixture took 6.497 → 5.485 ms.
Removing the cache completely cut this fixture to 550,451 bytes but
increased refresh time to 22.603 ms. That variant was rejected.

**First use.** The primary experiment found faster median reopening and
search response but slower first paint on first launch. The five original
first paints were 78.9, 89.1, 88.0, 78.3 and 96.6 ms. The revised times
were 95.7, 82.1, 99.2, 82.3 and 111.5 ms. A separate alternating probe
tested shifting indexing to first input. With five samples per condition
in one Shell, open-to-paint was 55.92 ms eager and 56.16 ms deferred.
First query-to-paint rose from 44.45 to 55.43 ms. Keep eager indexing at
first launcher use. No index is built at extension enable. These exploratory
measurements have different warm-up conditions from the main series.

**Page eviction.** In another five-pair diagnostic the hidden root retained
188 actors. Dropping the entire root reduced this to zero but left median
Shell PSS at 148.52 MiB versus 148.38 MiB with reuse. Reopening took 30.53
versus 6.88 ms to first paint. Kept one hidden page with a second page
allowed during navigation. The experiment ran after editing stress and a
fresh extension enable. It cannot rule out longer-term allocator effects.

**Preferences.** The original GTK helper forced a collection after each
close. Removing that call alone allowed the rapidly reused host to reach
256.90 MiB PSS at close 50. Rejected that variant. The final code detaches
one set of preference pages for up to two seconds, cancels file and
preview operations, disconnects the window, drops the D-Bus export and
unowns the name immediately. Quick reopen reattaches the pages with
current settings and resets scrolling. Expiry disconnects widget and
settings handlers, unbinds switches and releases the pages. An open
dialog precludes reuse. The one-shot expiry runs only in the GTK host.
There is no forced GC. The final rapid-open host was about 1 MiB above
the original at close 50 and exited by the five-second settling check.
This change bounds the failed variant's growth without promising a saving
over the original. The Shell does not load GTK.

**Rendering.** Preserved native blur, capture resolution, tint, shadows,
layout, animation settings and all modes. The capture is released on
close. Reusing a cached screenshot between separate openings could show
stale or sensitive desktop content. No cross-opening texture cache was
added. Live blur still depends on changing desktop content. The large
difference between the warm DRM deltas comes from dissimilar disabled
baselines. Absolute warm DRM was 142.73 → 142.76 MiB. No reduction in GPU
work can be inferred. There is no new polling, frame loop or daemon.

## Reliability and coverage

All seven requested stress counts were exercised with normal animations
where applicable. The private profile used explicit cached mode for
stress. The first editing probe attempted to release a canceled gesture.
The trace identified the registry invalidation callback on both builds.
On the successful runs it canceled move 15 before and 14 after. In each
case the probe checked the previous position and absence of a pending
write, retried once and counted 100 completed placements. The final probe
also checks catalogue identity changed and the layout object stayed
unchanged. The normal drag suite now guards its synthetic release too.
Real registry invalidation still cancels a drag. The triggering desktop
change was not independently identified.

The observed actor and open-session signal counts were bounded. Closed
checkpoints required zero modal grabs, pending input or settings timers,
open background layers, sample hooks, visible roots and outstanding drag
flights. Re-enable checked panel, bus ownership and a single binding.
Some PSS growth during interaction is consistent with allocator and native
cache retention. No unbounded leak was established. This does not prove
every native object or callback was reclaimed.

A GTK capture initially returned an empty node. A bounded retry waits for
a valid node and still fails if none arrives. The first reuse assertion
also incorrectly counted shortcut rows as ordinary widgets. The corrected
test compares the original widget count and verifies a setting changed
while detached, default page, canceled requests and expiry. The control
catalogue is checked separately. Both normal and high contrast passed
129 settings controls, resets, backup scopes, invalid input, recovery,
shortcut validation and 20 extreme layouts. The private shared keyfile
test passed. The model test covered 1,200 seeded operations, rollback,
migration, inventory and CLI round trips. The updated unit suite passed
52 search assertions.

All 11 visual pairs were compared on RGB pixels. General, dark Appearance,
dark Input and compact Layout were identical. Wallpaper was identical.
Grid, cached mode, context menu and search differed at 2,523 pixels each
with a maximum channel change of 2 out of 255. Folder differed at 1,480
pixels by at most 1 and live blur at 3,096 pixels by at most 4. Differences
were confined to x=663–762 and y=0–66 of the 1366×690 monitor, consistent
with a changing blurred clock. No visual difference was detected elsewhere.
No assertion of equivalence across untested displays or every animation frame.

The isolated compositor still reports Mesa, portal, session-service and
shutdown diagnostics. Programmatic text entry in the custom timing probe
produced Clutter input-focus criticals on both builds. The GTK service
logged visible-page introspection warnings. These are retained in local
logs. Physical input latency, system-wide power, multi-monitor hotplug,
suspend and a real screen lock were not measured.


The staged runtime passed private activation, open and close, the quick
motion suite including 50 close/reopen interruptions, desktop
integration with 100 toggles and search. The staged drag suite passed 100
moves, catalogue cancellation, new-page persistence across restart,
inventory and folder checks, simulated lock and monitor changes and
disable during drag. Static validation covered 47 JS files,
strict schema compilation, desktop entry, SVG/XML, JSON, shell and Python
syntax. The saved original development settings keyfile still matched its checksum.
Logs, probes and screenshot evidence are local to `.dev/b10/`.

## Measurement method

The comparison starts at `e596bea306620795dae618cd25f5d79c55ae8f78`. The tree was
clean. A verified Git bundle and private archive preserved source history,
the original schema cache, keyfile, layout and recovery files under
`.dev/b10/`. Benchmark sessions used separate disposable copies on the
local Ubuntu 26.04.1 desktop, GNOME Shell 50.1, Wayland and i915. The
test extension is enabled in the disabled control too. No global settings,
packages or services changed.

- Five fresh nested sessions per build, run sequentially with the same
  GNOME fixture catalogue, resolution, settings and scenario order.
  No manual cache flushing. The real desktop and compositor remain active.
  Each run includes one first launch, three explicit blur modes, a page
  change, five queries, a folder opening, keyboard drag preview, five
  reopens and a final closed observation. The table uses the median
  within each run, then the median of those five values. The first open
  uses the default adaptive profile. Reopens use cached mode after a
  folder edit. Settled is a short 1.2 s window after this mixed workload.
- The disabled and warm closed measurements in run five each last at
  least 60 seconds. Four additional runs use 3 s comparison windows.
  The long windows are shown separately. CPU is user plus system ticks
  from /proc/self/stat divided by elapsed monotonic time and CLK_TCK,
  expressed as percent of one core. Small samples have coarse tick
  resolution. CPU includes observation overhead. Idle CPU differences
  near zero cannot identify an extension-specific saving.
- Linux smaps_rollup supplies RSS, proportional set size (PSS), and
  private clean plus dirty bytes. Snapshot peaks can miss transients.
  VmHWM includes unrelated startup peaks. Preferences figures are for
  the separate GNOME extensions service, including GTK and Adwaita.
  Summing independent RSS or DRM figures would double-count memory.
- First paint measures time from programmatic action to the next
  Clutter after-paint, including dispatch and rendering. It is a proxy
  for response. Physical input-to-display latency and transition
  completion are outside this metric. Synchronous time covers just the action call. Intervals
  cover the first 300 ms following the first paint within each observation.
  The aggregate includes launches, close, blur modes, page, folder and
  drag. Nearest-rank percentiles pool observed intervals. Missed slots
  sum max(0, round(interval / 16.667 ms) − 1). Paint callbacks can include
  unrelated damage, and some intervals span intentional pauses.
  Actual hardware dropped frames and display presentation times are
  unavailable. Comparison counts change with the number of paints.
- This i915 system exposes per-client resident system graphics memory,
  deduplicated by DRM client ID. The render-engine time counter was
  absent and intel_gpu_top unavailable. Hardware GPU utilization, power
  and bandwidth remain unmeasured. The timing probes observe stage
  paints without requesting redraws. No instrumentation is shipped.
- Samples were taken on one nested monitor. Sequential runs can be
  affected by load, desktop clock, allocator retention, icon caching
  and shared library attribution. Percentages describe these observations,
  without a claim of statistical significance. Signed change is revised
  minus baseline. A negative cost delta is a reduction.

## Reproduction

Use a single Wayland terminal with no other interactive KANT devkit
running. Leave the nested window undisturbed. Every performance command
makes a private project copy under .dev and prints the location of its
logs. None requires sudo. These tests take several minutes.

```sh
cd ~/Projects/KANT
./scripts/performance samples
./scripts/performance mixed
./scripts/performance cycles
./scripts/performance navigation
./scripts/performance editing
./scripts/performance evict
./scripts/performance defer
./scripts/performance preferences
./scripts/performance capture
gjs -m tests/costs.js
./scripts/stage
```

To repeat the comparison on the original code, make a fresh directory
and copy only the measurement tools and test harness into it.

```sh
cd ~/Projects/KANT
base=$(mktemp -d "$PWD/.dev/ref-XXXXXX")
git archive e596bea | tar -xf - -C "$base"
cp scripts/performance scripts/stage "$base/scripts/"
cp tests/{capture.js,costs.js,performance.js,performance.py,preferences-cycles.py} "$base/tests/"
cd "$base"
./scripts/performance samples
```

Repeat the remaining performance commands in that directory. The
reference code includes its original preferences cleanup. Test harness
changes are isolated from the runtime. The local recovery bundle can
also be inspected with `git bundle verify .dev/b10/start.bundle` from
the main project. Use a new sibling clone for recovery and unpack
`.dev/b10/private.tgz` there only if the earlier private state is needed.


For functional checks in the development tree, run the following commands
separately from the project root with no devkit running.

```sh
gjs -m tests/search.js
env KANT_MOTION_ONLY=1 KANT_MOTION_QUICK=1 ./scripts/dev --test
./scripts/test --integration
./scripts/test --search
./scripts/test --drag
```
