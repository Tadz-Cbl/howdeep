import { languages } from './i18n/index.js'
import { makeFormat, plain, search, stake } from './lib/format.js'
import { altitudes, byAddress, deepest, distanceKm, flatten, isFresh, isHill, levelsOf, listed, nearby, speaksFor } from './lib/stations.js'
import { forecast, nextSnow, RAINS, read, SNOWS } from './lib/weather.js'

const REPOSITORY = 'https://github.com/Tadz-Cbl/howdeep'
const view = document.getElementById('view')
const foot = document.getElementById('foot')

// ---------- What the browser remembers. Nothing leaves the device.
const memory = { saved: [], levels: {}, answers: {} }
try { Object.assign(memory, JSON.parse(localStorage.getItem('howdeep') ?? '{}')) } catch { /* blocked or damaged: start afresh */ }
function remember() {
  const recent = Object.entries(memory.answers).sort((a, b) => b[1].at - a[1].at).slice(0, 12)
  memory.answers = Object.fromEntries(recent)
  try { localStorage.setItem('howdeep', JSON.stringify(memory)) } catch { /* private window or full: carry on */ }
}

const wanted = navigator.languages.map((l) => l.slice(0, 2)).find((l) => languages[l]) ?? 'en'
let t, f
function settle() {
  const code = languages[memory.language] ? memory.language : wanted
  const units = memory.units ?? (/-(US|LR|MM)$/i.test(navigator.language) ? 'imperial' : 'metric')
  const region = navigator.languages.find((l) => l.startsWith(`${code}-`)) ?? code
  t = languages[code]
  f = makeFormat(region, units)
  document.documentElement.lang = code
  return { code, units }
}
let { code, units } = settle()

// ---------- Small tools
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
class Safe { constructor(text) { this.text = text } }
const show = (value) => (value instanceof Safe ? value.text
  : Array.isArray(value) ? value.map(show).join('')
  : value == null || value === false ? '' : escape(value))
const html = (parts, ...values) => new Safe(parts.reduce((all, part, i) => all + show(values[i - 1]) + part))
const paint = (element, content) => { element.innerHTML = show(content) }
const capital = (text) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

const SKY = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/>',
  partly: '<path d="M8.2 7.2A3.8 3.8 0 0 1 15 8.4M9.9 2.4v1.7M4.3 4.8l1.2 1.2M15.5 4.8l-1.2 1.2M2.9 10.2h1.7"/><path d="M8 19.5a4 4 0 1 1 .7-7.9 5 5 0 0 1 9.4 1.6 3.2 3.2 0 0 1-.6 6.3Z"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 1 1 .8-8.9 5.6 5.6 0 0 1 10.5 1.8 3.6 3.6 0 0 1-.7 7.1Z"/>',
  fog: '<path d="M4 8h11M18 8h2M4 12h2M9 12h11M4 16h9M16 16h4"/>',
  rain: '<path d="M7 14.5a4 4 0 1 1 .7-7.9 5 5 0 0 1 9.4 1.6 3.2 3.2 0 0 1-.6 6.3Z"/><path d="m8.5 17.5-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.4 12 6.6l2.2-2.2M9.8 19.6l2.2-2.2 2.2 2.2M4.4 10.9l3-.8-.8-3M19.6 13.1l-3 .8.8 3M19.6 10.9l-3-.8.8-3M4.4 13.1l3 .8-.8 3"/>',
  storm: '<path d="M7 14.5a4 4 0 1 1 .7-7.9 5 5 0 0 1 9.4 1.6 3.2 3.2 0 0 1-.6 6.3"/><path d="m12.5 11.5-2.5 4.500h3.500l-2.500 4.500"/>',
}
const skyIcon = (kind) => new Safe(
  `<svg class="sky" viewBox="0 0 24 24" role="img" aria-label="${escape(t.sky[kind])}">${SKY[kind]}</svg>`)

// ---------- Data
const once = (load) => {
  let kept
  const get = () => (kept ??= load().catch((error) => { kept = null; throw error }))
  get.forget = () => { kept = null }
  return get
}
const FIELDS = ['id', 'name', 'otherNames', 'country', 'region', 'lat', 'lon', 'base', 'top', 'towns']
const loadResorts = once(async () => {
  const { resorts } = await (await fetch('data/resorts.json')).json()
  return resorts.map((row) => Object.fromEntries(FIELDS.map((name, i) => [name, row[i]])))
})
// Without the measurements the site still works, on the models alone.
const loadMeasurements = once(async () => (await fetch('data/measurements.json')).json())
const measurements = () => loadMeasurements().catch(() => ({ sources: [] }))

