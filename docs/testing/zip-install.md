# KANT • Standalone ZIP verification

29 December 2026 • Ubuntu 26.04.1 LTS • GNOME Shell 50.1 • Wayland

## 1.0.0 · GNOME revision 10

The standalone ZIP targets Shell 50 and retains the UUID `kant@local`.
It contains 38 files, 72,273 compressed bytes and 226,783 bytes before
compression. With GNOME's compiled schema the installed files total
236,834 bytes. This is a sum of file lengths, excluding local settings,
layouts and filesystem overhead.

SHA-256 `197d8dd5f0e859b65b0f286410e395ea8d59249fd7e647af1d8f24c8a43cef6f`.
Rebuilding with `./scripts/pack` produced an identical ZIP. Share the
[installation guide](../INSTALL.txt) and checksum alongside it.

- The [clean install](../../.dev/zip-test-zftl59/session.log) used GNOME's
  installer and a new headless Shell profile. Every installed source
  file matched the archive and GNOME compiled the schema. KANT rendered
  Frosted by default. The open grid followed a temporary desktop entry
  as it was added and removed. Show Name hid and restored the grid labels.
- The panel icon opened the launcher and its menu opened preferences.
  Preferences also opened while the panel button was hidden. Selecting
  Original persisted through disable and re-enable. Uninstall removed
  the private extension directory.
- In another temporary home, installing the previous Frosted 0.9.0 ZIP,
  saving Original and disabling Show Name, then installing 1.0.0 with
  `--force` preserved both choices. All installed release files matched
  the new archive. This isolated installer check used a keyfile backend.
- The [regression run](../../.dev/qa-3ivJk1/results) covered settings
  recovery, 10,000 layout operations, 300 grid configurations, icon
  rendering inputs and lifecycle checks on two virtual monitors.
  The separate development integration test passed 100 toggles,
  disable and re-enable. It also exercised the optional CLI and desktop
  entry, both excluded from the ZIP.

The headless tests cannot certify physical touchpads, monitor hotplug
or a real lock and resume cycle. The preferences host still emits the
[known introspection warning](bug-fix-report.md). The immediate teardown
stress case can log the documented Clutter allocation warning. A forced
preparation failure and conflicting shortcut are deliberate test inputs.
The [foreground checklist](foreground-validation.md) describes the
remaining hardware coverage. No host installation was performed.

## 0.9.0 · Frosted default build

The updated `dist/kant@local.shell-extension.zip` contains 38 files,
72,190 compressed bytes and 226,636 bytes before compression. Its SHA-256
is `31b8e010a3df237f32f064c65647f625ca49bb8f8f7c458c90a269881b6c2390`.

A [fresh headless install](../../.dev/zip-test-a0FuZf/session.log) passed
with Frosted rendered and Show Name enabled. The panel icon opened the
launcher and preferences. Switching to Original persisted across disable
and re-enable. The [icon and preferences tests](../../.dev/qa-gWv0fL/results)
also verified icon-only zoom, hiding and restoring app and folder names,
and hiding names inside folders.

## 0.9.0 · Earlier Original default build

The earlier tested artifact was `dist/kant@local.shell-extension.zip`, with 38 files,
72,252 compressed bytes and 227,043 bytes before compression. Its SHA-256
is `5d4a704c47f4d6adf96f3f758fe3284ed0b1dff4b9c890d4343368ae85aa0441`.
See the [installation and build instructions](../../README.md#standalone-zip-for-gnome-shell-50).

Both the headless and visible Mutter Devkit tests used a new private HOME,
XDG directories, settings keyfile and session bus. The standard
`gnome-extensions install` command installed the ZIP before Shell startup.
The test compared the installed bytes to the archive, verified compilation
of the schema and checked the path used by the running extension. The
profile contained no developer CLI, KANT desktop entry or theme links.
A separate temporary test extension drove the private seat. The profiles
were removed after their sessions exited.

| Check | Result |
|---|---|
| Fresh enable and Original default | Passed |
| Local panel SVG, hover tooltip and primary click | Passed |
| Secondary click → KANT Preferences… | Passed |
| Preferences with panel button hidden through `gnome-extensions prefs kant@local` | Passed |
| Settings persistence through disable and re-enable | Passed |
| Frosted rendering and final disable | Passed |

On a separate headless installation of the identical ZIP, a virtual
pointer switched Remember last page on and back, verified both changes
in Shell, clicked Preview KANT and checked focus return after dismissing
the launcher. The extra coordinate-based check used the stock 1366 × 768
test display. The normal regression suite also passed 130 preference
controls and resets, 50 preferences window cycles and 100 launcher toggles.

The first tests uncovered an unsupported tooltip option. Removing it and
testing the actual tooltip resolved that error. The final runs had no JS
exceptions or Clutter errors. Logs include nonfatal platform warnings about
Adw.PreferencesWindow visible-page introspection and private desktop portal
services. Testing covered GNOME 50.1 only. There was no host installation,
other-version test or upload.

Local evidence in ignored directories

- [Visible session](../../.dev/zip-test-4kdTyJ/session.log), [panel](../../.dev/zip-test-4kdTyJ/tooltip.png), [menu](../../.dev/zip-test-4kdTyJ/menu.png), [preferences](../../.dev/zip-test-4kdTyJ/preferences.png)
- [Headless session](../../.dev/zip-test-4KAtbq/session.log)
- [Preferences and preview check](../../.dev/u-bXAT/.dev/zip-test-l6iCS6/session.log)
- [Regression results](../../.dev/qa-Mi6l8G/results)
