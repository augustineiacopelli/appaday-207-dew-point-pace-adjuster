# Dew Point Pace Adjuster (AppADay 207)

Adjust a running pace or a race goal time for heat and humidity. Enter the temperature and either the dew point or the relative humidity, add a base pace or a goal time, and pick a method. The app shows the adjusted midpoint, the published range, the percentage slowdown, a safety state and a chart of how the penalty grows as the dew point climbs.

**Live:** https://augustineiacopelli.github.io/appaday-207-dew-point-pace-adjuster/

Part of the [AppADay portfolio](https://augustineiacopelli.github.io/appaday/).

## Entering times on a phone

Phone number pads have no colon key, so the pace and goal time fields add the colons as you type digits: 900 becomes 9:00, 1030 becomes 10:30, and 33000 becomes 3:30:00. Typing the colons yourself works too.

## Current conditions

Tap **Use my location** and the app asks the browser for your position, then fills in the current temperature and dew point from [Open-Meteo](https://open-meteo.com/), a free weather API that needs no key. Coordinates are rounded to two decimals (about a kilometer) before they are sent, and nothing else leaves the device. If location is denied or the service cannot be reached, the app says so and you can enter conditions by hand.

## Methods and sources

**Hadley.** Mark Hadley's heat chart, keyed on temperature plus dew point. Bands start at 101 (0 to 0.5%), 111 (0.5 to 1%), 121 (1 to 2%), 131 (2 to 3%), 141 (3 to 4.5%), 151 (4.5 to 6%), 161 (6 to 8%) and 171 (8 to 10%). At 181 and above the pace is withheld because hard running is not recommended.

**TrainingPeaks.** TrainingPeaks heat and humidity guidance, also keyed on temperature plus dew point. Bands start at 130 (2 to 3%), 150 (3 to 5%), 165 (5 to 8%) and 180 (8 to 10%, with a danger advisory).

**RunnersConnect.** The RunnersConnect dew point chart, keyed on dew point alone. Bands start at 55 (1 to 2%), 60 (2 to 3%), 65 (3 to 5%), 70 (5 to 8%, run by effort), 75 (12 to 15%, skip hard workouts) and 80 (pace withheld).

**Linear.** A simple model that adds 0.025 minutes (1.5 seconds) per mile for every degree of dew point above 60, or that amount divided by 1.609344 per kilometer. It gives a single value and has no cutoff.

**Compare All** shows the four methods side by side and overlays their midpoints on the chart.

## Edge rule

The dew point is rounded to a whole degree before any lookup, whether it was typed in or converted from humidity with the Magnus formula (b 17.62, c 243.12). A value at or above a band's lower bound belongs to that band. The TrainingPeaks and RunnersConnect tables repeat each boundary number in two rows, so those two methods show a footnote saying that an exact boundary reading uses the higher band.

## Three states

**Pace** shows the midpoint, the range and the percentage. **Advisory** shows the same numbers with a warning banner (TrainingPeaks danger, RunnersConnect run by effort or skip hard workouts). **Withheld** shows only a safety message, and the chart hatches the dew points where that happens.

## Race mode

Enter a goal time and pick 5K, 10K, Half, Marathon or a custom distance. The app shows the adjusted finish as a midpoint and a range, plus even splits at the midpoint pace in miles or kilometers, with a prorated final split (a marathon in miles gives 27 splits).

## Disclaimer

These are estimates, not medical advice. Heat tolerance varies with fitness, acclimation, sun, wind and hydration. Slow down or stop if you feel dizzy, confused, chilled or stop sweating.

## Running the tests

The math lives in a frozen `DewCalc` object between the `/* CALC-START */` and `/* CALC-END */` markers in `index.html`, with no DOM access. `test.js` extracts that region with Node's `vm` module and checks the band edges for every method, the reference case (85 F, 70 F dew point, 9:00 per mile), the humidity conversion, pace parsing and formatting, unit round trips and marathon splits.

```
node test.js
```

## Details

Single self-contained `index.html`, vanilla HTML, CSS and JavaScript, no Claude API. Settings (default method, default unit, reset with an in-app confirm step) live behind the gear button. Inputs are saved to localStorage under `appaday-207-dewpace`. Works offline once loaded, except for the optional Use my location lookup.
