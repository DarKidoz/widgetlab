// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: calendar;

// Based on Weather Cal by Maxwell Zeryck: https://github.com/mzeryck/Weather-Cal
/*
MIT License

Copyright (c) 2022 Maxwell Zeryck
Copyright (c) 2026 DarKidoz (modifications)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/


// Weather Cal Plus V4.3.1 — Smart Refresh Edition
// Weather provider: Open-Meteo

const VERSION = "4.3.1";

const fm = FileManager.local();

// Retain existing V4 storage.
const root = fm.joinPath(
  fm.libraryDirectory(),
  "weather-cal-plus-v4"
);

const path = n => fm.joinPath(root, n);

// ========================================
// DEFAULT SETTINGS
// ========================================

const defaults = {
  refresh: 15,
  weatherCache: 15,
  gpsCache: 60,
  units: "celsius",
  events: 3,
  days: 1,

  allDay: false,
  ongoing: false,
  locationName: false,

  calendarMode: "all",
  calendars: [],

  background: "gradient",
  color: "172638",
  shade: 0,

  position: "top",
  x: 57,
  y: 245,
  width: 1064,

  align: "center",
  padding: 16
};

// ========================================
// PERSISTENT STORAGE
// ========================================

function mkdir() {
  if (!fm.fileExists(root)) {
    fm.createDirectory(root, true);
  }
}

function read(n) {
  return fm.fileExists(path(n))
    ? JSON.parse(fm.readString(path(n)))
    : null;
}

function write(n, v) {
  mkdir();
  fm.writeString(path(n), JSON.stringify(v));
}

function validMinutes(value, min, fallback) {
  return Number.isInteger(value) && value >= min && value <= 1440
    ? value : fallback;
}

function prefs() {
  const stored = read("settings.json") || {};
  const p = { ...defaults, ...stored };
  p.refresh = validMinutes(p.refresh, 1, 15);
  p.weatherCache = validMinutes(stored.weatherCache, 5,
    validMinutes(stored.refresh, 5, 15));
  p.gpsCache = validMinutes(p.gpsCache, 5, 60);
  return p;
}

function refreshSummary() {
  const p = prefs();
  return `Widget ${p.refresh} min / Weather ${p.weatherCache} min / GPS ${p.gpsCache} min`;
}

function save(patch) {
  if (!config.runsInApp) {
    throw Error(
      "Settings can only be saved in the app."
    );
  }

  const next = {
    ...prefs(),
    ...patch,
    savedAt: new Date().toISOString()
  };

  write("settings.json", next);

  if (
    JSON.stringify(read("settings.json")) !==
    JSON.stringify(next)
  ) {
    throw Error("Settings verification failed.");
  }

  return next;
}

function cached(n) {
  try {
    return read(n);
  } catch (e) {
    console.log(String(e));
    return null;
  }
}

function cache(n, v) {
  try {
    write(n, v);
  } catch (e) {
    console.log(String(e));
  }
}

function remove(n) {
  if (fm.fileExists(path(n))) {
    fm.remove(path(n));
  }
}

// ========================================
// NATIVE UI HELPERS
// ========================================

async function notice(title, message) {
  const a = new Alert();

  a.title = title;
  a.message = String(message);
  a.addAction("OK");

  await a.presentAlert();
}

async function table(title, items) {
  const t = new UITable();

  t.showSeparators = true;

  function redraw() {
    t.removeAllRows();

    const h = new UITableRow();

    h.isHeader = true;
    h.addText(title);
    t.addRow(h);

    for (const [label, detail, action] of items()) {
      const r = new UITableRow();

      r.height = 54;
      r.addText(label, detail || "");

      if (action) {
        r.dismissOnSelect = false;

        r.onSelect = async () => {
          try {
            await action();

          } catch (e) {
            console.log(String(e));
            await notice("Weather Cal Plus", e);
          }

          redraw();
          t.reload();
        };
      }

      t.addRow(r);
    }
  }

  redraw();

  await t.present();
}

async function choices(title, key, values) {
  await table(
    title,
    () => values.map(v => [
      String(v),

      prefs()[key] === v
        ? "✓ Saved"
        : "Tap to select",

      () => save({
        [key]: v
      })
    ])
  );
}

// ========================================
// CALENDAR SELECTION
// ========================================

async function calendarsMenu() {
  const calendars = await Calendar.forEvents();

  await table(
    "Calendars — saved immediately",

    () => {
      const p = prefs();

      return [
        [
          "Use all calendars",

          p.calendarMode === "all"
            ? "✓ Active"
            : "Tap to enable all",

          () => save({
            calendarMode: "all",
            calendars: []
          })
        ],

        [
          "Show no calendars",

          p.calendarMode === "selected" &&
          !p.calendars.length
            ? "✓ Active"
            : "Tap to clear",

          () => save({
            calendarMode: "selected",
            calendars: []
          })
        ],

        ...calendars.map(c => {
          const id = String(c.identifier);

          const checked =
            p.calendarMode === "selected" &&
            p.calendars.includes(id);

          return [
            (checked ? "✓ " : "○ ") + c.title,

            "Tap to select/deselect",

            () => {
              const q = prefs();

              const s = new Set(
                q.calendarMode === "selected"
                  ? q.calendars
                  : []
              );

              if (s.has(id)) {
                s.delete(id);
              } else {
                s.add(id);
              }

              save({
                calendarMode: "selected",
                calendars: [...s]
              });
            }
          ];
        })
      ];
    }
  );
}

// ========================================
// PREFERENCES MENU
// ========================================

async function intervalMenu(title, key, min, presets) {
  await table(title, () => [
    ...presets.map(v => [
      `${v} min`, prefs()[key] === v ? "✓ Saved" : "Tap to select",
      () => save({ [key]: v })
    ]),
    ["Custom interval", `${min}–1440 minutes`, async () => {
      const a = new Alert();
      a.title = title;
      a.message = `Enter a whole number from ${min} to 1440 minutes.`;
      a.addTextField("Minutes", String(prefs()[key]));
      a.addAction("Save");
      a.addCancelAction("Cancel");
      if (await a.presentAlert() !== 0) return;
      const raw = a.textFieldValue(0).trim();
      const value = Number(raw);
      if (!/^\d+$/.test(raw) || validMinutes(value, min, -1) === -1) {
        await notice("Invalid interval", `Enter a whole number from ${min} to 1440.`);
        return;
      }
      save({ [key]: value });
    }]
  ]);
}

async function refreshSettings() {
  await table("Refresh settings", () => [
    ["Widget refresh interval", `${prefs().refresh} min`,
      () => intervalMenu("Widget refresh interval", "refresh", 1,
        [1, 3, 5, 10, 15, 30, 45, 60, 120])],
    ["Weather cache duration", `${prefs().weatherCache} min`,
      () => intervalMenu("Weather cache duration", "weatherCache", 5,
        [5, 10, 15, 30, 60, 120])],
    ["GPS cache duration", `${prefs().gpsCache} min`,
      () => intervalMenu("GPS cache duration", "gpsCache", 5,
        [5, 15, 30, 60, 120, 240])],
    ["Refresh information", "iOS controls actual widget refresh", () => notice(
      "Refresh information", "Widget refresh is a request to iOS, not a guaranteed schedule. Weather and GPS cache durations are independent. Short intervals may increase battery and network usage.")]
  ]);
}

async function preferences() {
  await table(
    "Edit preferences",

    () => {
      const p = prefs();

      return [
        [
          "Refresh settings",
          refreshSummary(),
          refreshSettings
        ],

        [
          "Temperature",
          p.units,

          () => choices(
            "Temperature",
            "units",
            ["celsius", "fahrenheit"]
          )
        ],

        [
          "Maximum events",
          String(p.events),

          () => choices(
            "Maximum events",
            "events",
            [1, 2, 3, 4, 5]
          )
        ],

        [
          "Calendar days",
          String(p.days),

          () => choices(
            "Calendar days",
            "days",
            [1, 2, 3, 7]
          )
        ],

        [
          "All-day events",
          p.allDay ? "On" : "Off",

          () => save({
            allDay: !prefs().allDay
          })
        ],

        [
          "Ongoing events from previous days",
          p.ongoing ? "On" : "Off",

          () => save({
            ongoing: !prefs().ongoing
          })
        ],

        [
          "Select calendars",

          p.calendarMode === "all"
            ? "All calendars"
            : p.calendars.length + " selected",

          calendarsMenu
        ],

        [
          "Show location",
          p.locationName ? "On" : "Off",

          () => save({
            locationName: !prefs().locationName
          })
        ],

        [
          "Widget padding",
          String(p.padding),

          () => choices(
            "Padding",
            "padding",
            [10, 12, 14, 16, 18, 20]
          )
        ]
      ];
    }
  );
}

// ========================================
// WALLPAPER CROP
// ========================================

// Retains the V4 wallpaper alignment profile
// and existing saved background files.

function cropRect(image, p) {
  const W = image.size.width;
  const H = image.size.height;

  if (
    Math.abs(W / H - 1179 / 2556) > 0.012
  ) {
    throw Error(
      "Select an uncropped portrait Home Screen " +
      "screenshot matching the V4 crop profile."
    );
  }

  const x = p.x * W / 1179;

  const y = (
    p.y +
    (p.position === "bottom" ? 588 : 0)
  ) * H / 2556;

  const w = p.width * W / 1179;
  const h = p.width * H / 2556;

  if (
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > W ||
    y + h > H
  ) {
    throw Error(
      "Crop exceeds screenshot boundaries."
    );
  }

  return { x, y, w, h };
}

// ========================================
// BACKGROUND IMAGE PROCESSING
// ========================================

function makeImage(image, p) {
  const W = image.size.width;
  const H = image.size.height;
  const N = 800;

  let x, y, w, h;

  if (p.background === "transparent") {

    ({ x, y, w, h } = cropRect(image, p));

  } else {

    w = h = Math.min(W, H);

    x = (W - w) / 2;

    y = p.align === "top"
      ? 0
      : p.align === "bottom"
        ? H - h
        : (H - h) / 2;
  }

  const d = new DrawContext();

  d.size = new Size(N, N);
  d.respectScreenScale = false;
  d.opaque = true;

  d.drawImageInRect(
    image,
    new Rect(
      -x * N / w,
      -y * N / h,
      W * N / w,
      H * N / h
    )
  );

  if (p.shade > 0) {
    d.setFillColor(
      new Color("000000", p.shade)
    );

    d.fillRect(
      new Rect(0, 0, N, N)
    );
  }

  return d.getImage();
}

function renderBackground(p, image) {
  mkdir();

  fm.writeImage(
    path("background.jpg"),
    makeImage(image, p)
  );

  if (!fm.fileExists(path("background.jpg"))) {
    throw Error(
      "Background could not be saved."
    );
  }
}

async function pickBackground(mode) {
  if (mode === "transparent") {
    await notice(
      "Transparent wallpaper",

      "Select an empty Home Screen screenshot " +
      "without widgets in the crop area."
    );
  }

  const image = await Photos.fromLibrary();

  if (!image) return;

  const next = {
    ...prefs(),
    background: mode
  };

  if (mode === "transparent") {
    Object.assign(next, {
      position: "top",
      x: 57,
      y: 245,
      width: 1064,
      shade: 0
    });
  }

  renderBackground(next, image);

  fm.writeImage(
    path("source.jpg"),
    image
  );

  save(next);

  await notice(
    "Background saved",

    image.size.width +
    " × " +
    image.size.height +
    ". Preview the large widget."
  );
}

function backgroundPatch(patch) {
  const next = {
    ...prefs(),
    ...patch
  };

  if (
    ["photo", "transparent"]
      .includes(next.background)
  ) {
    if (!fm.fileExists(path("source.jpg"))) {
      throw Error(
        "Import a background first."
      );
    }

    renderBackground(
      next,
      fm.readImage(path("source.jpg"))
    );
  }

  save(patch);
}

// ========================================
// MANUAL WALLPAPER CALIBRATION
// ========================================

async function calibration() {
  if (prefs().background !== "transparent") {
    throw Error(
      "Choose transparent wallpaper first."
    );
  }

  await table(
    "Adjust crop (1179 px reference)",

    () => {
      const p = prefs();

      return [
        [
          "Horizontal X",
          String(p.x),
          null
        ],

        [
          "Move crop left 5 px",
          "",

          () => backgroundPatch({
            x: prefs().x - 5
          })
        ],

        [
          "Move crop right 5 px",
          "",

          () => backgroundPatch({
            x: prefs().x + 5
          })
        ],

        [
          "Vertical Y",
          String(p.y),
          null
        ],

        [
          "Move crop up 5 px",
          "",

          () => backgroundPatch({
            y: prefs().y - 5
          })
        ],

        [
          "Move crop down 5 px",
          "",

          () => backgroundPatch({
            y: prefs().y + 5
          })
        ],

        [
          "Crop size",
          String(p.width),
          null
        ],

        [
          "Decrease size 5 px",
          "",

          () => backgroundPatch({
            width: prefs().width - 5
          })
        ],

        [
          "Increase size 5 px",
          "",

          () => backgroundPatch({
            width: prefs().width + 5
          })
        ],

        [
          "Restore measured crop",
          "57 / 245 / 1064",

          () => backgroundPatch({
            x: 57,
            y: 245,
            width: 1064
          })
        ]
      ];
    }
  );
}

// ========================================
// BACKGROUND SETTINGS
// ========================================

async function backgrounds() {
  await table(
    "Change background",

    () => {
      const p = prefs();

      return [
        [
          "Transparent wallpaper",

          p.background === "transparent"
            ? "✓ Active"
            : "Empty Home Screen screenshot",

          () => pickBackground("transparent")
        ],

        [
          "Normal photo",

          p.background === "photo"
            ? "✓ Active"
            : "Independent photo crop",

          () => pickBackground("photo")
        ],

        [
          "Gradient",
          "",

          () => save({
            background: "gradient"
          })
        ],

        [
          "Solid dark color",
          "",

          () => save({
            background: "solid"
          })
        ],

        [
          "Widget position",
          p.position,

          () => table(
            "Position",

            () => ["top", "bottom"].map(v => [
              v,

              prefs().position === v
                ? "✓"
                : "",

              () => backgroundPatch({
                position: v
              })
            ])
          )
        ],

        [
          "Manual calibration",
          "Fine adjustment",
          calibration
        ],

        [
          "Photo alignment",
          p.align,

          () => table(
            "Photo alignment",

            () => [
              "top",
              "center",
              "bottom"
            ].map(v => [
              v,

              prefs().align === v
                ? "✓"
                : "",

              () => backgroundPatch({
                align: v
              })
            ])
          )
        ],

        [
          "Dimming",
          Math.round(p.shade * 100) + "%",

          () => table(
            "Dimming",

            () => [
              0, 0.1, 0.2,
              0.3, 0.5, 0.7
            ].map(v => [
              Math.round(v * 100) + "%",

              prefs().shade === v
                ? "✓"
                : "",

              () => backgroundPatch({
                shade: v
              })
            ])
          )
        ]
      ];
    }
  );
}

// ========================================
// LOCATION MANAGEMENT
// ========================================

const finite = Number.isFinite;

const validLoc = l =>
  l &&
  finite(l.latitude) &&
  finite(l.longitude) &&
  Math.abs(l.latitude) <= 90 &&
  Math.abs(l.longitude) <= 180;

async function location(force = false, gpsCache = 60) {
  let old = cached("location.json");

  // Recover previous GPS cache.

  if (!validLoc(old)) {
    for (const v of ["v3", "v2"]) {
      try {
        const f = fm.joinPath(
          fm.joinPath(
            fm.libraryDirectory(),
            "weather-cal-plus-" + v
          ),
          "location.json"
        );

        if (fm.fileExists(f)) {
          const l = JSON.parse(
            fm.readString(f)
          );

          if (validLoc(l)) {
            old = l;
            break;
          }
        }

      } catch (e) {}
    }
  }

  // Reuse GPS for the configured cache duration.

  if (
    !force &&
    validLoc(old) &&
    Date.now() - old.saved < gpsCache * 60000
  ) {
    return old;
  }

  try {
    Location.setAccuracyToHundredMeters();

    const l = await Location.current();

    if (!validLoc(l)) {
      throw Error("Invalid GPS");
    }

    let name = "Current location";

    try {
      const g = await Location.reverseGeocode(
        l.latitude,
        l.longitude
      );

      name =
        g[0]?.locality ||
        g[0]?.administrativeArea ||
        name;

    } catch (e) {}

    const result = {
      latitude: l.latitude,
      longitude: l.longitude,
      name,
      saved: Date.now()
    };

    cache("location.json", result);

    return result;

  } catch (e) {

    if (validLoc(old)) {
      return {
        ...old,
        fallback: true
      };
    }

    throw Error(
      "Enable Scriptable location access " +
      "and refresh GPS in the app."
    );
  }
}

// ========================================
// OPEN-METEO WEATHER API
// ========================================

async function weather(p, force = false) {
  const l = await location(force, p.gpsCache);
  const old = cached("weather.json");

  const same =
    old &&
    old.units === p.units &&
    Math.abs(old.lat - l.latitude) < 0.02 &&
    Math.abs(old.lon - l.longitude) < 0.02;

  const age = same
    ? Date.now() - old.saved
    : Infinity;

  if (
    !force &&
    same &&
    age < p.weatherCache * 60000
  ) {
    return {
      ...old.data,
      location: l,
      source: "Cache"
    };
  }

  try {
    const url =
      "https://api.open-meteo.com/v1/forecast" +

      "?latitude=" + l.latitude +
      "&longitude=" + l.longitude +

      "&current=temperature_2m," +
      "weather_code,is_day" +

      "&hourly=temperature_2m," +
      "weather_code,is_day" +

      "&daily=temperature_2m_max," +
      "temperature_2m_min,sunrise,sunset" +

      "&timezone=auto" +
      "&timeformat=unixtime" +
      "&forecast_days=3" +
      "&temperature_unit=" + p.units;

    const req = new Request(url);

    req.timeoutInterval = 12;

    const d = await req.loadJSON();

    if (
      req.response.statusCode !== 200 ||
      d.error ||
      !d.current ||
      !d.daily?.time ||
      !d.hourly?.time
    ) {
      throw Error(
        d.reason || "Invalid weather response"
      );
    }

    cache("weather.json", {
      lat: l.latitude,
      lon: l.longitude,
      units: p.units,
      saved: Date.now(),
      data: d
    });

    return {
      ...d,
      location: l,
      source: "Live"
    };

  } catch (e) {

    // Offline weather cache: up to 6 hours or configured cache duration, whichever is longer.

    if (same && age < Math.max(21600000, p.weatherCache * 60000)) {
      return {
        ...old.data,
        location: l,
        source: "Offline cache"
      };
    }

    throw e;
  }
}

// ========================================
// STRICT CALENDAR FILTERING
// ========================================

async function getEvents(p) {
  const now = new Date();

  const start = new Date(now);

  start.setHours(0, 0, 0, 0);

  const end = new Date(start);

  end.setDate(
    end.getDate() + p.days
  );

  const all = await Calendar.forEvents();

  const selected =
    p.calendarMode === "all"
      ? all
      : all.filter(c =>
          p.calendars.includes(
            String(c.identifier)
          )
        );

  // Empty selected calendars = no events.

  if (!selected.length) {
    return [];
  }

  const ids = new Set(
    selected.map(c =>
      String(c.identifier)
    )
  );

  const es = await CalendarEvent.between(
    start,
    end,
    selected
  );

  return es.filter(e =>

    ids.has(
      String(e.calendar.identifier)
    ) &&

    e.endDate > now &&

    (p.allDay || !e.isAllDay) &&

    (
      p.ongoing ||
      e.startDate >= start
    ) &&

    !/^cancel(l)?ed:/i.test(e.title)

  ).sort((a, b) =>

    Number(a.isAllDay) -
    Number(b.isAllDay) ||

    a.startDate - b.startDate

  ).slice(0, p.events);
}

// ========================================
// WIDGET UI HELPERS
// ========================================

function row(s) {
  const r = s.addStack();

  r.layoutHorizontally();
  r.centerAlignContent();
  r.spacing = 0;

  return r;
}

function col(s) {
  const r = s.addStack();

  r.layoutVertically();
  r.spacing = 0;

  return r;
}

function text(
  s,
  v,
  size = 14,
  bold = false,
  opacity = 1
) {
  const t = s.addText(String(v));

  t.font = bold
    ? Font.semiboldSystemFont(size)
    : Font.systemFont(size);

  t.textColor = new Color(
    "ffffff",
    opacity
  );

  t.lineLimit = 1;
  t.minimumScaleFactor = 0.65;

  return t;
}

function light(s, v, size) {
  const t = text(s, v, size);

  t.font = Font.lightSystemFont(size);

  return t;
}

function icon(
  s,
  name,
  size = 18,
  color = "ffffff"
) {
  const sym =
    SFSymbol.named(name) ||
    SFSymbol.named("questionmark.circle");

  const i = s.addImage(sym.image);

  i.imageSize = new Size(size, size);
  i.tintColor = new Color(color);

  return i;
}

function fmt(date, format) {
  const df = new DateFormatter();

  df.dateFormat = format;

  return df.string(date);
}

function temp(t) {
  return finite(t)
    ? Math.round(t) + "°"
    : "--°";
}

// ========================================
// WEATHER SYMBOLS
// ========================================

function symbol(c, day) {
  if (!finite(c)) {
    return "exclamationmark.circle";
  }

  if (c === 0) {
    return day
      ? "sun.max.fill"
      : "moon.stars.fill";
  }

  if (c <= 2) {
    return day
      ? "cloud.sun.fill"
      : "cloud.moon.fill";
  }

  if (c === 3) return "cloud.fill";
  if (c <= 48) return "cloud.fog.fill";
  if (c <= 57) return "cloud.drizzle.fill";
  if (c <= 67) return "cloud.rain.fill";
  if (c <= 77) return "snowflake";
  if (c <= 82) return "cloud.heavyrain.fill";
  if (c <= 86) return "cloud.snow.fill";

  return "cloud.bolt.rain.fill";
}

// ========================================
// TEMPERATURE RANGE BAR
// ========================================

function bar(t, lo, hi) {
  const d = new DrawContext();

  d.size = new Size(84, 8);
  d.opaque = false;
  d.respectScreenScale = true;

  const track = new Path();

  track.addRoundedRect(
    new Rect(3, 2.5, 78, 3),
    1.5,
    1.5
  );

  d.addPath(track);

  d.setFillColor(
    new Color("ffffff", 0.45)
  );

  d.fillPath();

  if ([t, lo, hi].every(finite)) {
    const f = hi > lo
      ? Math.max(
          0,
          Math.min(
            1,
            (t - lo) / (hi - lo)
          )
        )
      : 0.5;

    d.setFillColor(Color.white());

    d.fillEllipse(
      new Rect(78 * f, 1, 6, 6)
    );
  }

  return d.getImage();
}

function calendarURL() {
  return "calshow:" +
    Math.floor(
      Date.now() / 1000 - 978307200
    );
}

// ========================================
// BUILD WIDGET — CLASSIC DESIGN
// ========================================

async function build() {
  // Preferences are read only during rendering.

  const p = prefs();

  const w = new ListWidget();

  w.setPadding(
    p.padding,
    p.padding,
    p.padding,
    p.padding
  );

  w.spacing = 0;

  // --------------------------------------
  // BACKGROUND
  // --------------------------------------

  let bgError = false;

  if (
    ["photo", "transparent"]
      .includes(p.background)
  ) {
    try {
      if (
        !fm.fileExists(
          path("background.jpg")
        )
      ) {
        throw Error(
          "Saved wallpaper missing"
        );
      }

      w.backgroundImage =
        fm.readImage(
          path("background.jpg")
        );

    } catch (e) {
      bgError = true;

      console.log(String(e));

      w.backgroundColor =
        new Color("172638");
    }

  } else if (p.background === "solid") {

    w.backgroundColor = new Color(p.color);

  } else {

    const g = new LinearGradient();

    g.colors = [
      new Color("253d55"),
      new Color("101923")
    ];

    g.locations = [0, 1];

    w.backgroundGradient = g;
  }

  // --------------------------------------
  // LOAD WEATHER AND CALENDAR
  // --------------------------------------

  let d = null;

  try {
    d = await weather(p);
  } catch (e) {
    console.log(String(e));
  }

  let events = [];
  let calendarError = false;

  try {
    events = await getEvents(p);

  } catch (e) {
    calendarError = true;

    console.log(String(e));
  }

  const now = new Date();
  const ts = now.getTime() / 1000;

  const di = Math.max(
    0,

    (d?.daily?.time || []).reduce(
      (j, t, i) => t <= ts ? i : j,
      0
    )
  );

  const lo =
    d?.daily?.temperature_2m_min?.[di];

  const hi =
    d?.daily?.temperature_2m_max?.[di];

  const current =
    d?.current?.temperature_2m;

  const next =
    d?.hourly?.time?.findIndex(
      t => t > ts
    ) ?? -1;

  // --------------------------------------
  // SUNRISE / SUNSET
  // --------------------------------------

  let sunName = "sunrise.fill";

  let sun =
    d?.daily?.sunrise?.[di];

  const sunset =
    d?.daily?.sunset?.[di];

  if (finite(sun) && ts >= sun) {
    if (finite(sunset) && ts < sunset) {

      sun = sunset;
      sunName = "sunset.fill";

    } else {

      sun = d?.daily?.sunrise?.[di + 1];
    }
  }

  // --------------------------------------
  // ADAPTIVE DESIGN CONFIGURATION
  // --------------------------------------

  const screen = Device.screenSize();

  const sw = Math.min(
    screen.width,
    screen.height
  );

  const compact =
    events.length > 3 || sw < 375;

  const UI = {
    dateFont: sw < 375 ? 25 : 29,

    tempFont: compact ? 34 : 39,

    weatherWidth: sw < 375 ? 91 : 104,

    rangeWidth: compact ? 64 : 76,

    sectionGap: compact ? 7 : 13,

    eventFont: compact ? 12 : 14,

    metaFont: compact ? 10 : 12,

    eventGap: compact ? 4 : 7
  };

  // --------------------------------------
  // TOP SECTION
  // --------------------------------------

  const top = row(w);

  top.topAlignContent();

  // --------------------------------------
  // LEFT COLUMN — LARGE DATE
  // --------------------------------------

  const left = col(top);

  left.size = new Size(
    Math.max(
      110,
      Math.floor(
        sw * 0.86 -
        2 * p.padding -
        UI.weatherWidth -
        8
      )
    ),
    0
  );

  left.url = calendarURL();

  // First line: Friday,

  light(
    left,
    fmt(now, "EEEE,"),
    UI.dateFont
  );

  left.addSpacer(1);

  // Second line: November 27

  light(
    left,
    fmt(now, "MMMM d"),
    UI.dateFont
  );

  // Optional location text.

  if (p.locationName) {
    left.addSpacer(6);

    text(
      left,
      d?.location?.name ||
      "Location unavailable",
      11,
      false,
      0.85
    );
  }

  if (
    d?.location?.fallback ||
    d?.source === "Offline cache"
  ) {
    left.addSpacer(4);

    text(
      left,

      d.location.fallback
        ? "Saved GPS"
        : "Cached weather",

      10,
      false,
      0.8
    );
  }

  // Flexible horizontal spacing.

  top.addSpacer();

  // --------------------------------------
  // RIGHT COLUMN — WEATHER
  // --------------------------------------

  // All weather elements share a common
  // left edge inside the right column.

  const right = col(top);

  right.size = new Size(
    UI.weatherWidth,
    0
  );

  right.url = "weather://";

  // Current weather icon.

  let r = row(right);

  icon(
    r,

    symbol(
      d?.current?.weather_code,
      d?.current?.is_day === 1
    ),

    22
  );

  r.addSpacer();

  right.addSpacer(2);

  // Large current temperature.

  r = row(right);

  light(
    r,
    temp(current),
    UI.tempFont
  );

  r.addSpacer();

  right.addSpacer(2);

  // --------------------------------------
  // HIGH / LOW TEMPERATURE RANGE
  // --------------------------------------

  const range = col(right);

  range.size = new Size(
    UI.rangeWidth,
    0
  );

  const im = range.addImage(
    bar(current, lo, hi)
  );

  im.imageSize = new Size(
    UI.rangeWidth,
    7
  );

  r = row(range);

  text(r, temp(lo), 11);

  r.addSpacer();

  text(r, temp(hi), 11);

  // --------------------------------------
  // NEXT-HOUR WEATHER
  // --------------------------------------

  right.addSpacer(
    UI.sectionGap
  );

  text(
    right,
    "Next hour",
    13
  );

  right.addSpacer(3);

  r = row(right);

  icon(
    r,

    symbol(
      d?.hourly?.weather_code?.[next],
      d?.hourly?.is_day?.[next] === 1
    ),

    16
  );

  r.addSpacer(5);

  text(
    r,
    temp(
      d?.hourly?.temperature_2m?.[next]
    ),
    14
  );

  r.addSpacer();

  // --------------------------------------
  // BATTERY — BELOW WEATHER
  // --------------------------------------

  right.addSpacer(
    UI.sectionGap
  );

  const b = Math.round(
    Device.batteryLevel() * 100
  );

  r = row(right);

  icon(
    r,

    Device.isCharging()
      ? "battery.100.bolt"

      : b >= 90
        ? "battery.100"

        : b >= 65
          ? "battery.75"

          : b >= 40
            ? "battery.50"

            : b >= 15
              ? "battery.25"

              : "battery.0",

    22
  );

  r.addSpacer(5);

  text(
    r,
    b + "%",
    14
  );

  r.addSpacer();

  // --------------------------------------
  // SUNRISE / SUNSET — BELOW BATTERY
  // --------------------------------------

  right.addSpacer(
    compact ? 4 : 7
  );

  r = row(right);

  icon(
    r,
    sunName,
    19,
    "ffd36a"
  );

  r.addSpacer(5);

  text(
    r,

    finite(sun)
      ? fmt(
          new Date(sun * 1000),
          "h:mm a"
        )
      : "--",

    14
  );

  r.addSpacer();

  // --------------------------------------
  // EMPTY MIDDLE AREA
  // --------------------------------------

  // Preserve wallpaper visibility.

  w.addSpacer();

  // --------------------------------------
  // BOTTOM — FULL-WIDTH CALENDAR
  // --------------------------------------

  const bottom = col(w);

  bottom.url = calendarURL();

  if (bgError) {
    text(
      bottom,
      "Wallpaper missing — reselect in app",
      10
    );

    bottom.addSpacer(3);
  }

  if (calendarError) {

    text(
      bottom,
      "Calendar unavailable",
      12
    );

  } else if (!events.length) {

    text(
      bottom,
      "No upcoming events",
      13,
      false,
      0.8
    );
  }

  for (const [i, e] of events.entries()) {

    r = row(bottom);

    const mark = r.addStack();

    mark.size = new Size(3, 13);

    mark.backgroundColor =
      e.calendar.color;

    mark.cornerRadius = 1;

    r.addSpacer(5);

    text(
      r,
      e.title,
      UI.eventFont,
      true
    );

    r.addSpacer();

    // Event duration.

    const minutes = Math.max(
      0,

      Math.round(
        (e.endDate - e.startDate) /
        60000
      )
    );

    const duration = [
      Math.floor(minutes / 60)

        ? Math.floor(minutes / 60) + "h"

        : "",

      minutes % 60

        ? minutes % 60 + "m"

        : ""

    ].filter(Boolean).join(" ");

    const prefix =
      e.startDate.toDateString() !==
      now.toDateString()

        ? fmt(e.startDate, "EEE") + " · "

        : "";

    bottom.addSpacer(2);

    r = row(bottom);

    r.addSpacer(8);

    text(
      r,

      prefix + (
        e.isAllDay

          ? "All day"

          : fmt(
              e.startDate,
              "h:mm a"
            ) +

            (
              duration
                ? " · " + duration
                : ""
            )
      ),

      UI.metaFont,
      false,
      0.85
    );

    r.addSpacer();

    if (i < events.length - 1) {

      bottom.addSpacer(
        UI.eventGap
      );
    }
  }

  // --------------------------------------
  // APPLY SAVED REFRESH INTERVAL
  // --------------------------------------

  w.refreshAfterDate = new Date(
    Date.now() +
    p.refresh * 60000
  );

  return w;
}

// ========================================
// DIAGNOSTICS
// ========================================

async function diagnostics() {
  const p = prefs();

  let names = "Unavailable";

  try {
    const all = await Calendar.forEvents();

    names = all.filter(c =>

      p.calendarMode === "all" ||

      p.calendars.includes(
        String(c.identifier)
      )

    ).map(c => c.title).join(", ") || "None";

  } catch (e) {}

  await notice(
    "Diagnostics — " + VERSION,

    [
      "Storage: " +

        (
          fm.fileExists(
            path("settings.json")
          )
            ? "Saved JSON"
            : "Not saved"
        ),

      "Last saved: " +
        (p.savedAt || "Never"),

      "Widget refresh: " + p.refresh + " min",
      "Weather cache: " + p.weatherCache + " min",
      "GPS cache: " + p.gpsCache + " min",

      "Calendar mode: " +
        p.calendarMode,

      "Calendars: " +
        names,

      "Background: " +
        p.background,

      "Cropped image: " +

        (
          fm.fileExists(
            path("background.jpg")
          )
            ? "Present"
            : "Missing"
        ),

      "Crop: " +

        [p.x, p.y, p.width]
          .join(" / "),

      "Storage path: " +
        path("settings.json")

    ].join("\n")
  );
}

// ========================================
// MAIN SETTINGS MENU
// ========================================

async function setup() {

  // Only initialize preferences if missing.
  // Existing V4 preferences are retained.

  if (!fm.fileExists(path("settings.json"))) {
    save({});
  }

  await table(
    "Weather Cal Plus " + VERSION,

    () => [
      [
        "Show widget preview",
        "Large",

        async () => {
          await (await build()).presentLarge();
        }
      ],

      [
        "Change background",
        prefs().background,
        backgrounds
      ],

      [
        "Edit preferences",
        prefs().refresh + " min",
        preferences
      ],

      [
        "Refresh weather / GPS",
        "",

        async () => {
          const d = await weather(
            prefs(),
            true
          );

          await notice(
            "Weather diagnostics",

            d.location.name + "\n" +

            temp(
              d.current.temperature_2m
            ) + "\n" +

            d.source +

            (
              d.location.fallback
                ? "\nSaved GPS"
                : ""
            )
          );
        }
      ],

      [
        "Diagnostics",
        "Saved settings and calendar names",
        diagnostics
      ],

      [
        "Export preferences",
        "JSON",

        () => DocumentPicker.exportString(
          JSON.stringify(
            prefs(),
            null,
            2
          ),

          "weather-cal-plus-settings.json"
        )
      ],

      [
        "Clear weather cache",
        "",

        () => remove("weather.json")
      ],

      [
        "Reset preferences",
        "Wallpaper files retained",

        async () => {
          const a = new Alert();

          a.title = "Reset settings?";

          a.addDestructiveAction("Reset");
          a.addCancelAction("Cancel");

          if (await a.presentAlert() === 0) {
            save({
              ...defaults
            });
          }
        }
      ]
    ]
  );
}

// ========================================
// MODULE EXPORT
// ========================================

module.exports = {
  version: VERSION,
  refreshSummary,
  build,
  setup
};
