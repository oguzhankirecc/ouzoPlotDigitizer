# ouzoPlotDigitizer — User Guide

ouzoPlotDigitizer extracts numbers from a chart image (a paper, a report, a screenshot). It runs
in the browser; nothing to install, and your image is never uploaded anywhere.

> Türkçe: [kullanim-kilavuzu.md](kullanim-kilavuzu.md)

## Contents

1. [Getting started](#1-getting-started)
2. [Opening an image](#2-opening-an-image)
3. [Calibration](#3-calibration)
4. [Series](#4-series)
5. [Manual drawing tools](#5-manual-drawing-tools)
6. [Editing](#6-editing)
7. [Colour, snap and auto extraction](#7-colour-snap-and-auto-extraction)
8. [Export](#8-export)
9. [Saving projects](#9-saving-projects)
10. [Shortcuts](#10-shortcuts)
11. [Limitations and tips](#11-limitations-and-tips)
12. [Using it on a phone](#12-using-it-on-a-phone)

## 1. Getting started

- Open the app in your browser. After the first visit it **works offline**; the browser's
  "Install app" option adds it to the desktop or home screen.
- To try it, press **Open the example project** on the empty screen: a calibrated chart with a
  curve and a point series.
- **Help** in the top bar (or `?`) shows the short steps and the shortcuts; **English / Türkçe**
  switches the language.
- **Start the tutorial** (on the empty screen and in Help) walks through every tool; without an
  image it opens the example project first. You can try the tools during the tour and leave it
  any time with **Close tutorial**.
- Your work is **saved in the browser automatically**: close the page and carry on later. For a
  lasting copy, **Save** the project to a file.
- When a new version has been downloaded, a "A new version is ready" banner appears; **Reload**
  is safe.

## 2. Opening an image

Three ways: **drag and drop** the image onto the canvas, paste it with **Ctrl+V**, or **Open
image**. Any format the browser can show works (PNG, JPEG, WebP, GIF, SVG…).

View: the **wheel** zooms at the cursor; **Space + drag** or the **middle button** pans; **Fit**,
**100%**, **+ / −** are on the toolbar. Zoomed in far, pixels stay sharp and a pixel grid
appears. While you drag a point, a **loupe** shows the spot magnified; it also follows a point
you nudge with the arrow keys (moving the mouse brings it back to the cursor).

## 3. Calibration

Once an image is open the **Calibrate (C)** tool is active.

1. Click two points on the x axis (X1, X2) and two on the y axis (Y1, Y2). X1 and Y1 are often
   the same origin; click the same spot twice.
2. Type each point's **value** in the card on the right. Either a point or a comma works as the
   decimal separator.
3. For a **logarithmic** axis choose "Logarithmic" (values must be positive).
4. **Done**. The status bar shows "Calibrated ✓" and the cursor's data coordinates.

You can drag the points later, or select one and nudge it with the arrow keys. The markers
also show in the **Select (V)** tool: clicking one switches to Calibration with that point
selected, and pressing and dragging moves it straight away. When the
calibration changes, all data is recomputed (points are stored in pixels).

## 4. Series

The left panel lists the series (name, colour, visible, locked, delete) and the parts of the
active series. **+ New series** adds one. Drawing goes into the active series; with no series,
"Series 1" is created by the first drawing. Locked or hidden series cannot be drawn on.

Each part in the part list has **◉** (hide / show) and **×** (delete) buttons. Clicking a part's
name selects it; the selected part is marked in the list with a stripe in the series colour and on
the canvas with the same **bright blue glowing outline** for every series; points selected one by
one get a glowing blue ring. A hidden part is not drawn and cannot be clicked, but it is still
exported (like a hidden series). Ctrl+Z brings a deleted part back.

## 5. Manual drawing tools

| Tool | Use |
|---|---|
| **Point (P)** | Each click adds a point and selects only that point (the arrow keys move it). Clicking an existing point selects it instead of adding one; drag it to move it. |
| **Line (L)** | Two clicks (or press-drag-release) draw a line segment. |
| **Curve (S)** | Clicks place control points; click the last one again or press **Enter** to finish, **Esc** cancels. While drawing, **Ctrl+Z** takes back the last click. |
| **Freehand (F)** | Hold and draw; on release it becomes a curve. The **Smoothing** slider sets how many control points it keeps and refits the last stroke. |

In the Line and Curve tools, pressing an existing point before a shape is started also selects
and drags it; while a shape is being drawn, every click belongs to it.

Lines and curves give **N** data points, evenly spaced by arc length. Change N in the part card
or with `+` / `−`.

## 6. Editing

With **Select (V)**:

- Click a part to select it; the **part card** opens on the right (N, detached points, joints,
  order, reverse direction).
- Drag a vertex (end, control point); **Shift+click** adds to the selection; dragging on empty
  canvas makes a **box selection**.
- Arrow keys nudge the selection by 1 screen pixel (**Shift**: 10).
- **Delete** removes the selection. **Double-click** or **Alt+click** on a curve inserts a control
  point (in the Select tool and, between curves, in the Curve tool).
- Dropping a part's end on another part's end makes a **joint**: **corner** or **tangent**
  (smooth). Split it or change its kind in the card.
- **Detach points** lets you edit a part's sample points one by one.
- A single point's x/y can also be typed in the card.
- **Ctrl+Z / Ctrl+Y** undo / redo everything, **point by point**: the last click of a shape being
  drawn, the last control point of a finished curve, the last point of the Point tool. A line, a
  freehand stroke and an auto extraction are one step each.

## 7. Colour, snap and auto extraction

- **Eyedropper (I):** click a line in the image, or one of the **Colours in the image** swatches in
  the card (the 6 main colours besides the background); the colour becomes the active series' line
  colour. The **Tolerance** slider sets how similar a colour still counts; matching pixels are
  highlighted in blue and counted in the card.
- **Snap (G):** while on, dropped points (points, line ends, curve controls, a dragged vertex,
  calibration points) land on the **centre** of the nearest line. The series' line colour is
  used when set; otherwise the line standing out from the background. With snap on, a finished
  **curve** or **freehand** stroke also follows the line all along: its controls move onto the
  line and controls are added where the curve strays more than 1 pixel (in the Curve tool this is
  one more undo step).
- **Auto (A):** **click** a line in the image (picks its colour), optionally **drag** to add search
  areas (to leave out axes, grid, legend). The card's area tool is **Rectangle** or **Brush** (with a
  size slider); each drag adds an area and **all areas are searched together** (e.g. two rectangles
  and a brush stroke). **Remove last** / **Clear all**; with no area the whole image is searched.
  Then choose the mode and press **Extract**:
  - **Curve:** each detected line becomes an editable curve part.
  - **Raw points:** N evenly spaced points on the line.
  - **Markers:** the centre of each marker (circle, square…) becomes a point.

  **Extract** first shows the result as a **dashed preview**; nothing is added to the series yet.
  The card says "N parts found": **Add to series** appends them after the series' existing parts
  (one undo step), **Discard** drops them. So you can extract one area, add it, clear the area,
  extract another and add that to the same series too; what was added before stays. Dashed
  lines come out as one part; where two lines of the same colour cross, each goes straight on.
- **Extract all colours…:** this button on the card asks which of the **Colours in the image** to
  use (the colour most likely to be the axes, near-black, is off by default) and extracts each
  into a series of its own; search area, mode and N come from the active series. Progress shows as
  "3 / 5" and **Cancel** stops it. A colour with no result gets no series and is named in the
  summary. The whole thing is **one undo step**.

## 8. Export

The **Export** window shows every series as a table:

- **Decimal separator** (point/comma), **digits**, **layout** (wide: two columns per series;
  long: series, x, y).
- **Copy to clipboard** (paste into Excel/Sheets) or **download CSV**.
- A series' order is set in the part card: **by x** (default) or **along the path** (for loops,
  hysteresis).

- **Sampling:** *N points along the curve* (default) or **At given x values**. For the latter type
  the x values as a range (`0:5:100`, geometric `1:*10:10000`) or a list (`1, 2, 5, 10`; spaces,
  `;` or a comma followed by a space separate, a lone comma is a decimal mark); all series go into
  one table with the shared x values. An x outside the drawn curve is left empty; where the curve
  crosses x more than once, the wide layout writes the first crossing and the **long** layout gives
  each its own row. Values are **read off the curve**, never extrapolated.
- **Read at x:** the toolbar button opens a small card; type an x and each series' y there shows,
  with a vertical guide line on the canvas.

Export needs a calibration.

## 9. Saving projects

**Save** downloads the project (image included) as a `.ouzoplot.json` file; **Open project**
loads it back. The file holds the calibration, series, parts, joints, colour/tolerance/area
settings and export settings.

**Close image** ends the work and returns to the empty screen. With unsaved changes it asks first:
**Save and close**, **Close without saving** or **Cancel**. The closed work is also removed from the
browser's autosave.

## 10. Shortcuts

| Key | Action |
|---|---|
| V C P L S F I A | Select, Calibrate, Point, Line, Curve, Freehand, Eyedropper, Auto |
| G | Snap on/off |
| Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) | Undo (point by point) / redo |
| Delete, Backspace | Delete the selection |
| ← ↑ → ↓ (Shift: 10) | Nudge the selection by 1 screen pixel |
| + / − | N of the selected part |
| Enter / Esc | Finish / cancel drawing; Esc also clears the selection |
| Space + drag, middle button | Pan |
| Wheel | Zoom |
| ? | Help |

## 11. Limitations and tips

- Auto extraction scans the image **column by column**: curves that turn back in x (closed
  loops) do not come out as one part; extract them by hand or in pieces.
- If grid or axis lines of the same colour get mixed in, narrow the search area or lower the
  tolerance.
- Overlapping markers are detected as one point.
- If the browser cannot read the image's pixels (rare), the colour tools are off; the manual
  tools still work.
- If browser storage is full, an "Autosave failed" warning appears: **Save** the project to a file.

## 12. Using it on a phone

- **Two fingers** zoom and pan; a second finger cancels any drawing or drag that had just begun.
- With **Point, Line and Curve**, the point is placed **where you lift your finger**. The loupe
  floats **above your finger**, so you can slide to adjust before lifting.
- The **Arrow pad** (always on for touch screens; the toolbar's **Arrow pad** button hides it) sits at
  the top right as ▲▼◀▶: 1 pixel per press for the selected point or calibration point, **×10** for
  10. A point you just placed is selected; with nothing selected the arrows are greyed out.
- Below 800 px wide, the series panel opens as a drawer with **☰**, cards open at the bottom and the
  toolbar scrolls sideways (swipe it for Eyedropper, Auto, Read at x…). **Fold cards** on top of the
  cards leaves only their titles so the image shows. Buttons and handles are larger on touch screens,
  and shortcut letters are hidden.
- Use the browser's "Add to home screen" to install it like an app; it works offline.
