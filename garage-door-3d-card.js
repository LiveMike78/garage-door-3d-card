/**
 * garage-door-3d-card.js
 *
 * A Home Assistant Lovelace card that renders a garage door panel as a
 * 3D box inside a doorway frame, driven by a single tilt/angle sensor.
 *
 * See README.md for full documentation.
 */

const VERSION  = "1.0.0";
const CARD_TAG = "garage-door-3d-card";

// Colour defaults
const DEFAULT_DOOR_CLOSED  = "#9aa5b8";
const DEFAULT_DOOR_OPEN    = "#9aa5b8";  // same as closed unless user sets it
const DEFAULT_DOOR_MOVING  = "#9aa5b8";
const DEFAULT_FRAME        = "#5b6472";

class GarageDoor3DCard extends HTMLElement {

  // ── Config ──────────────────────────────────────────────────────────────
  setConfig(cfg) {
    if (!cfg.entity)
      throw new Error("garage-door-3d-card: 'entity' is required");

    this.config = {
      // Core
      name:              "Garage Door",
      entity:            null,
      contact_entity:    null,   // optional binary_sensor for definitive open/closed

      // Calibration
      closed_angle:      0,
      open_angle:        90,

      // Appearance — door
      door_color:        DEFAULT_DOOR_CLOSED,
      door_color_closed: null,   // falls back to door_color
      door_color_open:   null,   // falls back to door_color
      door_color_moving: null,   // falls back to door_color

      // Appearance — frame / scene
      frame_color:       DEFAULT_FRAME,
      accent_color:      null,   // top-edge stripe; defaults to HA primary colour

      // Size  (px, visual only — does not affect HA layout)
      door_width:        240,
      door_height:       160,
      door_depth:        14,

      // Display toggles
      show_status:       true,   // Open / Closed / % label
      show_value:        true,   // raw angle reading
      show_ground:       true,   // floor + ceiling grid
      show_name:         true,   // card title

      // Tap behaviour
      tap_entity:        cfg.entity,

      ...cfg,
    };

    // Derived colour shortcuts used in _update()
    this._colClosed  = this.config.door_color_closed || this.config.door_color;
    this._colOpen    = this.config.door_color_open   || this.config.door_color;
    this._colMoving  = this.config.door_color_moving || this.config.door_color;

    this._lastRaw    = null;
    this._lastState  = null;  // "closed" | "open" | "moving"

    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._built = false;
    this._build();
  }

  getCardSize() { return 4; }

  static getStubConfig() {
    return {
      name:         "Garage Door",
      entity:       "sensor.garage_door_angle",
      closed_angle: 0,
      open_angle:   90,
    };
  }

  // ── Hass ────────────────────────────────────────────────────────────────
  set hass(hass) {
    this._hass = hass;
    if (!this._built) return;

    // --- angle sensor
    const angleState = hass.states[this.config.entity];
    const angleOk    = angleState &&
                       angleState.state !== "unavailable" &&
                       angleState.state !== "unknown";
    const raw = angleOk
      ? parseFloat(angleState.state)
      : (this._lastRaw ?? this.config.closed_angle);
    if (angleOk) this._lastRaw = raw;

    // --- optional contact sensor
    let contactState = null;
    if (this.config.contact_entity) {
      const cs = hass.states[this.config.contact_entity];
      if (cs && cs.state !== "unavailable" && cs.state !== "unknown") {
        contactState = cs.state; // "on" = open, "off" = closed (standard HA binary_sensor)
      }
    }

    const unavail = !angleOk;
    this._warning.style.display = unavail ? "inline" : "none";

    this._update(raw, contactState);
  }

