// Units and dates. The app stores metres, centimetres and Celsius, and converts here only.

export function makeFormat(language, units) {
  const us = units === 'imperial'
  const number = (value, digits = 0) =>
    new Intl.NumberFormat(language, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value)
  // Under 10, half a unit matters; above, it is noise.
  const small = (value) => number(value, value > 0 && value < 9.95 ? 1 : 0)

  return {
    us,
    depthUnit: us ? 'in' : 'cm',
    depth: (cm) => Math.round(us ? cm / 2.54 : cm),
    snow: (cm) => `${small(us ? cm / 2.54 : cm)}\u00A0${us ? 'in' : 'cm'}`,
    rain: (mm) => (us ? `${number(mm / 25.4, 1)}\u00A0in` : `${number(mm)}\u00A0mm`),
    range: (low, high) => (us ? `${number(Math.round(low * 0.328084) * 10)}–${number(Math.round(high * 0.328084) * 10)}\u00A0ft` : `${number(low)}–${number(high)}\u00A0m`),
    altitude: (m) => (us ? `${number(Math.round(m * 3.28084 / 10) * 10)}\u00A0ft` : `${number(m)}\u00A0m`),
    distance: (km) => (us ? `${number(km * 0.621371)}\u00A0mi` : `${number(km)}\u00A0km`),
    degrees: (c) => `${number(us ? c * 1.8 + 32 : c).replace(/^-0$/, '0').replace('-', '\u2212')}°`,
    // A bare date is read as noon UTC so that no time zone moves it to the day before.
    weekday: (date) => new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00Z`)),
    day: (at) => new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(at.length === 10 ? `${at}T12:00Z` : at)),
    country: (code) => (code ? new Intl.DisplayNames([language], { type: 'region' }).of(code) : ''),
    list: (names) => new Intl.ListFormat(language, { type: 'conjunction' }).format(names),
    count: (n) => number(n),
    hour: (h) => (us ? `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}` : `${h}\u00A0h`),
  }
}

// The snow stake: how high it goes and how often it changes colour, in the shown unit.
const STAKES = {
  metric: [[100, 10, 50], [200, 20, 100], [300, 50, 100], [500, 50, 100], [1000, 100, 200]],
  imperial: [[40, 4, 20], [80, 8, 40], [120, 20, 40], [200, 20, 40], [400, 40, 80]],
}
export function stake(depth, units) {
  const scales = STAKES[units === 'imperial' ? 'imperial' : 'metric']
  const [top, band, label] = scales.find(([max]) => depth <= max * 0.7) ?? scales.at(-1)
  return { top, band, label }
}

export const plain = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[-'’./]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b(saint|sankt|sant|san)\b/g, 'st').replace(/\b(sainte|santa)\b/g, 'ste')

export function search(resorts, query, limit = 12) {
  const words = plain(query).split(' ').filter(Boolean)
  if (!words.length) return []
  return resorts
    .map((r) => {
      r.text ??= plain(`${r.name} ${r.otherNames} ${r.towns} ${r.region}`)
      if (!words.every((w) => r.text.includes(w))) return null
      const name = plain(r.name)
      const other = ` ${plain(`${r.otherNames} ${r.towns}`)}`
      const rank = name === words.join(' ') ? 0 : name.startsWith(words[0]) ? 1
        : ` ${name}`.includes(` ${words[0]}`) || other.includes(` ${words[0]}`) ? 2 : 3
      return { r, rank }
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || (b.r.top - b.r.base) - (a.r.top - a.r.base))
    .slice(0, limit)
    .map(({ r }) => r)
}