// The altitude to show: the one asked for, else the last one chosen, else the middle.
const levelOf = (r, asked) => [asked, memory.levels[r.id]].find((l) => levelsOf(r).includes(l)) ?? 'middle'
const forecastAt = (weather, r, level) => read(weather.answers[levelsOf(r).indexOf(level)])

// The forecast at each altitude, from the network, else the last copy.
async function weatherOf(resort) {
  const known = memory.answers[resort.id]
  if (known && Date.now() - known.at < 20 * 60e3) return known
  try {
    const { lat, lon } = resort
    const answers = await forecast(levelsOf(resort).map((l) => ({ lat, lon, altitude: altitudes(resort)[l] })))
    memory.answers[resort.id] = { at: Date.now(), answers }
    remember()
    return memory.answers[resort.id]
  } catch (error) {
    if (known && read(known.answers[0]).days.length) return { ...known, old: true }
    throw error
  }
}

// ---------- One resort
async function resortPage(id, level, alive) {
  const resort = memory.saved.find((r) => r.id === id) ?? byAddress(await loadResorts(), id)
  if (!alive()) return
  if (!resort) {
    document.title = t.unknownResort
    paint(view, html`<div class="column page"><h1 tabindex="-1">${t.unknownResort}</h1><p><a class="plain" href="#/">${t.back}</a></p></div>`)
    return
  }
  id = resort.id // an old address may have led here
  document.title = `${resort.name}, ${t.onTheGround.toLowerCase()}`
  const at = altitudes(resort)
  level = levelOf(resort, level)
  const isSaved = () => memory.saved.some((r) => r.id === id)

  paint(view, html`
    <header class="hero">
      <div class="column">
        <nav>
          <a class="plain" href="#/">${t.back}</a>
          <button class="plain" id="save" aria-pressed="${isSaved()}">${isSaved() ? t.savedState : t.save}</button>
        </nav>
        <h1 tabindex="-1" class="${resort.name.length > 52 ? 'long longest' : resort.name.length > 26 ? 'long' : ''}">${resort.name}</h1>
        <p class="quiet place">${[resort.region, f.country(resort.country)].filter(Boolean).join(', ')}${isHill(resort) && `, ${f.altitude(at.middle)}`}</p>
        <p class="label">${t.onTheGround}</p>
        <p class="depth" id="depth" aria-live="polite"><span class="wait"></span></p>
        <p class="proof" id="proof"></p>
      </div>
      <div class="ground" id="ground" aria-hidden="true"><div class="column"><div class="stake" id="stake"></div></div><div class="snow"></div></div>
    </header>
    <div class="column">
      ${levelsOf(resort).length > 1 && html`<fieldset class="levels"><legend>${t.altitude}</legend>${levelsOf(resort).map((l) => html`
        <label><input type="radio" name="level" value="${l}" ${l === level && 'checked'}>
        <span><b>${t[l]}</b> ${f.altitude(at[l])}</span></label>`)}
      </fieldset>`}
      <div id="weather"></div>
      <div id="measured"></div>
    </div>`)

  const part = (name) => document.getElementById(name)
  part('save').onclick = ({ currentTarget }) => {
    memory.saved = isSaved() ? memory.saved.filter((r) => r.id !== id) : [...memory.saved, { ...resort, text: undefined }]
    remember()
    currentTarget.setAttribute('aria-pressed', isSaved())
    currentTarget.textContent = isSaved() ? t.savedState : t.save
  }

  // Two answers, in any order: each one is drawn as it comes.
  let weather = null, around = null
  const draw = () => {
    if (!alive()) return
    const now = weather && forecastAt(weather, resort, level)
    drawDepth(around && speaksFor(around, resort, level), now, around !== null && weather !== null)
    if (now && now.days.length) paint(part('weather'), forecastBlocks(now, weather))
  }
  view.querySelector('.levels')?.addEventListener('change', ({ target }) => {
    level = target.value
    memory.levels[id] = level
    remember()
    history.replaceState(null, '', `#/${id}/${level}`)
    draw()
  })

  const loadWeather = () => weatherOf(resort).then((w) => { weather = w; draw() }, () => {
    if (!alive()) return
    weather = false
    draw()
    paint(part('weather'), html`<p class="note">${t.failed} <button class="plain" id="retry">${t.retry}</button></p>`)
    part('retry').onclick = () => { paint(part('weather'), ''); loadWeather() }
  })
  await Promise.all([
    measurements().then((m) => {
      around = nearby(flatten(m), resort)
      draw()
      if (alive() && m.sources.length) paint(part('measured'), measuredBlock(listed(around)))
    }),
    loadWeather(),
  ])
}

