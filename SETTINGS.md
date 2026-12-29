# KANT settings reference

The table uses stored values. The window displays decimal opacity, brightness, threshold and scale values as percentages. Durations use milliseconds and dimensions use logical pixels. Animation speed is a multiplier.

## General

### Launcher

New layouts start in alphabetical order. Custom positions are preserved.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Open on | `monitor-policy` | `"pointer"` | pointer, primary, focused |
| Remember last page | `remember-page` | `false` | true, false |
| Close after launching an app | `close-on-launch` | `true` | true, false |
| Close on empty space click | `close-on-empty` | `true` | true, false |
| Keyboard navigation | `keyboard-navigation` | `true` | true, false |
| Place new applications | `new-apps` | `"end"` | end, start |

### Performance

With automatic blur, Efficiency uses wallpaper, Balanced uses a snapshot and Quality uses live blur. Adaptive starts cached and lowers detail after slow transitions. Explicit blur modes take priority.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Performance profile | `performance-profile` | `"adaptive"` | efficiency, balanced, quality, adaptive |
| Adapt to slow frames | `adaptive-enabled` | `true` | true, false |
| Reduce decorative motion | `reduced-motion` | `false` | true, false |

### Top panel

Right-click the KANT button to open preferences.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Show panel button | `panel-button-enabled` | `true` | true, false |
| Button style | `panel-button-mode` | `"icon"` | icon, text, hidden |
| Button position | `panel-button-position` | `"left"` | left, center, right |
| Show tooltip | `panel-tooltip` | `true` | true, false |

### Hot corners

Push into an outer corner and pause. Activities corners and shared edges are reserved.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Enable hot corner | `hot-corner-enabled` | `false` | true, false |
| Corner | `hot-corner-position` | `"bottom-left"` | bottom-left, bottom-right, top-left, top-right |
| Hot corner size | `hot-corner-size` | `4` | 1 – 32 |
| Activation delay | `hot-corner-delay` | `250` | 0 – 5000 |
| Reactivation delay | `hot-corner-cooldown` | `500` | 0 – 5000 |
| Disable over fullscreen windows | `fullscreen-suppression` | `true` | true, false |

## Appearance

### Application icons

Show Name controls the text beneath app and folder icons.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Icon Style | `icon-style` | `"frosted"` | original, frosted |
| Show Name | `show-labels` | `true` | true, false |

### Background

Wallpaper blurs the desktop image. Cached captures once per opening. Live follows desktop changes and costs more GPU time. Mode and resolution apply on next opening. Saturation and quarter resolution are unavailable.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Blur background | `blur-enabled` | `true` | true, false |
| Blur mode | `blur-mode` | `"auto"` | auto, cached, live, wallpaper |
| Blur strength | `blur-radius` | `32` | 0 – 100 |
| Brightness | `brightness` | `0.85` | 0.1 – 1 |
| Snapshot resolution | `snapshot-scale` | `"half"` | half, native |
| Tint color | `tint-color` | `"#000000"` | #RRGGBB |
| Tint opacity | `tint-opacity` | `0.15` | 0 – 1 |

### Name text

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Label size | `label-size` | `14` | 8 – 28 |
| Label color | `label-color` | `"#ffffff"` | #RRGGBB |
| Label opacity | `label-opacity` | `1` | 0 – 1 |
| Label weight | `label-weight` | `"normal"` | normal, bold |
| Label shadow | `label-shadow` | `true` | true, false |

### Highlights

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Hover highlight | `hover-highlight` | `true` | true, false |
| Selection highlight | `selection-highlight` | `true` | true, false |
| Focus highlight | `focus-highlight` | `true` | true, false |

### Page indicators

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Show page indicators | `show-indicators` | `true` | true, false |
| Dot color | `dot-color` | `"#ffffff"` | #RRGGBB |
| Dot size | `dot-size` | `7` | 3 – 16 |
| Dot spacing | `dot-spacing` | `21` | 0 – 60 |
| Current page opacity | `dot-active` | `1` | 0 – 1 |
| Other pages opacity | `dot-inactive` | `0.43` | 0 – 1 |
| Indicator position | `indicator-position` | `"bottom"` | bottom, top |

