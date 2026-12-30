# How deep is the snow?

Snow on the ground, today's snowfall hour by hour and the next six days, for 4,200 ski resorts, 3,300 of them in Europe. A web page that installs on a phone like an app. No account, no ads, no tracking, no API key.

**[Open it](https://athaus45.github.io/howdeep/)**, or go straight to a resort: [Val Thorens](https://athaus45.github.io/howdeep/#/val-thorens-fr), [Verbier](https://athaus45.github.io/howdeep/#/4-vallees-verbier-la-tzoumaz-nendaz-veysonnaz-thyon-ch), [Niseko](https://athaus45.github.io/howdeep/#/niseko-united-jp).

![Two phone screens: 78 cm measured at Val Thorens in light mode, 210 cm at La Grave in dark mode](docs/screens.png)

## Measured first, estimated otherwise

Most snow apps show either what the resort announces or what a weather model computes. Both can be far off. This one shows what a public station **measured**, with its name, altitude and date, as long as it is close to the resort (15 km), at a similar altitude (400 m, or 150 m for a small hill) and recent (4 days). Otherwise it shows the weather models and says "Estimated".

| Where | Measured by | Stations | Delay |
|---|---|---|---|
| France | Météo-France | 320 | 1 to 2 days |
| Switzerland | SLF | 210 | hours |
| Austria | GeoSphere Austria, Land Tirol | 280 | hours to 1 day |
| Germany | Deutscher Wetterdienst, above 500 m | 370 | 1 day |
| Italy | Alto Adige, Trentino, Lombardia, Friuli Venezia Giulia | 150 | hours |
| Slovenia | ARSO | 65 | minutes |
| Czechia | ČHMÚ | 90 | hours |
| Norway | MET Norway | 315 | hours |
| Sweden | SMHI | 310 | hours |
| Finland | FMI | 105 | hours |
| Iceland, Denmark | Veðurstofa Íslands, DMI | 115 | hours to 1 day |
| Estonia, Latvia, Lithuania | Keskkonnaagentuur, LVĢMC, LHMT | 80 | hours to 1 day |
| Russia west of the Urals, Turkey, Balkans, Slovakia, Romania, Spain, Poland, Hungary, Greece, Bavarian Alps | the weather reports that countries send each other, passed on by Deutscher Wetterdienst | 800, a third of them in Russia, few in the mountains | hours |
| Everywhere else | nobody yet | [some networks are waiting for someone](sources/README.md#networks-waiting-for-someone) | |

A gauge that stays near zero while everything around it is deep in snow is left out: it stands on a windswept ridge, or it is broken.

The forecast comes from [Open-Meteo](https://open-meteo.com/), at the base, the middle and the top of each resort: that altitude decides what falls as snow and what falls as rain.

The rain is what remains of the precipitation once the snow is taken out, showers included.

## Install it on a phone

- iPhone: open it in Safari, Share button, Add to Home Screen.
- Android: open it in Chrome, menu, Add to Home screen.

It keeps the last forecast of the resorts you opened, for when there is no signal.

## Help

The most useful thing is **your country's snow stations**: one file of about 40 lines. Next come languages: one file of texts. [CONTRIBUTING.md](CONTRIBUTING.md) explains both, and [this list](sources/README.md#networks-waiting-for-someone) says where to start.

## Run it

Node 22 or later, nothing to install.

```sh
npm run measure   # reads the stations, writes data/measurements.json
npm start         # http://localhost:4170
npm test
```

Plain HTML, CSS and JavaScript, no framework, no build. GitHub Actions reads the stations every three hours and publishes the site, and rebuilds the list of resorts twice a month.

## Not an avalanche bulletin

A depth says nothing about the stability of the snow. Read the official avalanche bulletin before leaving the pistes.

## Licences

- Code: [MIT](LICENSE).
- `data/resorts.json`, `data/corrections.json`: [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), from [OpenSkiData](https://openskidata.org/) and OpenSkiMap.org, © OpenStreetMap contributors, [Skimap.org](https://skimap.org/), [Who's On First](https://whosonfirst.org/), © [Mapterhorn](https://mapterhorn.com/). Village names from [GeoNames](https://www.geonames.org/) (CC BY 4.0).
- Forecast: [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Its free service is for non-commercial use: a commercial copy of this site needs their paid plan.
- Measurements: each network keeps its own licence, named in its file in [`sources/`](sources/) and in `measurements.json`. Most are CC BY 4.0 or CC0. Lithuania's is CC BY-SA 4.0, Météo-France's is Licence Ouverte 2.0. Altitudes or positions missing from a network come from [Kartverket](https://www.kartverket.no/en/api-and-data/terms-of-use) (CC BY 4.0), the region Friuli Venezia Giulia (IODL 2.0), the Copernicus terrain model through Open-Meteo, and [NOAA's station list](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ncdc:C01688) (CC0). The BUFR tables in `lib/bufr.mjs` come from [WMO](https://github.com/wmo-im/BUFR4) (MIT).
