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
  async read({ json, text, gunzip }) {     // helpers that fetch, with a timeout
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
- Keep the parsing in a separate exported function, and test it on a few real lines
  in `test/sources.test.mjs`.

Run `npm run measure`: it says how many stations each source gave, and what it refused.

## Networks waiting for someone

Checked on 30 December 2026: they answer without a key. The licence is the one that the network states.

| Where | Data | Licence | Good to know |
|---|---|---|---|
| Austria | [GeoSphere, TAWES stations](https://data.hub.geosphere.at/dataset/tawes-v1-10min): parameter `SCHNEE`, in cm, every 10 minutes. [API](https://dataset.api.hub.geosphere.at/v1/docs/) | CC BY 4.0 | 288 stations, not all measure snow |
| Japan | [JMA, AMeDAS](https://www.jma.go.jp/bosai/amedas/): `data/map/<yyyymmddHH>0000.json`, field `snow`, in cm, on the hour only. Positions in `const/amedastable.json` | [Public Data License 1.0](https://www.jma.go.jp/jma/en/copyright.html) | 336 snow sensors, most of them in the valleys |
| British Columbia | [Automated snow weather stations](https://catalogue.data.gov.bc.ca/dataset/current-season-automated-snow-weather-station-data): [SD.csv](https://www.env.gov.bc.ca/wsd/data_searches/snow/asws/data/SD.csv), one column per station | Open Government Licence, British Columbia | Positions are in [another dataset](https://catalogue.data.gov.bc.ca/dataset/automated-snow-weather-station-locations) |
| Catalonia | [XEMA](https://analisi.transparenciacatalunya.cat/resource/nzvn-apee.json?$limit=5&codi_variable=38): variable `38`, in cm | "See Terms of Use": to be checked | |
| United States | SNOTEL, from the NRCS | to be checked | Its server did not answer from France: try from where you are |

Norway, Italy, Spain, Slovakia, Sweden and the others: nobody has looked yet.