## Layout

### Grid

Automatic layout fits the monitor. Custom values are upper limits. KANT reduces margins, rows, columns or icon size when space is tight. Apps remain in order.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Use custom grid | `custom-grid` | `false` | true, false |
| Icon size | `icon-size` | `96` | 32 – 192 |
| Grid columns | `grid-columns` | `7` | 3 – 15 |
| Grid rows | `grid-rows` | `5` | 2 – 10 |
| Column gap | `column-gap` | `32` | 0 – 120 |
| Row gap | `row-gap` | `24` | 0 – 120 |
| Margin top | `margin-top` | `16` | 0 – 200 |
| Margin bottom | `margin-bottom` | `12` | 0 – 200 |
| Margin side | `margin-side` | `48` | 0 – 300 |
| Icon to label spacing | `label-gap` | `8` | 0 – 40 |

### Folders

Single-app behaviour applies only when moving apps out of a folder.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Folder preview | `folder-preview` | `"three"` | three, two |
| Folder opening | `folder-opening` | `"zoom"` | zoom, fade |
| Keep single-app folders | `keep-single-folder` | `true` | true, false |
| Show folder title | `folder-title` | `true` | true, false |
| Folder title size | `folder-title-size` | `19` | 10 – 32 |
| Folder indicators | `folder-indicators` | `true` | true, false |
| Folder icon size | `folder-icon-size` | `88` | 32 – 192 |
| Folder columns | `folder-columns` | `4` | 2 – 12 |
| Folder rows | `folder-rows` | `3` | 1 – 10 |
| Maximum panel width | `folder-width` | `920` | 320 – 1500 |
| Maximum panel height | `folder-height` | `700` | 300 – 1200 |

### Folder appearance

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Folder color | `folder-color` | `"#232735"` | #RRGGBB |
| Folder opacity | `folder-opacity` | `0.9` | 0 – 1 |
| Dim behind folder | `folder-dim` | `0.58` | 0 – 1 |
| Folder radius | `folder-radius` | `32` | 0 – 90 |
| Folder border | `folder-border` | `true` | true, false |
| Folder border opacity | `folder-border-opacity` | `0.18` | 0 – 1 |

### Organisation

Locking prevents rearrangement and folder edits. Launching and search remain available.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Lock arrangement | `layout-locked` | `false` | true, false |
| Allow rearrangement | `drag-enabled` | `true` | true, false |
| Create folders by dragging | `drag-grouping` | `true` | true, false |
| Open folders on hover | `drag-open` | `true` | true, false |
| Turn pages at screen edges | `drag-edge` | `true` | true, false |
| Animate drag and drop | `drag-effects` | `true` | true, false |

### Drag and drop

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Drag distance | `drag-threshold` | `8` | 2 – 30 |
| Create folder delay | `drag-group-delay` | `450` | 100 – 1500 |
| Open folder delay | `drag-open-delay` | `650` | 100 – 2000 |
| Reorder preview delay | `drag-reorder-delay` | `120` | 0 – 500 |
| Leave folder delay | `drag-exit-delay` | `350` | 100 – 1500 |
| Edge switch delay | `drag-switch-delay` | `500` | 100 – 2000 |
| Drag scale | `drag-scale` | `1.1` | 1 – 1.4 |
| Reposition duration | `drag-shift-duration` | `180` | 0 – 600 |

## Motion

### Animations

The desktop’s reduced animation setting always takes priority. Higher speeds shorten transitions.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Enable animations | `animations-enabled` | `true` | true, false |
| Animation speed | `animation-speed` | `1` | 0.25 – 4 |
| Animation easing | `animation-easing` | `"default"` | default, linear, cubic, quart, in-out |

