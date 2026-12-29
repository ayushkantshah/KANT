# Phase 10A residual findings

Severity refers to the impact of a finding. A GNOME log marked CRITICAL
is recorded as emitted, separate from release severity.

| Severity | Status | Evidence and next step |
|---|---|---|
| Critical | None established | No confirmed privilege escalation, persisted user data loss or main session interference in the reviewed paths. This is a scoped source and nested test review. |
| High | None established | Real screen lock, sleep and device changes still require release validation. Do not treat synthetic notifications as a security guarantee. |
| Medium | Known design limitation | Gio file replacement and delayed GSettings apply cannot form one atomic transaction across both stores. Restore writes before-restore.json first. After interruption, stop the nested session, preserve both stores, inspect the recovery copy and use the documented recovery command. Concurrent edits remain a risk, particularly when a file previously did not exist. |
| Medium | Observed intermittent test failures | The initial drag stress run lost its context after 60 successful moves. Subsequent 100 moves and restart verification passed. Cause undetermined. Trace focus, cancellation and registry invalidation if it recurs. Keep the real cancellation checks. |
| Medium | Unverified hardware coverage | Single nested monitor, virtual input and simulated lifecycle signals cannot validate all display scales, hotplug, physical four-finger input, hardware edge barriers, host-reserved shortcuts, real lock, resume, multi-GPU or live icon-theme swaps. Test these on a dedicated desktop before deployment. |
| Low | Verified diagnostics | The baseline Ubuntu Dock switch logged six GLib/St criticals following left-side activation. All three positions passed. The repeated Dock probe did not emit them. Two Clutter input-focus criticals occurred in both custom Shell capture runs. A failed overlapping search run logged disposed IBus actors on Shell teardown. No attribution to a specific extension is established. Preserve logs for reproduction. |
| Low | Verified host warnings | Devkit portal, FUSE, session service, Mesa Haswell, X keyboard and bus shutdown warnings occur in the isolated environment. GNOME's GTK host warns twice about Adw.PreferencesWindow visible-page introspection. Recheck when the platform changes. Shortcut conflicts and invalid layout warnings are intentional negative tests. |
| Low | Potential resource pressure | Cached grid actors, normalized records, synchronous validated layout operations and transient compositor textures have real costs. Their memory, wakeup, frame and power impact is unmeasured here. |
| Informational | Existing boundaries | The CLI locates private devkit sessions only. Pinch closes an already open launcher. Single Super remains reserved. Ubuntu Dock is optional. No deployment, host bindings, new gestures, packaging or benchmarks in this phase. |

## Priorities for Phase 10B

1. Establish reproducible single-session measurements with fixed monitor,
   catalogue and motion settings. Compare disabled, enabled cold, closed
   warm and settled states. Record PSS, retained actors, registrations and
   wakeups over repeated enable, drag, search and preferences cycles.
2. Trace the cancellation and focus diagnostics. Separate Shell, Dock and
   KANT with controlled repetitions before changing event handling.
3. Compare frame-time distributions, texture lifetimes and GPU activity
   for wallpaper, cached, live and plain modes at unchanged visual settings.
   Include interruptions, folder transitions and large result lists.
4. Check realistic catalogues and slow storage. Consider further caching
   or changes to persistence only after identifying a measured bottleneck.
   Keep packaging estimates separate from measured installed bytes.
