# Weather Cal Plus

> Your day, weather, and calendar — beautifully combined.

![Version](https://img.shields.io/badge/Version-4.3.1-blue)
![Platform](https://img.shields.io/badge/Platform-iOS-black)
![Scriptable](https://img.shields.io/badge/Scriptable-Widget-purple)
![License](https://img.shields.io/badge/License-MIT-green)

A customizable, minimal, all-in-one weather and calendar widget for Scriptable, featuring native transparency, adaptive layouts, and smart refresh controls.

## Preview

<p align="center">
  <img src="screenshots/native-transparent.png" width="46%" alt="Native Transparency">
  <img src="screenshots/dark-background.png" width="46%" alt="Dark Wallpaper">
</p>

Same widget. Different wallpapers. Seamless integration.

## Features

### Native Transparency

- Native transparent background
- Automatic wallpaper alignment
- No manual screenshot cropping required in native mode
- Photo, gradient, and solid background options
- Customizable widget padding

### Weather

- Current weather conditions
- Next-hour weather forecast
- Daily high and low temperatures
- Temperature range indicator
- Sunrise and sunset information
- Celsius and Fahrenheit support
- Automatic location detection
- Open-Meteo integration
- No weather API key required
- Offline weather cache

### Calendar

- Custom calendar selection
- Upcoming calendar events
- Configurable event limit
- Configurable calendar date range
- All-day event support
- Ongoing event filtering
- Calendar color indicators

### Device Information

- Battery percentage
- Charging status
- Current date and location

## Smart Refresh

Weather Cal Plus 4.3.1 introduces independent refresh controls.

| Setting | Purpose |
| --- | --- |
| Widget refresh | Requested widget update interval |
| Weather cache | Weather data cache duration |
| GPS cache | Location data cache duration |

Available presets:

`1` · `3` · `5` · `10` · `15` · `30` · `45` · `60` · `120` minutes

Custom widget refresh intervals from 1 to 1440 minutes are also supported.

<p align="center">
  <img src="screenshots/smart-interval.PNG" width="46%" alt="Smart Refresh">
  <img src="screenshots/refresh-interval.PNG" width="46%" alt="Refresh Interval">
</p>

> Actual widget refresh frequency is controlled by iOS. Selected intervals are requests, not guaranteed update schedules.

## Customization

Configure your widget directly through the English settings interface.

<p align="center">
  <img src="screenshots/settings.PNG" width="30%" alt="Settings">
  <img src="screenshots/preferences.PNG" width="30%" alt="Preferences">
  <img src="screenshots/quick-menu.PNG" width="30%" alt="Quick Menu">
</p>

- Persistent preferences
- Calendar selection
- Temperature units
- Background customization
- Independent refresh settings
- Manual weather and GPS refresh
- Diagnostics
- Export preferences as JSON
- Clear weather cache
- Reset preferences

## Requirements

- iPhone or iPad
- Scriptable app
- Compatible iOS and Scriptable versions
- Internet connection for weather updates
- Location and calendar permissions

Native transparency requires a compatible version of iOS and Scriptable.

Large widgets are recommended.

[Download Scriptable](https://apps.apple.com/app/scriptable/id1405459188)

## Installation

1. Install Scriptable from the App Store.
2. Download both JavaScript files:
   - [weather-cal-plus.js](weather-cal-plus.js)
   - [weather-cal-plus-engine.js](weather-cal-plus-engine.js)
3. Import both scripts into Scriptable.
4. Keep the original script names unchanged.
5. Run `weather-cal-plus` to configure your preferences.
6. Grant the required permissions.
7. Add a large Scriptable widget to your Home Screen.
8. Select `weather-cal-plus` as the widget script.

## Privacy

Weather Cal Plus follows a local-first approach.

Location coordinates are used to retrieve weather forecasts through Open-Meteo.

See the [Privacy Policy](PRIVACY.md) for more information.

## Project Status

- Current version: 4.3.1
- Edition: Native Transparency & Smart Refresh
- Cross-device compatibility testing is ongoing.

See the [Changelog](CHANGELOG.md) for version history.

## Credits

Weather Cal Plus is based on the original [Weather Cal](https://github.com/mzeryck/Weather-Cal) by Maxwell Zeryck.

Special thanks to Maxwell Zeryck for creating the original Weather Cal project and making it available to the Scriptable community.

Weather Cal Plus modifications and enhancements are maintained by **DarKidoz** under the **WidgetLab** project.

Weather data provided by [Open-Meteo](https://open-meteo.com/).

## License

Distributed under the [MIT License](../LICENSE).

---

<p align="center">
  <strong>WidgetLab</strong><br>
  Small widgets. Endless possibilities.<br><br>
  Made with ❤️ for the Scriptable community.
</p>
