# Prayer Times & Qibla

A small web app with a Qibla compass, daily prayer times, and the Quran with an Indonesian translation. It runs in the browser: no server of its own, no account, no tracking. The interface is in Indonesian.

## Features

- **Qibla compass** using the phone's orientation sensor, corrected from magnetic to true north (World Magnetic Model 2025).
- **Prayer times** calculated on the device: Imsak, Fajr, sunrise, Dhuha, Dhuhr, Asr, Maghrib and Isha, with a countdown to the next prayer.
- **Quran** with search by surah or verse, a juz list, adjustable text size, and an optional translation.
- **Three writing styles**: Madinah (Uthmani), Indonesian standard, and IndoPak, all with tajweed colours.
- **Tajweed colours** with a colour guide; tap a coloured letter to see the rule. Needs a browser with the CSS Custom Highlight API (Chrome 105, Safari 17.2 or later).
- **Latin transliteration** in Indonesian spelling, off by default.
- **Reading marker**: tap a verse number to mark how far you have read, then resume from there. It shows progress towards finishing the Quran and is stored only on that device.
- **Location** from GPS, a list of Indonesian cities, or typed coordinates. It changes only when you ask it to.
- **Qibla line on a map**, vibration when the phone faces the Qibla (where supported), and a warning when the compass looks disturbed.
- **Privacy**: the location stays in the browser's local storage. The only exception is the map: it loads after you tap a button, and OpenStreetMap's tile server then sees the area being shown.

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

## Map

Map tiles come from OpenStreetMap (© OpenStreetMap contributors) under its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/), which allows light use only. For a busier site, change `TILE_URL` in `map.js` to another provider.

## Quran text and translation

`quran/quran-uthmani.txt` is an unmodified copy of the [Tanzil](https://tanzil.net) Quran Text (Uthmani, version 1.1), licensed under CC BY 3.0. The licence does not allow changes to the text, and tests check the checksum of both files. The translation in `quran/indonesian_affairs.csv` is by the Ministry of Religious Affairs of Indonesia, published by [QuranEnc.com](https://quranenc.com/en/browse/indonesian_affairs), version 1.0.1, also unmodified. The font is Amiri Quran, under the SIL Open Font License 1.1.

## Indonesian and IndoPak styles

| Style | Text | Font |
| --- | --- | --- |
| Indonesian (`quran/indonesia.json`) | [Qur'an Kemenag](https://quran.kemenag.go.id/), Mushaf Standar Indonesia | Scheherazade New (OFL 1.1) |
| IndoPak (`quran/indopak.json`) | [DigitalKhatt](https://github.com/DigitalKhatt/digitalkhatt-js) (MIT) | DigitalKhatt IndoPak (OFL 1.1) |

Both texts were taken from [risan/quran-json](https://github.com/risan/quran-json) by `tools/build-styles.py`, which makes two changes:

- **Indonesian**: spacing typos corrected in 28 verses, listed under `spacing` in the file. Letters and marks are unchanged.
- **IndoPak**: Al-Fatihah renumbered so that the basmalah is verse 1, as in the other styles.

Tests compare the consonants of every verse with the Tanzil text. Vowels and marks are not compared, and neither file has been certified by the Ministry's Quran committee (LPMQ).

## Tajweed data

`quran/tajwid.json` is derived from [cpfair/quran-tajweed](https://github.com/cpfair/quran-tajweed) by Collin Fair, licensed under CC BY 4.0. The rules were re-run on the current Tanzil text, positions were mapped back to it, and each range was widened to whole letters (see `tools/build-tajwid.py`). The rules found match the published data in every verse. The Indonesian and IndoPak colours are the same rules, moved to the matching letters by aligning the texts. The colours are a reading aid and have not been reviewed by a qualified teacher.

## Latin transliteration

`quran/latin.json` is the `id-skb` edition generated with [risan/quran-json](https://github.com/risan/quran-json) from the Kemenag Arabic text, and is licensed under CC BY-SA 4.0. It is machine-generated and has not been reviewed by a qualified reader.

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
