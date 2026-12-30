# Snow measurements, one file per source

Each file here fetches the snow depth measured by one public network. Adding a
country means adding one file. Nothing else in the project changes, apart from one
line in `index.mjs`.

A source exports:

```js
export default {
  id: 'switzerland',                       // short, never changes
  country: 'CH',                           // two letters, ISO 3166
  name: 'SLF',                             // shown to people, next to the number
  url: 'https://…',                        // page that describes the data
  license: 'CC BY 4.0',                    // must allow reuse, with a link that proves it
  licenseUrl: 'https://…',
  async read({ json, text, many }) {       // helpers that fetch, with a timeout and retries
    return [{
      name: 'Bärentälli',
      lat: 46.6989, lon: 9.8194,
      elevation: 2558,                     // metres
      depth: 79,                           // snow on the ground, centimetres
      fresh: 4,                            // new snow over 24 h, centimetres, or null
      at: '2026-12-30T11:30:00Z',          // when it was measured; a date alone is fine
    }]
  },
}
```

Rules:

- Measured values only. No model, no figure announced by a resort.
- Official access only: a public API or a public file. No scraping of web pages.
- No key. If the network needs one, open an issue first.
- Look for the code that means "missing", and for the one that means "bare ground":
  a missing value must never become 0 cm.
- Keep the parsing in a separate exported function, and test it on a few real lines
  in `test/source-<id>.test.mjs`.

The helpers are in `scripts/build-measurements.mjs`: `json`, `text`, `bytes`, `gunzip`,
`many(items, read)` for a network with one file per station, `elevations(places)` for one that
gives no altitude, and `daysAgo(n)`. Positions need an open licence too: WMO's OSCAR register has none.

Run `npm run measure -- <id>`: it says how many stations your source gave, how long it took,
and what was refused.

`fallback: true` marks a wide network: its stations are only used where no other source has one
within 3 km. `europe.mjs` is the only one: the reports that countries send to each other.

## Networks waiting for someone

Looked at on 30 December 2026.

**Ready to add**: they answer without a key, under an open licence.

| Where | Data | Licence | Good to know |
|---|---|---|---|
| Japan | [JMA, AMeDAS](https://www.jma.go.jp/bosai/amedas/): `data/map/<yyyymmddHH>0000.json`, field `snow`, in cm, on the hour only. Positions in `const/amedastable.json` | [Public Data License 1.0](https://www.jma.go.jp/jma/en/copyright.html) | 336 snow sensors, most of them in the valleys |
| British Columbia | [Automated snow weather stations](https://catalogue.data.gov.bc.ca/dataset/current-season-automated-snow-weather-station-data): [SD.csv](https://www.env.gov.bc.ca/wsd/data_searches/snow/asws/data/SD.csv), one column per station | Open Government Licence, British Columbia | Positions are in [another dataset](https://catalogue.data.gov.bc.ca/dataset/automated-snow-weather-station-locations) |

**Something is missing**

| Where | What stands in the way |
|---|---|
| Catalonia | [XEMA](https://analisi.transparenciacatalunya.cat/d/nzvn-apee), variable `38`, answers well, but its page sends to a [legal notice](https://www.meteo.cat/wpweb/avis-legal/) that asks to request a licence. Someone has to ask Meteocat |
| Spain | AEMET needs a key |
| Andorra | Depths are on a web page only |
| Piemonte | The open dataset stopped in June 2026 |
| Veneto, Valle d'Aosta | No open snow data found so far |
| Poland, Montenegro, North Macedonia | They send their depths to the other countries in BUFR, a binary format: [DWD passes them on](https://opendata.dwd.de/weather/weather_reports/synoptic/international/). Someone has to write a small reader |
| Slovakia | [SHMÚ](https://opendata.shmu.sk/) publishes its automatic gauges, but several are plainly wrong (114 cm in a mild plain, 75 cm on a summit where the observer says 124). The observers' reports are used, through DWD |
| Hungary | Observers' depths are published once a month |
| Romania | Open stations without snow. The snow layer is computed, not measured |
| United Kingdom | The Met Office needs a key |
| United States | SNOTEL (NRCS): its server did not answer from France, the licence is to be checked. Try from where you are |