// A measurement if there is one, else the models, else a dash once nothing more can come.
function drawDepth(station, now, complete) {
  const cm = station?.depth ?? (complete ? now?.depth : null)
  const ground = document.getElementById('ground')
  if (cm == null) {
    if (complete) {
      paint(document.getElementById('depth'), '–')
      paint(document.getElementById('proof'), '')
      paint(document.getElementById('stake'), '')
      ground.style.setProperty('--level', 0)
    }
    return
  }
  const value = f.depth(cm)
  paint(document.getElementById('depth'), html`${value}<small>${f.depthUnit}</small>`)
  paint(document.getElementById('proof'), station ? proofOf(station) : t.estimated)

  const { top, band, label } = stake(value, units)
  const height = Math.min(1, value / top)
  ground.style.setProperty('--level', height)
  ground.style.setProperty('--band', band / top)
  const marks = Array.from({ length: Math.floor(top / label) }, (_, i) => (i + 1) * label)
  paint(document.getElementById('stake'), marks.filter((m) => m / top > height + 0.04).map((m) => html`<i style="--at:${m / top}">${m}</i>`))
}

function proofOf(station) {
  const today = new Date().toISOString().slice(0, 10) === station.at.slice(0, 10)
  const altitude = f.altitude(station.elevation), away = station.km < 1 ? '' : f.distance(station.km)
  return today ? t.measuredToday(station.name, altitude, away) : t.measuredAt(station.name, altitude, away, f.day(station.at))
}

function forecastBlocks({ hour, days }, weather) {
  const [today, ...others] = days
  const next = nextSnow(days)
  const most = Math.max(1, ...today.hours)
  const when = new Date(weather.at).toLocaleString(code, { weekday: 'long', hour: 'numeric', minute: '2-digit' })
  return html`
    ${weather.old && html`<p class="note">${t.offline(when)}</p>`}
    <section>
      <h2>${t.today}${today.snow >= 0.1 && html`<b>${f.snow(today.snow)}</b>`}</h2>
      ${today.snow >= 0.1
        ? html`<div class="hours" role="img" aria-label="${t.hourly(f.snow(today.snow))}">${today.hours.map((cm, h) => html`
            <i class="${h > hour ? 'later' : ''}" style="--share:${cm / most}"></i>`)}</div>
          <div class="axis" aria-hidden="true">${[0, 6, 12, 18].map((h) => html`<span>${f.hour(h)}</span>`)}</div>`
        : html`<p class="big">${t.noSnowToday} ${next ? t.nextSnow(f.weekday(next.date), f.snow(next.snow)) : t.noSnowAhead(others.length)}</p>`}
      ${today.rain >= RAINS && html`<p class="quiet">${t.rainOf(f.rain(today.rain))}</p>`}
    </section>
    <section>
      <h2>${t.days}</h2>
      <ul class="days">${others.map((day) => html`
        <li>
          <span>${capital(f.weekday(day.date))}</span>
          ${skyIcon(day.sky)}
          <span>${day.snow >= SNOWS && html`<b>${f.snow(day.snow)}</b>`}${day.rain >= RAINS && html`<small>${t.rainOf(f.rain(day.rain))}</small>`}</span>
          <span class="quiet">${f.degrees(day.min)}</span><span>${f.degrees(day.max)}</span>
        </li>`)}
      </ul>
    </section>`
}

