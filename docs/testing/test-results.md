# Phase 10C test results

## Counting and reproduction

Each named case in `scripts/qa` counts once. Repetitions, injected
failures, individual assertions, checkpoints, comparison builds and
manual items are separate from this denominator. A passing exit alone
does not clear warnings. Inspect the case logs and the inner logs under
the printed run directory, especially `.dev/perf-*/`.

```sh
cd ~/Projects/KANT
./scripts/qa
```

This command uses a new copy under `.dev/qa-*`. It runs at nice level 10.
The Shell receives `--headless --wayland --virtual-monitor 1366x768`
on a private bus. The lifecycle case adds `--virtual-monitor 768x1024`.
One lock serializes QA runs. A case requires about 1.2 GiB available to
start. The headless supervisor checks available memory every five
seconds and stops its private process group below 1 GiB. Test probes
have a ten-minute timeout per session. No runtime monitoring is installed.

For specific checks pass case names in one invocation, for example
`./scripts/qa recovery model matrix` or `./scripts/qa lifecycle folders drag`.
The default model seed is 601. The pseudo-random selection order is
reproducible. Generated UUIDs and file timestamps differ. Each operation
checks persisted inventory, validation, visibility, reload equivalence
and capacities 1, 6, 12, 35 and 100. Failure output includes the seed,
operation number and generator state.

## Repeating the comparison

The interrupted early baseline was excluded. Compare both runtime
trees with the same current probes and session supervisor. Use this
sequential procedure with no other test running.

```bash
cd ~/Projects/KANT
set -eu
mkdir -p .dev
for rev in fd9f50c HEAD; do
    tree=$(mktemp -d "$PWD/.dev/ab-XXXXXX")
    echo "$rev $tree"
    git archive "$rev" extension data bin | tar xf - -C "$tree"
    cp -R scripts tests "$tree/"
    (
        cd "$tree"
        export KANT_HEADLESS=1
        unset DISPLAY WAYLAND_DISPLAY WAYLAND_SOCKET DBUS_SESSION_BUS_ADDRESS
        ./scripts/stage >stage.json
        for mode in samples mixed capture; do
            nice -n 10 ./scripts/performance "$mode"
        done
        nice -n 10 gjs -m tests/search.js >search.out
    )
done
```

The original development CLI always requires a private bus. For
interactive development use `cd ~/Projects/KANT && ./scripts/dev --watch`
and then `./bin/kant open` from another terminal in the checkout.
Ctrl+C stops that session. The optional visible manual validation command
is separate and requires the user's approval.

## Endurance

The main series ran from 19:53:12 to 20:18:04 IST, followed immediately
by further isolated validation and comparisons. The continuous background
workload used successive Shell sessions with separate state. No single
Shell was soaked uninterrupted for 30 minutes. Normal launcher animations
ran on the virtual monitor. Stress explicitly selected cached blur.
No forced garbage collection, minimizing or cache flushing was used.

| Workload | Completed | First / middle / last whole-Shell PSS MiB | Subtree actors | Open-session signals |
|---|---:|---|---:|---:|
| Open and close | 500 | 130.95 / 127.79 / 127.84 | 230 | 0 |
| Page changes | 500 | 135.09 / 131.63 / 131.53 | 444 | 12 |
| Folder cycles | 250 | 133.23 / 134.75 / 135.16 | 242 | 12 |
| Search and cancel | 250 | 131.15 / 130.75 / 130.91 | 233 | 12 |
| Drag placements | 200 | 131.07 / 135.06 / 135.56 | 233 | 12 |
| Disable and enable | 50 | 135.69 / 138.01 / 138.44 | 0 | 0 |
| Preferences | 50 | See separate GTK host below | — | — |

The table uses first, middle saved and last operation checkpoints.
Actor and signal counts stayed constant within each row. During navigation
two pages could be retained. Closed checks required no modal grab,
visible root, open-session handlers, drag flight, settings timer, search
idle source, background layers or capture source. Each re-enable checked
a single binding, service export and panel. The motion run found no
remaining KANT transitions after 100 cycles and 100 page changes. Opening,
closing and sliding had headless mean/p95 intervals of 16.73/20.88,
16.69/20.00 and 16.78/20.71 ms in that separate run.

