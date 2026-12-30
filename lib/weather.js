// Open-Meteo: free, no key, for non-commercial use. https://open-meteo.com/en/terms
const API = 'https://api.open-meteo.com/v1/forecast'

export function address(places) {
  const list = (pick) => places.map(pick).join(',')
  return `${API}?` + new URLSearchParams({
    latitude: list((p) => p.lat),
    longitude: list((p) => p.lon),
    elevation: list((p) => p.altitude), // decides what falls as snow and what falls as rain
    hourly: 'snowfall,snow_depth',
    daily: 'snowfall_sum,precipitation_sum,temperature_2m_min,temperature_2m_max,weather_code',
    forecast_days: 7,
    timezone: 'auto',
  })
}

// The raw answers, one per place: they are kept as they are for offline use.
export async function forecast(places) {
  const response = await fetch(address(places), { signal: AbortSignal.timeout(12_000) })
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`)
  const answer = await response.json()
  return Array.isArray(answer) ? answer : [answer]
}

export const SNOWS = 0.5 // centimetres in a day: below, the page says nothing
export const RAINS = 1   // millimetres in a day

// Open-Meteo counts 0.7 cm of snow for 1 mm of water. What is left of the precipitation is rain.
// Its own "rain" leaves the showers out, and its "showers" can be snow.
const CM_PER_MM = 0.7
const rainOf = (precipitation, snow) => Math.max(0, precipitation - snow / CM_PER_MM)

// What is in the sky, in one word. What falls the most wins, and wins over the clouds.
export function sky({ snow, rain, code }) {
  if (snow >= SNOWS && snow / CM_PER_MM >= rain) return 'snow'
  if (code >= 95) return 'storm'
  if (rain >= RAINS) return 'rain'
  if (snow >= SNOWS) return 'snow'
  if (code <= 1) return 'sun'
  if (code === 2) return 'partly'
  if (code === 45 || code === 48) return 'fog'
  return 'cloud'
}

// A raw answer, seen from the present hour.
export function read(answer, now = Date.now()) {
  // Hours come without a zone, in the resort's own time.
  const local = new Date(now + answer.utc_offset_seconds * 1000).toISOString()
  const hour = answer.hourly.time.indexOf(`${local.slice(0, 13)}:00`)
  const days = answer.daily.time.map((date, i) => {
    const day = {
      date,
      snow: answer.daily.snowfall_sum[i] ?? 0,
      rain: rainOf(answer.daily.precipitation_sum[i] ?? 0, answer.daily.snowfall_sum[i] ?? 0),
      min: answer.daily.temperature_2m_min[i],
      max: answer.daily.temperature_2m_max[i],
      code: answer.daily.weather_code[i] ?? 3,
      hours: answer.hourly.time.flatMap((t, h) => (t.startsWith(date) ? [answer.hourly.snowfall[h] ?? 0] : [])),
    }
    return { ...day, sky: sky(day) }
  }).filter((day) => day.date >= local.slice(0, 10)) // a copy kept from yesterday starts too early
  const metres = answer.hourly.snow_depth[hour] // undefined once the copy is over a week old
  return {
    hour: Number(local.slice(11, 13)),
    depth: metres == null ? null : metres * 100,
    days,
  }
}

export const nextSnow = (days) => days.slice(1).find((d) => d.snow >= SNOWS) ?? null
