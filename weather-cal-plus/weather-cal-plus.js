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


// ========================================
// Weather Cal Plus v4.3.1
// Native Transparency & Smart Refresh Edition
//
// Existing v4.2 engine retained.
// Weather, GPS, calendar and layout
// settings remain unchanged.
// ========================================

const VERSION = "4.3.1";

const ENGINE_NAME =
  "weather-cal-plus-engine";

const fm = FileManager.local();

const MODE_PATH = fm.joinPath(
  fm.libraryDirectory(),
  "weather-cal-plus-background-mode.txt"
);

// ========================================
// BACKGROUND PREFERENCES
// ========================================

function supportsNative() {

  try {

    const version = Device.systemVersion()
      .split(".")
      .map(Number);

    return (
      version[0] > 27 ||
      (
        version[0] === 27 &&
        version[1] >= 2
      )
    );

  } catch (e) {

    return false;
  }
}

function backgroundMode() {

  try {

    if (fm.fileExists(MODE_PATH)) {

      const mode =
        fm.readString(MODE_PATH).trim();

      if (
        mode === "native" ||
        mode === "original"
      ) {

        return mode;
      }
    }

  } catch (e) {

    console.log(String(e));
  }

  // Native transparency by default
  // on supported iPhones.

  return supportsNative()
    ? "native"
    : "original";
}

function saveBackgroundMode(mode) {

  if (
    mode !== "native" &&
    mode !== "original"
  ) {

    throw Error(
      "Invalid background mode"
    );
  }

  fm.writeString(
    MODE_PATH,
    mode
  );

  // Verify preference persistence.

  if (
    fm.readString(MODE_PATH).trim()
    !== mode
  ) {

    throw Error(
      "Unable to save background setting"
    );
  }
}

// ========================================
// UI HELPERS
// ========================================

async function notice(title, message) {

  const a = new Alert();

  a.title = title;
  a.message = String(message);

  a.addAction("OK");

  await a.presentAlert();
}

async function menu(
  title,
  options,
  message = ""
) {

  const a = new Alert();

  a.title = title;
  a.message = message;

  for (const option of options) {

    a.addAction(option);
  }

  a.addCancelAction("Back");

  return await a.presentAlert();
}

// ========================================
// LOAD EXISTING ENGINE
// ========================================

function loadEngine() {

  const engine = importModule(
    ENGINE_NAME
  );

  if (
    !engine ||
    typeof engine.build !== "function" ||
    typeof engine.setup !== "function"
  ) {

    throw Error(

      "Weather Cal Plus engine is missing " +
      "or incompatible.\n\n" +

      "Keep the existing working " +
      "weather-cal-plus-engine script."
    );
  }

  return engine;
}

// ========================================
// APPLY NATIVE TRANSPARENCY
// ========================================

function applyBackground(widget) {

  const mode = backgroundMode();

  if (
    mode === "native" &&
    supportsNative()
  ) {

    try {

      // Same method as Codex Quota Plus.
      // iOS handles wallpaper alignment.

      widget.backgroundStyle =
        "transparent";

      console.log(
        "Native transparency enabled"
      );

    } catch (e) {

      console.log(
        "Native background unavailable: " +
        String(e)
      );

      // Existing engine background
      // remains as fallback.
    }
  }

  return widget;
}

// ========================================
// BUILD WEATHER WIDGET
// ========================================

async function buildWidget(engine) {

  // Keep existing weather engine,
  // layout, preferences and calendar.

  const widget = await engine.build();

  if (!widget) {

    throw Error(
      "Weather engine returned no widget"
    );
  }

  // Change background only.

  return applyBackground(widget);
}

// ========================================
// WIDGET PREVIEW
// ========================================

async function preview(engine) {

  const widget =
    await buildWidget(engine);

  await widget.presentLarge();
}

// ========================================
// BACKGROUND SETTINGS
// ========================================

