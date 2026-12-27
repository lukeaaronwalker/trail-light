# trail-light

An offline sun and moon app for backpacking: how much daylight is left, how much moonlight to
expect, when the sun rises, today and on any future date.

A web app installed to an iPhone's Home Screen. There is no server: every time is calculated on
the phone with [almanac](https://github.com/openwatersio/almanac), from the current GPS location
or the last one saved.

## Run it

Node 22.12 or newer.

```bash
npm install
npm run dev                        # while working on it; no service worker, so no offline
npm run build && npm run preview   # the built app, at http://localhost:4173/
```

`dist/` is the whole app: static files that work from any folder of an HTTPS site. A phone needs
HTTPS to give its location and to keep the app for offline use.

## Check it

```bash
npm run check             # types and unit tests
npx playwright install chromium
npm run test:acceptance   # calculations, then the built app in a browser
```

Barlow is shipped under the SIL Open Font License, in `public/fonts/LICENSE.txt`.