Five-second private Shell process measurements gave 17.98%, 23.61% and
21.01% of a core across cycles, navigation and editing respectively.
Their maximum sampled PSS values were 132.01, 135.44 and 138.42 MiB.
Those samples have different timestamps from the operation checkpoints.
The revised GTK preferences service measured 67.48 MiB PSS at close
50 and exited by the five-second check. The earlier run also exited.
There was some growth during editing. Stable actor counts, bounded
handlers and the absence of pending transactions support no confirmed
sustained leak in this run. This cannot exclude slower native retention.

## Matched headless performance

The reference is the Phase 10B runtime at fd9f50c rerun with the current
harness. Each build used five fresh 1366×768 sessions, the same synthetic
applications and private settings, and a separate mixed-use follow-up.
The reference series ran first. Work on the host, caches, clock updates
and allocator behavior limit precision. See the
[10B measurement method](../performance/phase-10b-report.md) for the
sampling procedure. Both sides here used native headless rendering and
focused the entry before text insertion. Do not compare these numbers
directly to the visible Devkit measurements.

ΔPSS subtracts each run's disabled control before taking medians. Cold
means enabled before use. Warm means closed after one use. Settled means
1.2 seconds after a mixed workload. A negative cold delta indicates
baseline noise and shared-page attribution. It is not a memory saving.
The 60-second CPU readings use the fifth run on each build. CPU includes
the entire Shell, in percent of one core. Absolute CPU changes are in
percentage points. Each timing is an action to the next paint. Medians
are taken within each run then across runs. Paint intervals pool 946
reference and 948 revised observations. Estimated missed slots use
16.67 ms spacing. Actual scanout, GPU engine load, power, physical input
latency and hardware frame drops were unavailable.

| Metric | 10B rerun | 10C | Difference | Relative |
|---|---:|---:|---:|---:|
| cold ΔPSS MiB | -1.989 | -1.978 | +0.012 | — |
| warm ΔPSS MiB | 0.979 | 1.081 | +0.103 | +10.5% |
| first ΔPSS MiB | 0.780 | 0.925 | +0.145 | +18.5% |
| cached ΔPSS MiB | 1.624 | 1.343 | -0.281 | -17.3% |
| live ΔPSS MiB | 1.319 | 1.382 | +0.062 | +4.7% |
| folder ΔPSS MiB | 12.786 | 12.807 | +0.021 | +0.2% |
| search ΔPSS MiB | 10.681 | 10.082 | -0.599 | -5.6% |
| drag ΔPSS MiB | 13.362 | 13.318 | -0.044 | -0.3% |
| settled ΔPSS MiB | 18.157 | 18.167 | +0.010 | +0.1% |
| Peak sampled ΔPSS MiB | 18.157 | 18.167 | +0.010 | +0.1% |
| Mixed + 60 s ΔPSS MiB | 9.539 | 9.133 | -0.406 | -4.3% |
| disabled CPU % over 60 s | 0.417 | 0.416 | -0.000 | -0.0% |
| disabled stage paints over 60 s | 1 | 1 | +0 | +0.0% |
| warm CPU % over 60 s | 0.050 | 0.067 | +0.017 | +33.3% |
| warm stage paints over 60 s | 1 | 1 | +0 | +0.0% |
| first CPU % | 40.320 | 40.322 | +0.002 | +0.0% |
| first to next paint ms | 91.539 | 91.831 | +0.292 | +0.3% |
| reopen CPU % | 19.441 | 16.944 | -2.498 | -12.8% |
| reopen to next paint ms | 10.743 | 9.009 | -1.734 | -16.1% |
| folder CPU % | 26.683 | 24.083 | -2.600 | -9.7% |
| folder to next paint ms | 23.705 | 24.486 | +0.781 | +3.3% |
| search CPU % | 14.225 | 14.248 | +0.023 | +0.2% |
| search to next paint ms | 14.688 | 12.840 | -1.848 | -12.6% |
| 2,000 apps term median ms | 0.935 | 0.973 | +0.038 | +4.1% |
| 2,000 apps fuzzy median ms | 1.117 | 1.185 | +0.068 | +6.1% |
| Transition avg ms | 16.873 | 16.891 | +0.017 | +0.1% |
| Transition p95 ms | 21.331 | 21.187 | -0.144 | -0.7% |
| Transition p99 ms | 33.360 | 31.904 | -1.456 | -4.4% |
| Estimated missed slots | 28 | 26 | -2 | -7.1% |
| source bytes | 191,441 | 192,210 | +769 | +0.4% |
| payload bytes | 215,844 | 216,613 | +769 | +0.4% |
| allocated bytes | 380,928 | 380,928 | +0 | +0.0% |
| compressed bytes | 48,556 | 48,732 | +176 | +0.4% |

