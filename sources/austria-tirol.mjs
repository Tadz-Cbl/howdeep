// Land Tirol: the high stations of the avalanche warning service and of the hydrographic service.
const URL_ = 'https://lawine.tirol.gv.at/data/produkte/ogd.geojson'

export function parse(geojson) {
  return geojson.features.filter((f) => f.properties.HS != null).map(({ geometry, properties: p }) => {
    const [lon, lat, elevation] = geometry.coordinates
    return { name: p.name, lat, lon, elevation, depth: p.HS, fresh: null, at: p.date }
  })
}

export default {
  id: 'austria-tirol',
  country: 'AT',
  name: 'Land Tirol',
  url: 'https://www.data.gv.at/katalog/datasets/bb43170b-30fb-48aa-893f-51c60d27056f',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.data.gv.at/katalog/datasets/bb43170b-30fb-48aa-893f-51c60d27056f',
  async read({ json }) {
    return parse(await json(URL_))
  },
}
