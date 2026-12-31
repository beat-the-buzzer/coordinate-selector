import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../src/style.css';
import { CoordinateSelector } from '../src/index.js';
import './style.css';

const map = L.map('map', {
  zoomControl: false,
  attributionControl: false,
  worldCopyJump: true,
}).setView([23, 8], 2);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 贡献者',
  maxZoom: 19,
}).addTo(map);

L.control.attribution({ prefix: false }).addTo(map);

L.control.zoom({
  position: 'bottomright',
  zoomInTitle: '放大地图',
  zoomOutTitle: '缩小地图',
}).addTo(map);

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