async function changeBackground(engine) {

  while (true) {

    const current =
      backgroundMode();

    const i = await menu(

      "Change background",

      [

        (
          current === "native"
            ? "✓ "
            : ""
        ) +
        "Native transparent",

        (
          current === "original"
            ? "✓ "
            : ""
        ) +
        "Original background",

        "Configure photo / gradient",

        "Show widget preview"

      ],

      "Current: " +

      (
        current === "native"
          ? "Native transparent"
          : "Original engine background"
      )
    );

    if (i < 0) return;

    // Native transparent mode.

    if (i === 0) {

      if (!supportsNative()) {

        await notice(

          "Native transparency unavailable",

          "Requires iOS 27.2 or newer " +
          "and a compatible Scriptable version."
        );

        continue;
      }

      try {

        const test = new ListWidget();

        test.backgroundStyle =
          "transparent";

        saveBackgroundMode(
          "native"
        );

        await notice(

          "Native transparency enabled",

          "Your wallpaper will now match " +
          "automatically wherever you " +
          "place the widget.\n\n" +

          "No screenshot or manual " +
          "alignment is required."
        );

      } catch (e) {

        await notice(
          "Background error",
          String(e)
        );
      }
    }

    // Restore existing engine background.

    if (i === 1) {

      saveBackgroundMode(
        "original"
      );

      await notice(

        "Original background enabled",

        "Your previously configured " +
        "photo, gradient or screenshot " +
        "background will be used."
      );
    }

    // Configure existing backgrounds.

    if (i === 2) {

      saveBackgroundMode(
        "original"
      );

      await engine.setup();
    }

    // Preview using selected mode.

    if (i === 3) {

      await preview(engine);
    }
  }
}

// ========================================
// DIAGNOSTICS
// ========================================

async function diagnostics(engine) {

  const mode =
    backgroundMode();

  const message = [

    "Launcher: " + VERSION,

    "Engine: " +
      (engine.version || "Existing engine"),

    "iOS: " +
      Device.systemVersion(),

    "",

    "Native transparency: " +

      (
        supportsNative()
          ? "OS compatible"
          : "Unavailable"
      ),

    "Background: " +

      (
        mode === "native"
          ? "Native transparent"
          : "Original"
      ),

    "Wallpaper alignment: " +

      (
        mode === "native"
          ? "Automatic"
          : "Engine settings"
      ),

    "",

    "Weather engine: Unchanged",

    "Calendar preferences: Retained",

    "GPS and weather cache: Retained",

    "Layout preferences: Retained",

    "Refresh preferences: " + (engine.refreshSummary ? engine.refreshSummary() : "Retained")

  ].join("\n");

  await notice(

    "Weather Cal Plus Diagnostics",

    message
  );
}

// ========================================
// MAIN SETUP MENU
// ========================================

async function setup(engine) {

  while (true) {

    const mode =
      backgroundMode();

    const i = await menu(

      "Weather Cal Plus " + VERSION,

      [

        "Show widget preview",

        "Change background",

        "Edit existing widget settings",

        "Diagnostics",

        "Exit settings menu"

      ],

      "Background: " +

      (
        mode === "native"
          ? "Native transparent"
          : "Original"
      )
    );

    if (i < 0 || i === 4) {

      return;
    }

    try {

      if (i === 0) {

        await preview(engine);
      }

      if (i === 1) {

        await changeBackground(
          engine
        );
      }

      if (i === 2) {

        // Existing full settings menu:
        // Calendar selection
        // Weather refresh
        // GPS
        // Fonts and layout
        // Photo settings
        // Other preferences

        await engine.setup();
      }

      if (i === 3) {

        await diagnostics(
          engine
        );
      }

    } catch (e) {

      await notice(

        "Weather Cal Plus",

        String(e)
      );
    }
  }
}

// ========================================
// MAIN EXECUTION
// ========================================

try {

  const engine = loadEngine();

  if (config.runsInWidget) {

    const widget =
      await buildWidget(engine);

    Script.setWidget(widget);

  } else {

    await setup(engine);
  }

} catch (error) {

  console.log(
    String(error)
  );

  if (config.runsInWidget) {

    const w = new ListWidget();

    w.backgroundColor =
      new Color("202124");

    w.setPadding(
      16, 16, 16, 16
    );

    const title = w.addText(
      "Weather Cal Plus"
    );

    title.font =
      Font.semiboldSystemFont(18);

    title.textColor =
      Color.white();

    w.addSpacer(8);

    const message = w.addText(
      String(error)
    );

    message.font =
      Font.systemFont(12);

    message.textColor =
      Color.white();

    applyBackground(w);

    w.url =

      "scriptable:///run?scriptName=" +

      encodeURIComponent(
        Script.name()
      );

    Script.setWidget(w);

  } else {

    await notice(

      "Weather Cal Plus Error",

      String(error)
    );
  }
}

Script.complete();
