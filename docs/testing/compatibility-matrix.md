# Phase 10C compatibility matrix

Tested locally on 28 December 2026. Ubuntu 26.04.1 LTS, kernel
7.0.0-48-generic, Shell and Mutter 50.1, GJS 1.88.0, i5-4570,
Haswell i915 render node and 7,528,916 KiB of kernel-visible memory.
The test server used Mutter's Wayland headless backend with GBM and
no physical mode setting. It had its own bus, socket, home, test
keyfile, layout and discovery fixtures. The host remained in use.

| Area | Evidence | Limits |
|---|---|---|
| Shell 50.1 on this Ubuntu machine | Actual private Shell, Clutter, St, GJS, GTK4 and Adwaita | No claim for other distributions, Shell versions, drivers or GPUs |
| Desktop integration | Native Ubuntu Dock in the private Shell on left, right and bottom, pin/unpin, icon resolution, panel and activation without Dock | No host extension, favorites or shortcut modifications |
| Discovery | 112 distinct IDs in the dual-monitor fixture session. 59 system desktop entries, 8 Snap, 1 Flatpak, 44 synthetic, classified by desktop file path | No distinction between APT and direct .deb origin from a .desktop file. No installation or real package removal |
| Fixtures | Duplicate names with unique IDs, Hindi, emoji, punctuation, long names, missing icon, missing executable, NoDisplay and hidden entries | Harmless touch command for native activation. Missing target filtered and unavailable ID rejected. No arbitrary real application launches |
| Controls | Panel, CLI and D-Bus open, close, toggle, status, prefs, help, version, shortcut registration and removal, conflict rollback, modal refusal | Virtual seat events and handler calls. Physical shortcuts and touchpad recognition pending |
| Corner and gesture | Callback activation, cancellation, pinch steps and cleanup in nested Shell | Physical pressure and hardware gesture delivery pending |
| Actual offscreen geometry | 1366×768 and 768×1024 side by side at (0,0) and (1366,0), actor bounds checked on both | Fixed virtual monitors. No real mixed-scale hotplug |
| Mathematical geometry | 1024×768, 1280×720, 1366×768, 1600×900, 1920×1080, 1920×1200, 2560×1440, 3440×1440, 3840×2160 and 768×1024. Each at 1, 1.25, 1.5, 1.75 and 2 with three profiles and two pagination positions | 300 cases check capacity, bounds, pairwise separation and header/footer exclusion. Text rasterization and real fractional scaling remain unverified |
| Other synthetic actor tests | 12 grid, 12 folder and 16 search geometry inputs, 20 GTK extreme configurations | Synthetic dimensions are distinct from actual output modes |
| Background | Plain, wallpaper, cached, live and adaptive, pixel sampling on changing backgrounds, isolated wallpaper change, capture restriction, refresh, tint and radius limits | Forced preparation failure is injected. No live host screenshots |
| Animation | 100 opening/closing and 100 slide measurements, interruption, reduced motion, extreme speed, zero timings, hover and press, no remaining transitions at end | Headless paint intervals cannot certify display smoothness |
| Interruption | Immediate disable, closing, search, open folder, dragging and preferences. Simulated inactive session, lock, sleep preparation, workspace and monitor callbacks | Host session state and power management never changed |
| Persistence | Isolated GSettings keyfile across processes, native schema ranges, layout and backup files, simulated write faults | No full disk, actual power interruption or cross-store atomicity claim |
| Unsupported | Single Super override and a global touchpad pinch to open are outside the implemented contract | No new features or runtime dependencies added |
