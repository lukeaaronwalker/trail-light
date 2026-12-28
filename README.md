# trail-light

An offline sun and moon app for backpacking: how much daylight is left, how much moonlight to
expect, when the sun rises, today and on any future date.

A web app installed to an iPhone's Home Screen. There is no server: every time is calculated on
the phone with [almanac](https://github.com/openwatersio/almanac), for one place: a GPS fix, or
coordinates you type in.

## Use it

- **GPS** is asked when the app opens and when you tap `Update GPS`, never on returning to it.
  Settings can turn off the first. A request still unanswered when you leave is asked again when you
  come back.
- **Time zone:** tap the location at the top of Today. Leave the coordinates empty to change only the
  zone. A zone picked by hand stays through new places and GPS fixes until it can't belong there, or you
  pick the phone's own again.
- **Coordinates:** on the same screen. Latitude and longitude in decimal degrees,
  degrees and minutes, or degrees, minutes and seconds, with the time zone there. A typed place stays,
  tagged `Entered by hand`, until you tap `Update GPS`.
- **Planner** shows any date: its morning, its evening, the daylight between them and the moon of the night that follows.
  The `?` at the top explains the dial and what the times assume.
- **Settings** also choose which thumb the buttons sit by and what the dial counts down to: sunset
  and sunrise, or civil, nautical or astronomical dusk and dawn.

## Run it

Node 22.18 or newer.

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

## Privacy

The app sends your location nowhere: it is used and kept on the phone. This repository is public, so
`npm install` turns on a pre-push check that refuses emails, phone numbers, addresses, precise coordinates,
photos and the like. CI runs it again over the whole history. Commits must carry a username and GitHub's
no-reply email address, contributors' too.

## License

[MIT](LICENSE). The built app also contains almanac (MIT), whose license and notices are published with it
as `licenses.txt`, and the Barlow font, under the SIL Open Font License in `public/fonts/LICENSE.txt`.