  // ── Build DOM ────────────────────────────────────────────────────────────
  _build() {
    const root = this.shadowRoot;
    root.innerHTML = "";

    const style = document.createElement("style");
    style.textContent = this._css();
    root.appendChild(style);

    const card = document.createElement("ha-card");
    card.innerHTML = `
      <div class="header" id="header">
        <span class="name" id="name"></span>
        <span class="warning" id="w">&#9888; unavailable</span>
      </div>
      <div class="stage">
        <div class="scene">
          <div class="plane ground"  id="ground"></div>
          <div class="plane ceiling" id="ceiling"></div>
          <div class="box" id="jl"></div>
          <div class="box" id="jr"></div>
          <div class="box" id="hd"></div>
          <div class="box door" id="door"></div>
        </div>
      </div>
      <div class="footer">
        <div class="status" id="status"></div>
        <div class="value"  id="value"></div>
      </div>`;

    const cfg = this.config;
    card.querySelector("#name").textContent  = cfg.name;
    card.querySelector("#header").style.display = cfg.show_name ? "" : "none";
    card.querySelector("#status").style.display = cfg.show_status ? "" : "none";
    card.querySelector("#value").style.display  = cfg.show_value  ? "" : "none";
    if (!cfg.show_ground) {
      card.querySelector("#ground").style.display  = "none";
      card.querySelector("#ceiling").style.display = "none";
    }

    root.appendChild(card);

    this._card    = card;
    this._warning = card.querySelector("#w");
    this._status  = card.querySelector("#status");
    this._value   = card.querySelector("#value");
    this._door    = card.querySelector("#door");

    const W = cfg.door_width, H = cfg.door_height, D = cfg.door_depth;
    const JW = 16, JD = Math.round(D * 1.4), HDRH = 18;
    const jX    = W / 2 + JW / 2;
    const hdrCY = -(H / 2 + HDRH / 2);
    const jCY   = -HDRH / 2;
    const fc    = this._pal(cfg.frame_color);

    this._doorFaces = this._buildBox(card.querySelector("#door"), W, H, D, this._pal(this._colClosed), true);

    this._buildBox(card.querySelector("#jl"), JW, H + HDRH, JD, fc);
    card.querySelector("#jl").style.transform = `translate(-50%,-50%) translate3d(${-jX}px,${jCY}px,0)`;

    this._buildBox(card.querySelector("#jr"), JW, H + HDRH, JD, fc);
    card.querySelector("#jr").style.transform = `translate(-50%,-50%) translate3d(${jX}px,${jCY}px,0)`;

    this._buildBox(card.querySelector("#hd"), W + JW * 2, HDRH, JD, fc);
    card.querySelector("#hd").style.transform = `translate(-50%,-50%) translate3d(0,${hdrCY}px,0)`;

    const gnd  = card.querySelector("#ground");
    gnd.style.width = `${W*2.2}px`; gnd.style.height = `${H*1.3}px`; gnd.style.bottom = `${-(H/2)}px`;
    const ceil = card.querySelector("#ceiling");
    ceil.style.width = `${W*2.2}px`; ceil.style.height = `${H*1.1}px`; ceil.style.top = `${hdrCY - HDRH/2}px`;

    this._geom = { hdrCY, trackDepth: H * 0.92 };

    card.addEventListener("click", () => {
      const ev = new Event("hass-more-info", { bubbles: true, composed: true });
      ev.detail = { entityId: this.config.tap_entity };
      this.dispatchEvent(ev);
    });

    this._built = true;
    if (this._hass) this.hass = this._hass;
  }

  // ── Update ───────────────────────────────────────────────────────────────
  _update(raw, contactState) {
    const { closed_angle: C, open_angle: O } = this.config;

    // --- 0–1 progress from angle
    let t = (raw - C) / (O - C);
    t = Math.max(0, Math.min(1, t));

    // --- Determine logical state
    // Contact sensor overrides angle thresholds when available
    let state;
    if (contactState !== null) {
      // HA binary_sensor: "on" = open, "off" = closed
      state = contactState === "off" ? "closed" : "open";
    } else {
      state = t <= 0.02 ? "closed" : t >= 0.98 ? "open" : "moving";
    }

    // --- Door colour
    const targetColor =
      state === "closed" ? this._colClosed :
      state === "open"   ? this._colOpen   :
                           this._colMoving;

    if (state !== this._lastState) {
      this._repaintDoor(targetColor);
      this._lastState = state;
    }

    // --- Visual rotation: 0° = vertical (closed), 90° = flat (open)
    const visualAngle = t * 90;
    const { hdrCY, trackDepth } = this._geom;

    this._door.style.transform =
      `translate(-50%,-50%) ` +
      `translate3d(0,${hdrCY * t}px,${-trackDepth * t}px) ` +
      `rotateX(${visualAngle}deg)`;

    // --- Status label
    if (this.config.show_status) {
      this._status.textContent =
        state === "closed" ? "Closed" :
        state === "open"   ? "Open"   :
        `${Math.round(t * 100)}% open`;

      this._status.className = "status state-" + state;
    }

    // --- Angle value
    if (this.config.show_value) {
      this._value.textContent = `${raw.toFixed(1)}°`;
    }
  }

  // Re-colour the door panel faces after a state change
  _repaintDoor(hex) {
    const pal = this._pal(hex);
    const order = ["front","back","side","side","edge","edge"];
    const faces = this._door.querySelectorAll(".face");
    faces.forEach((face, i) => {
      face.style.background = pal[order[i]];
    });
    // Keep accent stripe colour; only update if accent_color not set
    const accentFace = this._door.querySelector(".accent");
    if (accentFace) {
      accentFace.style.borderTopColor =
        this.config.accent_color || "var(--primary-color,#03a9f4)";
    }
  }

