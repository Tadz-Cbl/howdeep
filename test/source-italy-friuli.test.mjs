import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, place } from '../sources/italy-friuli.mjs'

const XML = `<meteo_data>
          <observation_time>30/12/2026 15.00 UTC</observation_time>
          <station_name>Piancavallo</station_name>
          <station_altitude quota="m">1275</station_altitude>
          <hneve um="cm" description="altezza neve">13.0</hneve>
     </meteo_data>`

// Rows of the open list, as published.
const LIST = [
  { localit: 'PIANCAVALLO', altitudine: '1280', latitudine: '46.1', longitudine: '12.5' },
  { localit: 'Piancavallo', altitudine: '1275', latitudine: '46.2', longitudine: '12.6' },
  { localit: 'VALICO DI FUSINE', altitudine: '849', latitudine: '46.5', longitudine: '13.6' },
]

test('FVG: the last hour, placed by name and altitude', () => {
  assert.deepEqual(parse(XML, LIST), { name: 'Piancavallo', lat: 46.2, lon: 12.6, elevation: 1275, depth: 13, fresh: null, at: '2026-12-30T15:00:00Z' })
  assert.deepEqual(place('Fusine Valico', 849, LIST), { lat: 46.5, lon: 13.6 })
  assert.equal(place('Piancavallo', 400, LIST), null)
  assert.equal(place('Sappada', 1275, LIST), null)
  assert.equal(parse(XML.replace(/<hneve.*/, ''), LIST), null)
})
