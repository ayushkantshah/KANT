# Dependency inventory · KANT 10A

Host checked locally on Ubuntu 26.04.1, Wayland, GNOME Shell 50.1. Counts
refer to unique GI namespaces, irrespective of how many files import them.
There are 13 across the extension and preferences, zero additional
third-party runtime frameworks and zero bundled libraries. This is not
a count of transitive Debian packages.

| Boundary | Required parts | Evidence and role |
|---|---|---|
| GNOME Shell | Shell, St, Meta, Mtk, Clutter | GNOME Shell 50.1 and Mutter 18 libraries. Shell supplies applications, desktop activation, compositor, modal grabs, blur, snapshots, barriers and actor animation. |
| Shared GNOME platform | Gio, GLib, Atk, Pango | Application metadata, session bus, settings, event sources, accessibility and text. GJS 1.88.0 runs the modules. |
| Preferences and offline configuration | Gtk 4.22.4, Gdk 4, Adw 1.9.1, GioUnix | GNOME's extension preferences host loads these on demand. GioUnix checks the desktop entry. The backup CLI uses the same GTK accelerator parser without display initialization. The host provides the extension base class and Shell version. |
| Native activation | Bash, coreutils, gdbus, gnome-extensions | Development CLI uses readlink and dirname, libglib2.0-bin and gnome-shell. An existing session bus is required. No KANT daemon. |
| Development | Python 3, python3-gi 3.56.2, GLibUnix, dbus-daemon, dbus-bin, libglib2.0-bin, mutter-devkit | The supervisor uses Gio file monitors, a private bus, schema compilation, keyfile settings, Linux process groups and pidfds. Shell launches the devkit from mutter-dev-bin. Git is needed for source history. |
| Testing | desktop-file-utils 0.28, GJS, Bash, Python and the above devkit | desktop-file-validate, isolated Shell and GTK tests. Test scripts also use standard grep, tee, mktemp, touch and Linux procfs. Ubuntu Dock is required only for the Dock-specific probe. |
| Audit only | tar, sha256sum, dpkg-query, gresource, Python standard library, GJS Reflect.parse, ImageMagick and Pillow | Inventory, local snapshot, installed API inspection, syntax and file checks. No package installation. |

## Native boundaries

The installed Shell resources were inspected using gresource. Shell's
layout manager updates monitor geometry before refreshing its native
corners. Both branches of that refresh emit hot-corners-changed before
monitors-changed. PopupMenuManager disconnects the menu and releases its
grab on menu destruction. The native extension service owns the
Adw.PreferencesWindow, releases it on close-request and rejects duplicate
windows. Shell's accelerator API can reject individual conflicting grabs.
These observations apply to the tested Shell version.

Shell.AppSystem and parental controls own the catalogue and visibility.
KANT projects a sorted, filtered view and uses Shell.App for activation.
Offline layout tools need Gio.AppInfo because Shell is absent there.
The icon theme resolves GIcons and St creates separate actors for each
parent. The grid, search ranking, logical page anchors and reversible
drag previews are custom because those semantics are specific to KANT.
GTK, St and Clutter handle text, accessibility, native input and drawing.
The project contains no desktop file parser, font renderer, custom
compositor, web runtime, bundled fonts, wallpaper or image codec.

For later distribution evaluate gnome-shell (50 series), gjs,
libglib2.0-bin, bash, coreutils and the Ubuntu providers of GTK 4 and
Adwaita introspection. Resolve their transitive dependencies at packaging
time. The stock desktop provides them in this environment. Dock remains
optional. Do not ship the devkit launcher as a production activation
command until its private bus discovery has been replaced with a separately
reviewed distribution entry point. No packages were built or installed.