### Launcher transitions

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Opening duration | `opening-duration` | `250` | 0 – 1500 |
| Closing duration | `closing-duration` | `200` | 0 – 1500 |
| Opening scale | `opening-scale` | `1.12` | 1 – 1.5 |
| Closing scale | `closing-scale` | `1.12` | 1 – 1.5 |
| Background open duration | `background-open-duration` | `220` | 0 – 1500 |
| Background close duration | `background-close-duration` | `180` | 0 – 1500 |

### Icons and pages

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Hover scale | `hover-scale` | `1.06` | 1 – 1.3 |
| Press scale | `press-scale` | `0.94` | 0.7 – 1 |
| Hover duration | `hover-duration` | `120` | 0 – 1500 |
| Press duration | `press-duration` | `80` | 0 – 1500 |
| Return duration | `return-duration` | `150` | 0 – 1500 |
| Page duration | `page-duration` | `300` | 0 – 1500 |
| Indicator duration | `indicator-duration` | `150` | 0 – 1500 |

### Folders and search

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Folder open duration | `folder-open-duration` | `280` | 0 – 1500 |
| Folder close duration | `folder-close-duration` | `220` | 0 – 1500 |
| Search animation duration | `search-animation-duration` | `120` | 0 – 600 |

## Input

### Keyboard shortcuts

Select a shortcut to record it. Use Ctrl, Alt or Super. Rearrangement uses a function key inside KANT. GNOME keeps the single Super key.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Enable global shortcuts | `keyboard-shortcut-enabled` | `true` | true, false |
| Toggle KANT | `toggle-shortcut` | `["<Super><Alt>space"]` | accelerator array or empty |
| Open KANT | `open-shortcut` | `[]` | accelerator array or empty |
| Close KANT | `close-shortcut` | `[]` | accelerator array or empty |
| Open search | `search-shortcut` | `[]` | accelerator array or empty |
| Rearrange selected app | `rearrange-shortcut` | `["F6"]` | F1, F3–F12 or empty |

### Gestures

Four-finger pinch closes the main grid on supported touchpads. Global gestures remain with GNOME. Pinch to open is unavailable.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Pinch to close | `touchpad-gestures-enabled` | `false` | true, false |
| Gesture direction | `gesture-direction` | `"outward"` | outward, inward |
| Gesture threshold | `gesture-threshold` | `0.35` | 0.05 – 1 |
| Touchpad page scrolling | `touchpad-navigation` | `true` | true, false |
| Mouse wheel paging | `wheel-navigation` | `true` | true, false |

### Search

Search runs locally. Closing KANT always clears your query. Hide the bar to show it on demand with Ctrl+F or typing.

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Enable search | `search-enabled` | `true` | true, false |
| Always show search bar | `search-bar-visible` | `true` | true, false |
| Type to search | `type-to-search` | `true` | true, false |
| Highlight first result | `highlight-first` | `true` | true, false |
| Include apps inside folders | `search-members` | `true` | true, false |
| Match folder names | `folder-matching` | `true` | true, false |
| Fuzzy matching | `fuzzy-matching` | `true` | true, false |
| Abbreviation matching | `abbreviation-matching` | `true` | true, false |
| Keyword matching | `keyword-matching` | `true` | true, false |
| Description matching | `description-matching` | `true` | true, false |

### Search bar

| Control | GSettings key | Default | Accepted values |
|---|---|---|---|
| Search bar width | `search-bar-width` | `300` | 160 – 800 |
| Search bar height | `search-bar-height` | `36` | 28 – 64 |
| Search bar radius | `search-bar-radius` | `18` | 0 – 36 |
| Search bar opacity | `search-bar-opacity` | `0.12` | 0 – 1 |
| Search border opacity | `search-border-opacity` | `0.2` | 0 – 1 |
| Search text size | `search-text-size` | `14` | 10 – 24 |

The legacy single-super-key-enabled flag remains reserved and has no effect.
