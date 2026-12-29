# Runtime manifest and development inventory

All paths are relative to KANT. Byte counts use ordinary file contents,
excluding directory blocks, version history and build outputs. Before is
8117496. After is the audited tree. The audit documents themselves are
listed separately to avoid making their sizes self-referential.

## Candidate distribution inputs

Use an explicit allowlist. The Shell extension tree retains relative
module paths. Include its schema XML and arrange schema compilation in
the eventual distribution workflow. The desktop file needs the reverse
DNS SVG under hicolor/scalable/apps and the panel needs kant-symbolic.svg
under hicolor/symbolic/apps. The desktop entry and CLI are coupled via
Exec. **bin/kant is currently a development-only bus client**. Its bytes
are included conservatively in the estimate, but it cannot ship unchanged.
The four entry surfaces are extension.js, prefs.js, bin/kant and the
desktop entry. The latter two are the same activation path.

| Input | Role | Before bytes | After bytes |
|---|---|---:|---:|
| `bin/kant` | runtime | 2466 | 2466 |
| `extension/extension.js` | runtime | 2335 | 2369 |
| `extension/prefs.js` | runtime | 448 | 448 |
| `extension/src/appGrid.js` | runtime | 17418 | 17407 |
| `extension/src/appRegistry.js` | runtime | 2054 | 2054 |
| `extension/src/arrangement.js` | runtime | 3426 | 3426 |
| `extension/src/background.js` | runtime | 4539 | 4350 |
| `extension/src/config/backup.js` | runtime | 6120 | 6975 |
| `extension/src/config/values.js` | runtime | 806 | 806 |
| `extension/src/drag.js` | runtime | 21015 | 20987 |
| `extension/src/dragVisuals.js` | runtime | 4124 | 4124 |
| `extension/src/folderMenu.js` | runtime | 9447 | 9447 |
| `extension/src/folderPanel.js` | runtime | 6767 | 6767 |
| `extension/src/folders.js` | runtime | 10648 | 11340 |
| `extension/src/integration/activation.js` | runtime | 3466 | 3466 |
| `extension/src/integration/dbusService.js` | runtime | 1420 | 1420 |
| `extension/src/integration/gestures.js` | runtime | 2472 | 2472 |
| `extension/src/integration/hotCorners.js` | runtime | 3797 | 3844 |
| `extension/src/integration/keybindings.js` | runtime | 3525 | 3600 |
| `extension/src/integration/panelButton.js` | runtime | 3199 | 3199 |
| `extension/src/launcher.js` | runtime | 21318 | 21249 |
| `extension/src/layout.js` | runtime | 2775 | 2775 |
| `extension/src/motion.js` | runtime | 4811 | 4801 |
| `extension/src/preferences/catalog.js` | runtime | 8030 | 8030 |
| `extension/src/preferences/controls.js` | runtime | 3225 | 3225 |
| `extension/src/preferences/data.js` | runtime | 4091 | 4192 |
| `extension/src/preferences/shortcuts.js` | runtime | 3055 | 3030 |
| `extension/src/preferences/window.js` | runtime | 8563 | 8940 |
| `extension/src/search.js` | runtime | 11772 | 12290 |
| `extension/src/searchIndex.js` | runtime | 6211 | 6252 |
| `extension/src/settings.js` | runtime | 1779 | 1861 |
| `extension/stylesheet.css` | runtime | 2577 | 2577 |
| `extension/metadata.json` | schema/metadata | 250 | 250 |
| `extension/schemas/org.gnome.shell.extensions.kant.gschema.xml` | schema/metadata | 12289 | 12289 |
| `data/icons/io.github.kant.Launcher.svg` | assets | 1397 | 1397 |
| `data/icons/kant-symbolic.svg` | assets | 229 | 229 |
| `data/io.github.kant.Launcher.desktop` | assets | 273 | 273 |

## Excluded source files

These inputs are for development, verification and documentation only.

