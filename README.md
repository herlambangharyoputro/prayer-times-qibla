# Prayer Times & Qibla

A small web app that points to the Qibla and shows daily prayer times. It runs entirely in the browser: no server, no account, no tracking. The interface is in Indonesian.

## Features

- **Qibla compass** using the phone's orientation sensor, corrected from magnetic to true north (World Magnetic Model 2025).
- **Prayer times** calculated on the device: Imsak, Fajr, sunrise, Dhuha, Dhuhr, Asr, Maghrib and Isha, with a countdown to the next prayer.
- **Location** from GPS, a list of Indonesian cities, or typed coordinates. It changes only when you ask it to.
- **Privacy**: the location stays in the browser's local storage and is never sent anywhere.

## Install

Open the site and add it to the home screen. After the first visit it works offline.

- **Android**: Chrome menu, then "Install app" or "Add to Home screen".
- **iPhone**: Safari share button, then "Add to Home Screen".

## Calculation

| Item | Method |
| --- | --- |
| Qibla | Great-circle bearing to the Kaaba |
| Fajr and Isha | Sun 18° below the horizon (Muhammadiyah, Munas Tarjih XXXI) |
| Asr | Shadow equals object height plus its noon shadow |
| Sunrise and Maghrib | Sun at least 1° below the horizon, adjusted for elevation |
| Margin | 1 minute, then rounded up (sunrise: 2 minutes earlier, rounded down) |

Tests compare the results with Muhammadiyah timetables for Surabaya, Yogyakarta and Kendari (18 February to 19 March 2026). The five daily prayers match within one minute. Other places and seasons have not been checked against an official timetable, so confirm with your local mosque.

## Compass accuracy

Phone compasses are affected by metal, magnets and vehicles. Hold the phone flat, move it in a figure eight to calibrate, and compare the direction with a verified mosque.

## Quran text

`quran/quran-uthmani.txt` is an unmodified copy of the [Tanzil](https://tanzil.net) Quran Text (Uthmani, version 1.1), licensed under CC BY 3.0. The licence does not allow changes to the text, and a test checks the file's checksum. The font is Amiri Quran, under the SIL Open Font License 1.1.

## Run locally

Serve the folder and open it in a browser:

```sh
python3 -m http.server 8000
```

GPS and sensors need HTTPS or `localhost`. After changing any app file, refresh the offline file list, then run the tests (Node.js 20 or later):

```sh
npm run build:sw
npm test
```
