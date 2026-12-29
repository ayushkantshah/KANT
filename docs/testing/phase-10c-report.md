# KANT Phase 10C QA report

28 December 2026 · KANT 0.9.0 · GNOME Shell 50.1

## Decision

**READY WITH DOCUMENTED LIMITATIONS** for a subsequent packaging
decision. Foreground, real device and security-boundary checks remain
pending. No Debian package was built and no installation was performed.

The final background matrix has **20 named cases, 20 passed, 0 failed
and 0 skipped**. Eight additional foreground groups remain pending.
These are accumulated verified outcomes across separate runs. The
original batch failed its folder test, and the interrupted early model
and baseline runs were excluded. Negative fixtures discovered defects
before the corrections. Counts below are suites, not counts of assertions.

| Test class | Named cases | Passed |
|---|---|---:|
| Static and staging | validate, staging | 2 |
| Isolated GJS, simulated faults and mathematics | recovery, model, matrix | 3 |
| Headless Shell, native GTK and simulated interruptions | lifecycle, smoke, dock, motion, integration, folders, search, drag, preferences | 9 |
| Headless endurance | cycles, navigation, editing | 3 |
| Headless visual and performance | capture, samples, mixed | 3 |

## Findings

One critical export destination defect, one high-severity decoding
defect and one medium-severity validation defect were corrected in
the runtime. The folder and search probe changes address a medium
and a low test defect. See the [defect log](bug-fix-report.md) for
reproduction, cause, disposition and residual warnings. No confirmed
KANT crash, unreleased grab, production layout loss or sustained leak
was observed during the corrected runs. The primary data-loss
reproduction used synthetic backups only.

- The model passed 10,000 seeded operations. The recovery suite passed
  18 checks, plus separate write/read tests for 129 configurable keys
  and 270 valid endpoints or choices. Invalid values, collisions,
  interrupted writes, migration, rollback and damaged files were covered.
- Native GTK exercised 129 controls, reset and backup scopes, conflict
  handling, rapid reuse and expiry. Normal and high contrast tests and
  bidirectional private-keyfile synchronization passed. Preference
  resets preserved the layout. The reserved single-Super key is excluded.
- The full folder suite checked creation, restart, rename, preview,
  membership, removal and return, paging, activation and dissolution.
  The drag suite checked 100 extra placements, temporary page cleanup,
  transfer, cancellation, interruption and restart. Search passed 52
  unit assertions plus input, ranking, registry and launch checks.
- The background sequence ran for more than 39 minutes on successive
  disposable sessions, including the comparisons. All seven requested
  endurance counts were reached. The [test results](test-results.md)
  include checkpoints, exact reproduction commands, timing variation,
  CPU, memory, missed-slot estimates, visual differences and logs.
- The [compatibility matrix](compatibility-matrix.md) distinguishes
  real virtual-monitor rendering, mathematical tests, simulations and
  unsupported interactions. No foreground check was counted as passed.

## Recovery and changes

The starting tree was clean at
`fd9f50c655268d878fe64c4ab1d2f46d2e0b6fa0`. A verified local Git bundle
and private archive were made before source changes. The original
development configuration and previous benchmark artifacts are covered
by `.dev/c10/sums`. From the checkout run
`git bundle verify .dev/c10/start.bundle` and
`sha256sum -c .dev/c10/sums`. For recovery use a separate clone of
that bundle and extract `.dev/c10/start.tgz` into that new directory
only. Raw logs are private development artifacts under `.dev/c10/` and
`.dev/qa-*/`. No personal file contents enter the runtime payload.

| Changes | Files |
|---|---|
| Runtime | extension/src/config/backup.js, extension/src/folders.js |
| Devkit and runners | scripts/session.py, scripts/performance, scripts/qa, scripts/validate, scripts/foreground, scripts/test-recovery |
| Unit and model | tests/model.js, tests/matrix.js, tests/recovery.js, tests/settings.js |
| Shell and capture | tests/performance.js, tests/capture.js, tests/probe/extension.js, tests/probe/folders.js, tests/probe/lifecycle.js |
| Documentation | README.md and docs/testing/ |

## Commands

```sh
cd ~/Projects/KANT
./scripts/qa
```

For ordinary visible development use `./scripts/dev --watch`, then
`./bin/kant open` in a second project terminal. Ctrl+C stops only the
private session. For approved manual QA use the separate
[foreground checklist](foreground-validation.md). The
[release checklist](release-readiness.md) records remaining limits.