const measuredBlock = (around) => html`
  <section>
    <h2>${t.measured}</h2>
    ${around.length
      ? html`<ul class="stations">${around.map((s) => html`
          <li><span class="quiet">${f.altitude(s.elevation)}</span>
          <span>${s.name}<small>${f.day(s.at)}${s.km >= 1 && `, ${f.distance(s.km)}`}</small></span>
          <b>${f.depth(s.depth)}\u00A0${f.depthUnit}</b></li>`)}</ul>`
      : html`<p class="note">${t.noStation} <a href="${REPOSITORY}/tree/main/sources">${t.addSource}</a></p>`}
  </section>`

// ---------- The list
async function listPage(alive) {
  document.title = t.title
  paint(view, html`
    <div class="column page">
      <h1 tabindex="-1">${t.title}</h1>
      <div class="find">
        <input id="query" type="search" placeholder="${t.search}" aria-label="${t.search}" autocomplete="off" spellcheck="false" enterkeyhint="search">
        <button id="near">${t.nearMe}</button>
      </div>
      <div id="found" aria-live="polite"></div>
      <div id="mine"></div>
      <div id="record"></div>
    </div>`)
  const query = document.getElementById('query')
  const found = document.getElementById('found')
  // The village is shown when it is what the person typed: "Davos" under Parsenn.
  const village = (r) => { const typed = plain(query.value); return typed && r.towns.split(', ').find((town) => plain(town).startsWith(typed)) }
  const line = (r, right) => html`<li><a href="#/${r.id}"><span>${r.name}<small>${[village(r), r.region, f.country(r.country)].filter(Boolean).join(', ')}</small></span>${right}</a></li>`
  const heights = (r) => html`<span class="quiet">${f.range(r.base, r.top)}</span>`

  query.oninput = async () => {
    const resorts = await loadResorts()
    if (!alive()) return
    const results = search(resorts, query.value)
    document.getElementById('mine').hidden = document.getElementById('record').hidden = query.value.trim() !== ''
    paint(found, !query.value.trim() ? '' : results.length
      ? html`<ul class="resorts">${results.map((r) => line(r, heights(r)))}</ul>`
      : html`<p class="note">${t.noResort}</p>`)
  }
  query.onkeydown = ({ key }) => { if (key === 'Enter') found.querySelector('a')?.click() }

  document.getElementById('near').onclick = () => {
    paint(found, html`<p class="note">${t.locating}</p>`)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const here = { lat: coords.latitude, lon: coords.longitude }
      const closest = (await loadResorts()).map((r) => ({ r, km: distanceKm(here, r) })).sort((a, b) => a.km - b.km).slice(0, 8)
      if (alive()) paint(found, html`<h2>${t.around}</h2><ul class="resorts">${closest.map(({ r, km }) => line(r, html`<span class="quiet">${f.distance(km)}</span>`))}</ul>`)
    }, () => alive() && paint(found, html`<p class="note">${t.locationRefused}</p>`), { timeout: 10_000, maximumAge: 600_000 })
  }

  const { sources } = await measurements()
  const all = flatten({ sources }).filter((s) => isFresh(s))
  if (!alive()) return
  const depth = (cm, proof) => html`<span class="end"><b>${f.depth(cm)}\u00A0${f.depthUnit}</b>${proof && html`<small>${proof}</small>`}</span>`

  if (memory.saved.length) {
    const rows = memory.saved.map((r) => ({ r, station: speaksFor(nearby(all, r), r, levelOf(r)) }))
    const coming = ({ next, days }) => (next ? `${next.isToday ? t.today : capital(f.weekday(next.date))}, ${f.snow(next.snow)}`
      : days ? t.noSnowAheadShort(days) : '\u00A0')
    const right = ({ station, cm }) => (station ? depth(station.depth, t.measuredShort(f.day(station.at)))
      : cm != null && depth(cm, t.estimatedShort))
    const drawMine = () => alive() && paint(document.getElementById('mine'), html`<h2>${t.saved}</h2>
      ${rows.some((row) => row.old) && html`<p class="quiet">${t.offlineList}</p>`}
      <ul class="resorts">${rows.map((row) => html`<li><a href="#/${row.r.id}"><span>${row.r.name}<small>${coming(row)}</small></span>${right(row)}</a></li>`)}</ul>`)
    drawMine()
    for (const row of rows) weatherOf(row.r).then((weather) => {
      const now = forecastAt(weather, row.r, levelOf(row.r))
      const [today] = now.days
      Object.assign(row, { old: weather.old, cm: now.depth, days: now.days.length - 1,
        next: today?.snow >= SNOWS ? { ...today, isToday: true } : nextSnow(now.days) })
      drawMine()
    }, () => {})
  }

  const resorts = await loadResorts().catch(() => []) // the saved ones above do not need the list
  const record = deepest(resorts, all)
  if (alive() && record.length) paint(document.getElementById('record'), html`<h2>${t.deepest}</h2>
    <p class="quiet">${t.among(f.count(all.length), new Set(all.map((s) => s.country ?? s.source.country)).size)}</p>
    <ul class="resorts">${record.map(({ resort, station, level }) => html`<li><a href="#/${resort.id}/${level}"><span>${resort.name}<small>${station.name}, ${f.altitude(station.elevation)}</small></span>${depth(station.depth, f.day(station.at))}</a></li>`)}</ul>`)
}

