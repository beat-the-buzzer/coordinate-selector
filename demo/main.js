import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { feature } from 'topojson-client';
import worldTopology from 'world-atlas/countries-110m.json';
import '../src/style.css';
import { CoordinateSelector } from '../src/index.js';
import './style.css';

const worldBounds = L.latLngBounds([[-90, -180], [90, 180]]);
const map = L.map('map', {
  crs: L.CRS.EPSG4326,
  zoomControl: false,
  attributionControl: false,
  maxBounds: worldBounds,
  maxBoundsViscosity: 1,
  minZoom: -2,
  maxZoom: 6,
  zoomSnap: 0.1,
  zoomDelta: 0.5,
}).fitBounds(worldBounds, { animate: false });

const countries = feature(worldTopology, worldTopology.objects.countries);
L.geoJSON(countries, {
  interactive: false,
  style: {
    color: '#78a0b7',
    weight: 0.7,
    opacity: 0.9,
    fillColor: '#356b8a',
    fillOpacity: 1,
  },
}).addTo(map);

L.control.attribution({ prefix: false, position: 'topright' }).addTo(map);
map.attributionControl.addAttribution('Natural Earth');

L.control.zoom({
  position: 'bottomright',
  zoomInTitle: '放大地图',
  zoomOutTitle: '缩小地图',
}).addTo(map);

map.createPane('graticulePane').style.zIndex = '410';
map.createPane('graticuleLabelsPane').style.zIndex = '420';

let graticuleLayer;
let graticuleLabelsLayer;

function formatLatitude(latitude) {
  if (latitude === 0) return '0°';
  return `${Math.abs(latitude)}°${latitude > 0 ? 'N' : 'S'}`;
}

function formatLongitude(longitude) {
  if (longitude === 0) return '0°';
  return `${Math.abs(longitude)}°${longitude > 0 ? 'E' : 'W'}`;
}

function addGraticuleLabel(layer, point, text, className, iconSize, iconAnchor) {
  L.marker(point, {
    pane: 'graticuleLabelsPane',
    keyboard: false,
    interactive: false,
    icon: L.divIcon({
      className: `graticule-label ${className}`,
      html: text,
      iconSize,
      iconAnchor,
    }),
  }).addTo(layer);
}

function renderGraticule() {
  if (graticuleLayer) map.removeLayer(graticuleLayer);
  if (graticuleLabelsLayer) map.removeLayer(graticuleLabelsLayer);

  const longitudeStep = map.getSize().x < 560 ? 60 : 30;
  graticuleLayer = L.layerGroup();
  graticuleLabelsLayer = L.layerGroup();

  for (let longitude = -180; longitude <= 180; longitude += longitudeStep) {
    L.polyline([[-90, longitude], [90, longitude]], {
      pane: 'graticulePane',
      interactive: false,
      color: '#b2c9d8',
      opacity: 0.28,
      weight: 1,
    }).addTo(graticuleLayer);
    const longitudeAnchor = longitude === -180
      ? [0, -20]
      : longitude === 180
        ? [48, -20]
        : [24, -20];
    addGraticuleLabel(
      graticuleLabelsLayer,
      [-90, longitude],
      formatLongitude(longitude),
      'longitude-label',
      [48, 18],
      longitudeAnchor,
    );
  }

  for (let latitude = -60; latitude <= 60; latitude += 30) {
    L.polyline([[latitude, -180], [latitude, 180]], {
      pane: 'graticulePane',
      interactive: false,
      color: latitude === 0 ? '#b2c9d8' : '#9bb8cb',
      opacity: latitude === 0 ? 0.42 : 0.28,
      weight: latitude === 0 ? 1.2 : 1,
    }).addTo(graticuleLayer);

    addGraticuleLabel(
      graticuleLabelsLayer,
      [latitude, -180],
      formatLatitude(latitude),
      'latitude-label',
      [42, 18],
      [0, 9],
    );
  }

  graticuleLayer.addTo(map);
  graticuleLabelsLayer.addTo(map);
}

renderGraticule();
map.on('resize', renderGraticule);

const continentLabelsLayer = L.layerGroup();
const continentLabels = [
  ['北美洲', [48, -108]],
  ['南美洲', [-22, -62]],
  ['欧洲', [52, 18]],
  ['非洲', [2, 20]],
  ['亚洲', [43, 94]],
  ['大洋洲', [-25, 137]],
  ['南极洲', [-79, 10]],
];

for (const [name, point] of continentLabels) {
  addGraticuleLabel(continentLabelsLayer, point, name, 'continent-label', [84, 24], [42, 12]);
}

function updateContinentLabels() {
  if (map.getZoom() > 1.5) map.removeLayer(continentLabelsLayer);
  else continentLabelsLayer.addTo(map);
}

updateContinentLabels();
map.on('zoomend', updateContinentLabels);

const coordinateNodes = {
  north: document.querySelector('#north'),
  south: document.querySelector('#south'),
  east: document.querySelector('#east'),
  west: document.querySelector('#west'),
};
const emptyState = document.querySelector('#empty-state');
const coordinateForm = document.querySelector('#coordinate-form');
const coordinateError = document.querySelector('#coordinate-error');
const status = document.querySelector('#selection-status');
const selectModeButton = document.querySelector('#select-mode');
const panModeButton = document.querySelector('#pan-mode');

const selector = new CoordinateSelector(map, {
  color: '#e6523b',
  onChange(bounds) {
    const hasSelection = Boolean(bounds);
    emptyState.hidden = hasSelection;
    status.textContent = hasSelection ? '已选择区域' : '尚未选择';
    if (!bounds) {
      for (const node of Object.values(coordinateNodes)) node.value = '';
      coordinateError.hidden = true;
      return;
    }
    for (const [key, node] of Object.entries(coordinateNodes)) {
      node.value = bounds[key].toFixed(5);
    }
  },
});

document.querySelector('#clear-selection').addEventListener('click', () => selector.clear());

function setMode(selecting) {
  selector.setEnabled(selecting);
  selectModeButton.classList.toggle('is-active', selecting);
  panModeButton.classList.toggle('is-active', !selecting);
  selectModeButton.setAttribute('aria-pressed', String(selecting));
  panModeButton.setAttribute('aria-pressed', String(!selecting));
}

selectModeButton.addEventListener('click', () => setMode(true));
panModeButton.addEventListener('click', () => setMode(false));

coordinateForm.addEventListener('submit', (event) => {
  event.preventDefault();
  coordinateError.hidden = true;

  try {
    const bounds = Object.fromEntries(
      Object.entries(coordinateNodes).map(([key, input]) => [key, input.valueAsNumber]),
    );
    if (Object.values(bounds).some((value) => !Number.isFinite(value))) {
      throw new TypeError('请填写北纬、南纬、东经和西经。');
    }
    selector.setBounds(bounds);
  } catch (error) {
    coordinateError.textContent = error.message;
    coordinateError.hidden = false;
  }
});

coordinateForm.addEventListener('input', () => {
  coordinateError.hidden = true;
});