  // ── Box builder ──────────────────────────────────────────────────────────
  _buildBox(el, w, h, d, col, accentFront) {
    el.style.width = `${w}px`; el.style.height = `${h}px`; el.innerHTML = "";
    [
      { t:`translateZ(${d/2}px)`,                  w,   h,   c:col.front, acc:accentFront },
      { t:`rotateY(180deg) translateZ(${d/2}px)`,  w,   h,   c:col.back  },
      { t:`rotateY(-90deg) translateZ(${w/2}px)`,  w:d, h,   c:col.side, lft:(w-d)/2 },
      { t:`rotateY(90deg)  translateZ(${w/2}px)`,  w:d, h,   c:col.side, lft:(w-d)/2 },
      { t:`rotateX(90deg)  translateZ(${h/2}px)`,  w,   h:d, c:col.edge, top:(h-d)/2 },
      { t:`rotateX(-90deg) translateZ(${h/2}px)`,  w,   h:d, c:col.edge, top:(h-d)/2 },
    ].forEach(f => {
      const face = document.createElement("div");
      face.className = "face" + (f.acc ? " accent" : "");
      face.style.cssText =
        `width:${f.w||w}px;height:${f.h||h}px;transform:${f.t};background:${f.c};` +
        (f.lft != null ? `left:${f.lft}px;` : "") +
        (f.top != null ? `top:${f.top}px;`  : "");
      el.appendChild(face);
    });
  }

  // ── Colour helpers ───────────────────────────────────────────────────────
  _pal(hex) {
    return {
      front: hex,
      back:  this._shade(hex, -25),
      side:  this._shade(hex, -12),
      edge:  this._shade(hex, -35),
    };
  }

  _shade(hex, pct) {
    const c = hex.replace("#","");
    const n = parseInt(c.length===3 ? c.split("").map(x=>x+x).join("") : c, 16);
    const a = Math.round(pct / 100 * 255);
    const cl = v => Math.max(0, Math.min(255, v + a));
    return `rgb(${cl((n>>16)&255)},${cl((n>>8)&255)},${cl(n&255)})`;
  }

  // ── CSS ──────────────────────────────────────────────────────────────────
  _css() {
    const ac = this.config.accent_color || "var(--primary-color,#03a9f4)";
    return `
      ha-card { padding:16px; cursor:pointer; overflow:hidden; }

      .header { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:4px; }
      .name   { font-size:1.1em; font-weight:500; color:var(--primary-text-color); }
      .warning{ display:none; font-size:.8em; color:var(--warning-color,#ff9800); }

      .stage  {
        perspective:950px;
        height:220px;
        display:flex; align-items:center; justify-content:center;
      }
      .scene  {
        position:relative; width:100%; height:100%;
        transform-style:preserve-3d;
        transform:rotateX(-16deg) rotateY(-30deg);
      }

      .plane {
        position:absolute; left:50%;
        background-image:
          repeating-linear-gradient(0deg,
            var(--divider-color,rgba(127,127,127,.25)) 0,
            var(--divider-color,rgba(127,127,127,.25)) 1px,
            transparent 1px, transparent 22px),
          repeating-linear-gradient(90deg,
            var(--divider-color,rgba(127,127,127,.25)) 0,
            var(--divider-color,rgba(127,127,127,.25)) 1px,
            transparent 1px, transparent 22px);
      }
      .ground  { transform-origin:top    center; transform:translateX(-50%) rotateX( 82deg); opacity:.5; }
      .ceiling { transform-origin:bottom center; transform:translateX(-50%) rotateX(-82deg); opacity:.3; }

      .box  { position:absolute; left:50%; top:50%; transform-style:preserve-3d; }
      .door { transition:transform .55s cubic-bezier(.22,1,.36,1); }

      .face       { position:absolute; top:0; left:0; border:1px solid rgba(0,0,0,.18); box-sizing:border-box; transition:background .4s ease; }
      .face.accent{ border-top:3px solid ${ac}; }

      .footer { margin-top:6px; text-align:center; }
      .status { font-size:1.1em; font-weight:600; color:var(--primary-text-color); transition:color .3s; }
      .status.state-open   { color:var(--success-color,#4caf50); }
      .status.state-closed { color:var(--primary-text-color); }
      .status.state-moving { color:var(--warning-color,#ff9800); }

      .value { margin-top:2px; font-family:var(--code-font-family,"Roboto Mono",monospace); font-size:.8em; color:var(--secondary-text-color); }
    `;
  }
}

customElements.define(CARD_TAG, GarageDoor3DCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type:        CARD_TAG,
  name:        "Garage Door 3D Card",
  description: "3D garage door position visualisation from a single tilt/angle sensor.",
  preview:     true,
  version:     VERSION,
});

console.info(
  `%c GARAGE-DOOR-3D-CARD %c v${VERSION} `,
  "color:#fff;background:#4fb3ff;padding:2px 4px;border-radius:3px 0 0 3px;font-weight:bold",
  "color:#4fb3ff;background:#1b1f26;padding:2px 4px;border-radius:0 3px 3px 0"
);
