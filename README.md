# garage-door-3d-card

A [Home Assistant](https://www.home-assistant.io/) Lovelace custom card that renders your garage door as a 3D panel inside a doorway frame. Position is driven by a single tilt/angle sensor — at a glance you can see whether the door is open, closed, or somewhere in between.

| Closed | Moving | Open |
|--------|--------|------|
| ![Closed](screenshot-closed.png) | ![Moving](screenshot-moving.png) | ![Open](screenshot-open.png) |

---

## Features

- **3D perspective rendering** — the panel lifts and tilts back along a track as it opens, just like a real sectional door
- **Single sensor input** — provide one angle entity (whichever axis your sensor is mounted on)
- **Simple calibration** — just set the raw sensor reading at fully closed and fully open
- **Per-state door colours** — different colours for closed, open, and moving
- **Optional contact sensor** — wire up a binary door sensor for definitive open/closed confirmation, independent of the angle
- **Fully configurable display** — toggle name, status label, angle readout, and floor/ceiling grid independently
- **HA theme aware** — uses CSS variables for text, dividers, and accent colour

---

## Installation

### Manual

1. Download `garage-door-3d-card.js` and copy it to `<config>/www/garage-door-3d-card.js`
2. In Home Assistant go to **Settings → Dashboards → Resources → Add Resource**
   - URL: `/local/garage-door-3d-card.js?v=1`
   - Type: **JavaScript Module**
3. Reload the browser (hard reload: `Ctrl+Shift+R` / `Cmd+Shift+R`)

> **Updating?** After replacing the `.js` file, bump the version query string in the resource URL (`?v=2`, `?v=3`, …) to force the browser to fetch the new version.

### HACS (Custom Repository)

1. Open HACS → Frontend → ⋮ → **Custom repositories**
2. Add this repository URL, category **Lovelace**
3. Install *Garage Door 3D Card*
4. Reload the browser

---

## Configuration

### Minimal config

```yaml
type: custom:garage-door-3d-card
name: Garage Door
entity: sensor.garage_door_angle_y
closed_angle: 80
open_angle: 7
```

### Full config with all options

```yaml
type: custom:garage-door-3d-card

# ── Core ──────────────────────────────────────────────────────────
name: Garage Door                   # Card title
entity: sensor.garage_door_angle_y  # Angle sensor entity (required)

# ── Calibration ───────────────────────────────────────────────────
# Set these to the raw sensor readings at each extreme.
# Run the sensor to each position and note the value reported in HA.
closed_angle: 80    # Sensor reading when door is fully closed
open_angle: 7       # Sensor reading when door is fully open

# ── Optional contact sensor ───────────────────────────────────────
# A binary_sensor that gives a definitive open/closed state.
# When provided, it overrides the angle thresholds for the status
# label and door colour — useful if the sensor drifts at the extremes.
# Standard HA convention: state "off" = closed, "on" = open.
contact_entity: binary_sensor.garage_door_contact   # optional

# ── Door colours ──────────────────────────────────────────────────
# Each state gets its own colour. Omit any to fall back to door_color.
door_color: "#9aa5b8"           # Base / fallback colour
door_color_closed: "#9aa5b8"    # Colour when closed
door_color_open: "#4caf50"      # Colour when open   (green = all clear)
door_color_moving: "#ff9800"    # Colour while moving (orange = caution)

# ── Frame & scene ─────────────────────────────────────────────────
frame_color: "#5b6472"          # Doorway jambs and header
accent_color: "#4fb3ff"         # Top-edge stripe on the door panel
                                # Defaults to the HA theme primary colour

# ── Size (px — visual proportions only, does not affect card layout) ──
door_width: 240
door_height: 160
door_depth: 14

# ── Display toggles ───────────────────────────────────────────────
show_name: true       # Card title
show_status: true     # "Open" / "Closed" / "51% open" label
show_value: true      # Raw angle reading, e.g. "43.2°"
show_ground: true     # Floor and ceiling reference grid

# ── Tap behaviour ─────────────────────────────────────────────────
tap_entity: sensor.garage_door_angle_y   # Opens more-info for this entity
```

---

## Calibration guide

1. **Close the door fully.** In Home Assistant, check the state of your angle sensor. Note the value — this is `closed_angle`.
2. **Open the door fully.** Note the sensor value again — this is `open_angle`.
3. Enter both values in your card config. The card maps sensor readings linearly between the two, so intermediate positions show the correct percentage.

> The card works regardless of which physical axis your sensor uses, and regardless of whether the angle increases or decreases as the door opens — it just needs the two endpoint values.

### Choosing the right sensor axis

Most tilt sensors report separate X, Y, Z angle entities. Pick whichever axis shows the largest change between closed and open — typically 70–90° of travel. The other axes can be ignored entirely.

---

## Preview tool

Open `preview.html` in any browser (both files must be in the same folder). It gives you live sliders and colour pickers to dial in your calibration values before touching HA, and generates the YAML to paste when you're happy.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Card shows old version after update | Bump `?v=N` in the resource URL and hard-reload |
| Door shows "Open" when closed | Swap `closed_angle` and `open_angle` values |
| Door only shows 0% or 100%, never in-between | Confirm the correct sensor axis — try X, Y, Z in turn |
| Status flickers between Closed/Moving near the endpoint | Add a `contact_entity` for definitive endpoint detection |
| "unavailable" warning shown | Sensor entity ID is wrong or the device is offline |

---

## Sensor compatibility

Any sensor that reports an angle in degrees as its state works. Tested with:

- **Aqara MCCGQ11LM** cube / tilt sensor via Zigbee2MQTT
- Any sensor reporting `sensor.*_angle_x/y/z` style entities

---

## Contributing

Pull requests welcome. Please open an issue first for any significant changes.

---

## Licence

MIT
