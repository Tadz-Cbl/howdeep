# Contributing

Every contribution goes through a pull request, checked by `npm test`. Small ones are the best ones.

## Add the snow stations of a country

This is what the project needs most. Follow [sources/README.md](sources/README.md): one file in `sources/`, one line in `sources/index.mjs`, one test on a few real lines. The licence must allow reuse: give the link that proves it in the pull request.

Do not have the time to code it? [Open an issue](https://github.com/Tadz-Cbl/howdeep/issues/new?template=station-network.yml) with the address of the data. That is already half of the work.

## Add a language

1. Copy `i18n/en.js` to your language, for example `i18n/de.js`, and translate the texts. Dates, numbers and country names translate themselves.
2. Add it to `i18n/index.js` and to the list in `sw.js`.
3. `npm test` says what is missing.

Say things as a skier would, and keep them short: the page must fit a phone 320 pixels wide.

## A resort is hard to find, or in the wrong country

People search "Flaine", the map says "Le Grand Massif". Some resorts straddle a border. Correct both in `data/corrections.json`, then run `npm run resorts`.

## A resort is wrong or missing

The list comes from OpenStreetMap, through [OpenSkiMap](https://openskimap.org/). Correct it [there](https://www.openstreetmap.org/): everyone benefits, and this site gets it within two weeks. In Europe, a resort is listed as soon as the map shows a lift or a run. A slope with a lift and no name takes the name of the nearest village: name it in OpenStreetMap and it gets its own. Elsewhere it takes a name, two lifts, two runs and 100 m of height difference.

Indoor and plastic slopes have no snow depth: they are left out, by name, under `artificial` in `data/corrections.json`.

## Change the app

- No dependency and no build step: what you write is what runs.
- `lib/` holds the logic, with no access to the page, and is tested. `app.js` draws.
- Text that comes from data goes through the `` html`…` `` tag, which escapes it.
- Look at your change on a phone width, in light and in dark, and attach a screenshot.
- Always say where a number comes from. "Measured" is only for measurements.