// ---------- The foot of the page: settings and sources
let installEvent = null
addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installEvent = event; footer() })

async function footer() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone
  const ios = /iPhone|iPad/.test(navigator.userAgent)
  const { sources } = await measurements()
  paint(foot, html`<div class="column">
    ${!installed && installEvent && html`<p><button id="install">${t.install}</button></p>`}
    ${!installed && ios && html`<p>${t.installIos}</p>`}
    <p class="settings">
      ${Object.entries(languages).map(([key, l]) => html`<button class="plain" lang="${key}" data-language="${key}" aria-pressed="${key === code}">${l.language}</button>`)}
      <span role="group" aria-label="${t.units}">${[['metric', 'cm, °C'], ['imperial', 'in, °F']].map(([key, name]) => html`<button class="plain" data-units="${key}" aria-pressed="${key === units}">${name}</button>`)}</span>
    </p>
    <p>${t.notAvalanche}</p>
    <p>${t.dataFrom}: <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>${sources.map((s) => html`, <a href="${s.url}">${s.name}</a>`)}, <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>, <a href="https://openskidata.org/">OpenSkiData</a>, <a href="https://skimap.org/">Skimap.org</a>, <a href="https://whosonfirst.org/">Who’s On First</a>, <a href="https://mapterhorn.com/">© Mapterhorn</a>, <a href="https://www.geonames.org/">GeoNames</a></p>
    <p><a href="${REPOSITORY}">${t.source}</a></p>
  </div>`)
  const install = document.getElementById('install')
  if (install) install.onclick = () => { installEvent.prompt(); installEvent = null; footer() }
}
foot.onclick = ({ target }) => {
  const { language, units: chosen } = target.closest('button')?.dataset ?? {}
  if (!language && !chosen) return
  if (language) memory.language = language
  if (chosen) memory.units = chosen
  remember();
  ({ code, units } = settle())
  route()
}

// ---------- Addresses: #/ is the list, #/les-angles-fr a resort, #/les-angles-fr/top one of its altitudes
let turn = 0
async function route(moved) {
  const mine = ++turn
  shownAt = Date.now()
  const alive = () => mine === turn
  const [id, level] = location.hash.slice(2).split('/')
  document.documentElement.classList.toggle('resort', id !== '')
  footer()
  try { await (id ? resortPage(id, level, alive) : listPage(alive)) } catch (error) {
    console.error(error)
    if (alive()) paint(view, html`<div class="column page"><p class="note">${t.failed} <button class="plain" id="again">${t.retry}</button></p></div>`)
    if (alive()) document.getElementById('again').onclick = () => route()
  }
  if (moved && alive()) { scrollTo(0, 0); view.querySelector('h1')?.focus({ preventScroll: true }) }
}
addEventListener('hashchange', () => route(true))
// Back on the app after a while: fresh numbers, without touching the page if they are recent.
let shownAt = Date.now()
document.addEventListener('visibilitychange', () => {
  if (document.hidden || Date.now() - shownAt < 20 * 60e3) return
  loadMeasurements.forget()
  route()
})

// Opened from the Home Screen with a single saved resort: straight to it.
if (!location.hash && memory.saved.length === 1 && matchMedia('(display-mode: standalone)').matches) location.replace(`#/${memory.saved[0].id}`)
else route()

// The offline copy. A new version waits until the app is left, so that a page never mixes two.
navigator.serviceWorker?.register('sw.js').then((registration) => {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) registration.waiting?.postMessage('replace')
    else registration.update().catch(() => {})
  })
}).catch(() => {})
