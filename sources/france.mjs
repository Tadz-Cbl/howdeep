// Météo-France: daily climatological data, one file per département, published with a
// delay of one or two days. Includes the ski resorts' own observers and the Nivôse stations.
const DATASET = 'https://www.data.gouv.fr/api/1/datasets/donnees-climatologiques-de-base-quotidiennes/'

// Départements with ski lifts: Alps, Pyrenees, Massif Central, Jura, Vosges, Corsica.
const DEPARTEMENTS = ['01', '04', '05', '06', '07', '09', '11', '12', '15', '20', '25', '26', '31', '38',
  '39', '42', '43', '48', '63', '64', '65', '66', '67', '68', '73', '74', '88', '90']

const DOUBTFUL = '2' // Météo-France's own quality code

export function parse(csv, since) {
  const [head, ...lines] = csv.split('\n')
  const at = Object.fromEntries(head.trim().split(';').map((name, i) => [name, i]))
  const latest = new Map()
  for (const line of lines) {
    const cell = line.split(';')
    const day = cell[at.AAAAMMJJ]
    if (!day || day < since) continue
    const value = (field) => {
      const raw = cell[at[field]]?.trim()
      return raw && cell[at[`Q${field}`]]?.trim() !== DOUBTFUL ? Number(raw) : null
    }
    // Depth at 6 h UTC, else the highest of the day.
    const depth = value('NEIGETOT06') ?? value('NEIGETOTX')
    if (depth == null) continue
    const id = cell[at.NUM_POSTE]
    if (latest.get(id)?.day > day) continue
    latest.set(id, {
      day,
      name: tidy(cell[at.NOM_USUEL]),
      lat: Number(cell[at.LAT]), lon: Number(cell[at.LON]), elevation: Number(cell[at.ALTI]),
      depth, fresh: value('HNEIGEF'),
      at: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`,
    })
  }
  return [...latest.values()].map(({ day, ...station }) => station)
}

// Drops the codes of the network at the end of the names, and the capitals:
// "ST PIERRE DELS FORCATS -S-" reads better as "St Pierre dels Forcats".
function tidy(name) {
  return name.replace(/\s*-S-\s*$/i, '').replace(/[-_ ]+(sapc|nivo|rad|radome|clim|sa)$/i, '').replace(/[-_ ]*NIVOSE$/i, ' (Nivôse)').trim().toLowerCase()
    .replace(/(^|[\s\-'(])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    .replace(/(?<=[\s-])(De|Du|Des|Dels|La|Le|Les|En|Et|Sur|Sous|Aux?|[DL](?='))(?=[\s\-'])/g, (word) => word.toLowerCase())
    .replace(/(\d) M$/, '$1 m')
}

export default {
  id: 'france',
  country: 'FR',
  name: 'Météo-France',
  url: 'https://www.data.gouv.fr/datasets/donnees-climatologiques-de-base-quotidiennes',
  license: 'Licence Ouverte 2.0',
  licenseUrl: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
  async read({ json, gunzip, daysAgo }) {
    // The years are part of the file names: take the addresses from the catalogue.
    const files = (await json(DATASET)).resources.map((r) => r.url)
      .filter((url) => /_latest-.*autres-parametres\.csv\.gz$/.test(url))
      .filter((url) => DEPARTEMENTS.includes(url.match(/Q_(\w+?)_latest/)?.[1]))
    if (!files.length) throw new Error('no file found in the catalogue')
    const since = daysAgo(10).replaceAll('-', '')
    return (await Promise.all(files.map(gunzip))).flatMap((csv) => parse(csv, since))
  },
}
