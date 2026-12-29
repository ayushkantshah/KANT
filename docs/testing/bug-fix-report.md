# Phase 10C defect log

All reproductions used disposable files. Severity describes the potential
user impact. Deliberately malformed inputs, expected errors from fault
injection, and desktop service diagnostics are reported separately from
product defects.

## C01 · Critical · Last surviving layout overwritten by export

- **Reproduce** by leaving only a valid `folders.json~` and exporting
  preferences to that filename. A second case selects an alias of the
  primary through a directory symlink. A third uses a file symlink to
  the previous layout.
- **Expected** export refuses a protected destination without touching
  the file. **Observed** the original export replaced the only good copy.
  The initial path-only fix still allowed both aliases.
- **Cause** the guard named two paths and compared their spelling.
  Gio replacement follows local links. The layout, previous version and
  pre-restore snapshot are all protected now. The chooser path is checked
  against native file and parent identities as well as exact paths.
- **Verification** three failing disposable cases now pass in
  `tests/recovery.js`, with byte-level comparisons after refusal. Ordinary
  export round trips are tested separately. **Fixed** for tested paths.
  This is a local file safety check, with no guarantee against another
  writer replacing a target in the interval between check and write.

## C02 · High · Corrupt bytes silently changed a desktop ID

- **Reproduce** by replacing a byte in a valid UTF-8 desktop ID with
  0xff, leaving valid JSON structure and a previous layout.
- **Expected** reject the broken document and load the previous version.
  **Observed** a replacement character became part of the ID. The damaged
  primary was accepted and its original folder assignment could disappear.
- **Cause** default decoder substitution preceded schema validation.
  Both the cold loader and standalone reader now use fatal UTF-8 decoding.
- **Verification** the fixture fails on the previous runtime. The corrected
  reader rejects it and the model recovers the intact previous arrangement.
  **Fixed**. File contents are left untouched while reading.

## C03 · Medium · Inconsistent launcher self-reference validation

- **Reproduce** by supplying KANT's own desktop ID as a standalone layout
  member. **Expected** the same rejection as in configuration import.
  **Observed** the shared layout validator accepted an unusable entry.
- **Cause** only the backup planner rejected the launcher. Validation now
  applies to both top-level and folder member IDs in the shared reader.
- **Verification** the old validator accepted the test document. The
  revised validation rejects it alongside invalid and duplicate IDs.
  **Fixed**. A document containing a self-reference is treated as invalid,
  with the same recovery path as other invalid layouts.

## Recovery scope

The model suite simulates optimistic-write conflicts, verifies rollback,
then corrupts the disposable primary and checks the previous copy survives.
The recovery suite injects permission denied, no space and cancellation
at the write boundary. It checks disk bytes and in-memory order. These
mocks require no quota manipulation. Neither test establishes durability
through a physical power failure. GSettings and the layout file remain
separate stores. Keep the before-restore copy and avoid concurrent edits,
especially when creating the first layout. An unsupported or unreadable
primary can block an import until the damaged file is separately preserved
and a valid document is restored. Never run corruption fixtures in the
development or desktop profile.

## C04 · Medium · Folder test lost its picker during a registry refresh

- **Reproduce** by seeding a fresh Shell and using a virtual secondary
  click then Create Folder during startup. **Expected** an open picker
  or safe cancellation. **Observed** a failed picker assertion.
- **Cause** an AppSystem catalogue invalidation dismisses the menu to
  prevent edits against stale apps. The original test assumed the menu
  must survive. The particular external change is unknown.
- **Correction** the probe now permits one retry only after observing a
  changed catalogue, closed menu, intact modal grab, unchanged layout,
  no pending write and a complete, unique inventory. Any other loss or
  second cancellation still fails. Runtime cancellation remains intact.
- **Verification** the rerun logged exactly that invalidation, passed
  the rollback checks and successfully created the 17-member folder.
  **Fixed in the harness**. A genuine catalogue change can still
  intentionally dismiss an in-progress menu.

## C05 · Low · Unfocused synthetic search input

- **Reproduce** by writing directly to the text entry after switching
  pages in the original timing probe. **Expected** realistic text entry
  without input-method assertions. **Observed** paired Clutter cursor
  and surrounding-text criticals.
- **Cause and correction** the automation skipped the focus step used
  by a native key. Focus now precedes bulk insertion in the performance
  and capture probes. No change to search behavior or logging.
- **Verification** the original headless sample emitted the pair. Both
  five-session series and the new captures completed without it.
  **Fixed in the harness**.

## C06 · Low · Adwaita introspection diagnostic

- **Reproduce** by opening preferences through the GNOME extensions
  service. **Expected** a quiet launch. **Observed** visible-page
  property/getter type metadata warnings from GJS.
- **Cause** the host reports a GI metadata mismatch. Also recorded in
  10A and 10B. No KANT-side type failure was established. Control tests
  and the 50-window exit check passed. **Open platform diagnostic**.
  No third-party libraries were changed.

## C07 · Low · Clutter allocation warning after immediate destruction

- **Reproduce** by reusing a previously allocated launcher and disabling
  the extension immediately after opening, before the next paint. The
  injected background preparation error also exercises synchronous cleanup.
- **Expected** immediate release without diagnostics. **Observed** two
  spurious allocation warnings naming the detached launcher. Modal,
  service, actor and background cleanup assertions passed.
- **Isolation** a fresh headless Shell with KANT disabled ran a control
  using just an St widget and child. After one allocation, hide and show
  the parent, resize the child and destroy the parent in the same turn.
  Both zero-delay trials logged the same warning on the control actor.
  The intervening 100 ms trial did not. A fresh widget without the
  previous allocation produced no such warnings.
- **Disposition** the native layout queue can attempt allocation after
  synchronous destruction. This control establishes independent
  reproduction but does not identify a specific Mutter source line.
  **Open platform diagnostic**. Keep immediate release on disable and
  session interruption. No delayed teardown or log suppression. The
  control probe and logs are in `.dev/c10/control/`.
