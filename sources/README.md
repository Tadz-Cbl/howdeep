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