| Path | Role | Before bytes | After bytes |
|---|---|---:|---:|
| `scripts/config` | scripts | 772 | 772 |
| `scripts/config.js` | scripts | 887 | 887 |
| `scripts/dev` | scripts | 154 | 154 |
| `scripts/layout` | scripts | 820 | 820 |
| `scripts/layout.js` | scripts | 2135 | 2135 |
| `scripts/preferences` | scripts | 690 | 690 |
| `scripts/session.py` | scripts | 11491 | 11747 |
| `scripts/settings` | scripts | 1024 | 1024 |
| `scripts/settings-reference.js` | scripts | 1620 | 1620 |
| `scripts/test` | scripts | 2463 | 2463 |
| `scripts/test-preferences` | scripts | 932 | 932 |
| `tests/model.js` | tests | 4631 | 4631 |
| `tests/preferences-cycles.py` | tests | 2286 | 2286 |
| `tests/preferences-shared.js` | tests | 1754 | 1754 |
| `tests/preferences.js` | tests | 6081 | 6726 |
| `tests/probe/drag.js` | tests | 9673 | 9673 |
| `tests/probe/extension.js` | tests | 12865 | 13032 |
| `tests/probe/folders.js` | tests | 13240 | 13240 |
| `tests/probe/glass.js` | tests | 7831 | 7902 |
| `tests/probe/integration.js` | tests | 12987 | 13474 |
| `tests/probe/metadata.json` | tests | 155 | 155 |
| `tests/probe/motion.js` | tests | 10392 | 11088 |
| `tests/probe/search.js` | tests | 13527 | 13527 |
| `tests/search.js` | tests | 4062 | 4062 |
| `README.md` | docs | 46016 | 46920 |
| `SETTINGS.md` | docs | 12099 | 12099 |
| `.gitignore` | repository | 55 | 55 |

Also exclude README and settings documentation from runtime, all of
docs/audit (phase-10a-report.md, runtime-file-manifest.md,
dependency-inventory.md, registrations.md and known-issues.md),
.git, .dev and any local compiled schema or Python cache. No tracked
file was removed. No tracked content hash was duplicated.

## Asset SHA-256

- `data/icons/io.github.kant.Launcher.svg` — `f3f1599b1787c26a94e6155738d37a638962cf80391c33cd3f68d323c4eebd24`
- `data/icons/kant-symbolic.svg` — `4d0d4c205202356c1ebb95a1b13ba61f77fb60d089fccbb2f19a2f69cd555214`
- `data/io.github.kant.Launcher.desktop` — `e259f36e307276c32cadca725fb7e0043d9064d1c209398338f5b9afb51e0c30`

## Local state and generated files

This is the complete classification of the ignored pre-audit inventory.
The path-by-path size and hash ledger stays private in
`.dev/a10/ignored.json`. All originals are in the private archive.
Timestamps, paths to personal apps and actual configuration values are
not part of the published manifest.

| Paths | Files | Bytes | Disposition |
|---|---:|---:|---|
| `.dev/*.log and out8` | 72 | 985104 | Historical logs, excluded |
| `.dev/*.png` | 6 | 459328 | Historic reference captures, preserve |
| `.dev/check-9.json` | 1 | 3977 | Local diagnostic or export, retain pending confirmation |
| `.dev/check-folder8.js` | 1 | 887 | Local diagnostic or export, retain pending confirmation |
| `.dev/config/` | 1 | 1315 | Interactive, preserve |
| `.dev/grid-keys` | 1 | 906 | Local diagnostic or export, retain pending confirmation |
| `.dev/pre-phase9-*/` | 1 | 1315 | Private recovery, preserve |
| `.dev/{drag,folder}-test/kant/` | 10 | 12762 | Test fixtures and recovery samples, preserve |
| `Duplicate logs and README fragment` | 8 | 47699 | Archived, removed from active tree |
| `extension/schemas/gschemas.compiled` | 1 | 9965 | Generated locally |

The post-audit .dev/a10 directory holds recovery, temporary copies,
test results, static analysis and comparison artifacts. It is never a
runtime input. No translation tree, raster assets, fonts, wallpapers,
DEB files or third-party frameworks are tracked. The only stylesheet
is loaded through GNOME's extension convention. All its class names have
JS consumers, including dynamically composed tile states. Keep focus,
hover, error, fallback and high contrast styling even where normal actor
styles override defaults.