Per-session response medians in ms, reference → revised.

- first 82.6, 100.0, 91.5, 79.4, 95.7 → 91.8, 100.1, 101.5, 89.4, 85.5
- reopen 11.7, 11.4, 7.0, 10.7, 9.3 → 9.6, 7.5, 9.0, 9.2, 7.5
- search 13.8, 13.4, 14.7, 14.8, 16.6 → 12.5, 11.5, 12.8, 14.8, 12.9
- folder 30.0, 23.5, 29.0, 23.7, 21.6 → 23.0, 26.4, 26.0, 24.5, 21.5

| Image | Changed pixels | Bounding box | Max channel difference |
|---|---:|---|---:|
| cached-cached.png | 750 | (688, 0, 754, 66) | 1 |
| folder.png | 337 | (690, 0, 754, 65) | 1 |
| grid.png | 750 | (688, 0, 754, 66) | 1 |
| live-live.png | 2370 | (675, 0, 763, 59) | 2 |
| menu.png | 750 | (688, 0, 754, 66) | 1 |
| search.png | 759 | (688, 0, 754, 66) | 1 |
| wallpaper-wallpaper.png | 0 | None | 0 |

The image comparison used RGB pixels from actual virtual-monitor
captures. All differences were in the narrow top-centre clock region.
No other pixels differed. This does not validate every intervening
animation frame or the foreground experience.

The two builds' initial and folder response ranges overlap. The matching
microbenchmark used identical search code, 40 measured queries per
fixture after five warm-ups. The normal p95 was 1.178 → 1.130 ms and
the fuzzy p95 was 1.290 → 1.372 ms. The change in the active launcher
was in layout decoding. Additional file identity checks run only on a
user-initiated export in the separate preferences or backup tool.
No hot-path change explains a repeatable matching slowdown. Neither
faster reopens nor small timing regressions establish a causal effect.
The small idle CPU difference amounts to about one scheduling tick in
a minute. One paint in each warm minute gives no evidence of continuous
redraw. Mixed-use retention is a single pair, and the prior visible
14.28 MiB idle observation remains an open target miss.

## Interpreting diagnostics

- Recovery deliberately logs rejection of unreadable fixtures. The
  lifecycle test injects one error after glass preparation, expects
  the launcher to log it, checks release and successfully reopens.
  Shortcut collision warnings are intentional negative cases.
- The initial folder attempt ended during registry invalidation.
  IBus candidate-popup teardown then logged disposed Clutter actors.
  Stack frames were in the Shell IBus code. Preserve the failed logs
  separately from the rerun.
- The original timing probes inserted text without establishing entry
  focus. On the new comparison runs no Clutter input-focus critical
  recurred. Both sides used the same focus sequence.
- The GTK extension host warned about Adw.PreferencesWindow visible-page
  introspection. GTK controls, recovery, sharing, reopen and expiry were
  still tested. No log filtering or warning suppression was introduced.
- Mesa Haswell diagnostics, the absent private PipeWire socket, FUSE,
  portal, auth and session service warnings, and teardown of Tracker,
  Evolution and the session bus are environment diagnostics. The Ubuntu
  Dock position checks did not reproduce the older criticals.

The KANT-disabled control reproduced both immediate-destruction warnings
on a plain St widget. See C07 in the [defect log](bug-fix-report.md).
The successful folder retry completed restart verification, 100 further
cycles and dissolution. There were no JavaScript errors, GJS criticals,
Clutter criticals or St criticals in the final Shell suite logs reviewed.
The deliberate preparation exception remained visible as a Shell
critical. The lowest five-second available memory sample during the
main endurance batch was 2,199 MiB.
