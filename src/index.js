import './style.css';

export class CoordinateSelector {
  constructor(map, options = {}) {
    if (!map || typeof map.containerPointToLatLng !== 'function') {
      throw new TypeError('CoordinateSelector 需要有效的 Leaflet 地图实例。');
    }

    this.map = map;
    this.onChange = options.onChange ?? (() => {});
    this.drawModifier = options.drawModifier ?? null;
    this.bounds = null;
    this.enabled = false;
    this.dragState = null;
    this.originalMapDragging = map.dragging?.enabled() ?? false;

    this.layer = document.createElement('div');
    this.layer.className = 'coordinate-selector-layer';
    this.selection = document.createElement('div');
    this.selection.className = 'coordinate-selector-selection';
    this.selection.style.setProperty('--cs-selection-color', options.color ?? '#e6523b');
    this.selection.hidden = true;
    this.selectionCopy = document.createElement('div');
    this.selectionCopy.className = 'coordinate-selector-selection coordinate-selector-copy';
    this.selectionCopy.style.setProperty('--cs-selection-color', options.color ?? '#e6523b');
    this.selectionCopy.hidden = true;
    this.handles = new Map();
    for (const direction of ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']) {
      const handle = document.createElement('div');
      handle.className = 'coordinate-selector-handle';
      handle.dataset.csHandle = direction;
      handle.setAttribute('aria-hidden', 'true');
      this.handles.set(direction, handle);
      this.selection.append(handle);
    }
    this.layer.append(this.selection);
    this.layer.append(this.selectionCopy);
    this.layer.classList.toggle('has-draw-modifier', Boolean(this.drawModifier));
    map.getContainer().append(this.layer);

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.render = this.render.bind(this);

    this.container = map.getContainer();
    this.container.addEventListener('pointerdown', this.handlePointerDown);
    this.container.addEventListener('pointermove', this.handlePointerMove);
    this.container.addEventListener('pointerup', this.handlePointerUp);
    this.container.addEventListener('pointercancel', this.handlePointerUp);
    map.on('move zoom', this.render);
    this.setEnabled(options.enabled ?? true);
  }

  getBounds() {
    return this.bounds ? { ...this.bounds } : null;
  }

  setBounds(bounds) {
    const values = ['north', 'south', 'east', 'west'];
    if (!bounds || values.some((key) => !Number.isFinite(bounds[key]))) {
      throw new TypeError('请提供有效的北纬、南纬、东经和西经数值。');
    }
    if (
      bounds.north < -90 || bounds.north > 90 ||
      bounds.south < -90 || bounds.south > 90 ||
      bounds.east < -180 || bounds.east > 180 ||
      bounds.west < -180 || bounds.west > 180
    ) {
      throw new RangeError('纬度范围须为 -90 至 90，经度范围须为 -180 至 180。');
    }
    if (bounds.north < bounds.south) {
      throw new RangeError('北纬不能小于南纬。');
    }

    this.bounds = {
      north: bounds.north,
      south: bounds.south,
      east: bounds.east,
      west: bounds.west,
    };
    this.selection.hidden = false;
    this.render();
    this.onChange(this.getBounds());
    return this;
  }

  clear() {
    this.bounds = null;
    this.selection.hidden = true;
    this.selectionCopy.hidden = true;
    this.onChange(null);
  }

  setEnabled(enabled) {
    const nextEnabled = Boolean(enabled);
    if (this.enabled === nextEnabled) return;
    this.enabled = nextEnabled;

    if (this.map.dragging) {
      if (nextEnabled && !this.drawModifier) this.map.dragging.disable();
      else if (this.originalMapDragging) this.map.dragging.enable();
    }
    this.layer.classList.toggle('is-enabled', nextEnabled);
  }

  destroy() {
    this.setEnabled(false);
    this.container.removeEventListener('pointerdown', this.handlePointerDown);
    this.container.removeEventListener('pointermove', this.handlePointerMove);
    this.container.removeEventListener('pointerup', this.handlePointerUp);
    this.container.removeEventListener('pointercancel', this.handlePointerUp);
    this.map.off('move zoom', this.render);
    this.layer.remove();
  }

  handlePointerDown(event) {
    if (!this.enabled || event.button !== 0 || !this.container.contains(event.target)) return;
    if (event.target.closest('.leaflet-control')) return;

    const handle = event.target.closest('[data-cs-handle]');
    const onSelection = this.bounds && (
      this.selection.contains(event.target) || this.selectionCopy.contains(event.target)
    );
    const modifierPressed = !this.drawModifier || event[`${this.drawModifier}Key`];
    if (!onSelection && !modifierPressed) return;

    event.preventDefault();
    event.stopPropagation();
    this.container.setPointerCapture(event.pointerId);

    const point = this.toContainerPoint(event);
    if (
      handle && this.bounds &&
      (this.selection.contains(handle) || this.selectionCopy.contains(handle))
    ) {
      this.dragState = {
        type: 'resize',
        direction: handle.dataset.csHandle,
        bounds: this.getBounds(),
        displayLongitudes: this.getDisplayLongitudes(),
      };
      return;
    }

    if (onSelection && this.bounds) {
      const displayLongitudes = this.getDisplayLongitudes();
      const northWest = this.map.latLngToContainerPoint([this.bounds.north, displayLongitudes.west]);
      const southEast = this.map.latLngToContainerPoint([this.bounds.south, displayLongitudes.east]);
      this.dragState = {
        type: 'move',
        start: point,
        northWest,
        southEast,
      };
      return;
    }

    this.clear();
    this.dragState = { type: 'draw', start: point };
  }

  handlePointerMove(event) {
    if (!this.dragState) return;
    event.preventDefault();
    event.stopPropagation();

    const point = this.toContainerPoint(event);
    if (this.dragState.type === 'draw') {
      this.setFromPoints(this.dragState.start, point);
      return;
    }

    if (this.dragState.type === 'resize') {
      const bounds = { ...this.dragState.bounds };
      const latLng = this.map.containerPointToLatLng(point);
      if (this.dragState.direction.includes('n')) bounds.north = latLng.lat;
      if (this.dragState.direction.includes('s')) bounds.south = latLng.lat;
      if (bounds.north < bounds.south) [bounds.north, bounds.south] = [bounds.south, bounds.north];
      const centerLongitude = (
        this.dragState.displayLongitudes.west + this.dragState.displayLongitudes.east
      ) / 2;
      const pointerLongitude = this.unwrapLongitudeNear(latLng.lng, centerLongitude);
      const west = this.dragState.direction.includes('w')
        ? pointerLongitude
        : this.dragState.displayLongitudes.west;
      const east = this.dragState.direction.includes('e')
        ? pointerLongitude
        : this.dragState.displayLongitudes.east;
      Object.assign(bounds, this.normalizeLongitudeBounds(Math.min(west, east), Math.max(west, east)));
      this.bounds = bounds;
      this.updateSelection();
      return;
    }

    const delta = {
      x: point.x - this.dragState.start.x,
      y: point.y - this.dragState.start.y,
    };
    this.setFromPoints(
      { x: this.dragState.northWest.x + delta.x, y: this.dragState.northWest.y + delta.y },
      { x: this.dragState.southEast.x + delta.x, y: this.dragState.southEast.y + delta.y },
    );
  }

  handlePointerUp(event) {
    if (!this.dragState) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragState = null;
  }

  toContainerPoint(event) {
    const rect = this.container.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  setFromPoints(first, second) {
    const northWest = this.map.containerPointToLatLng({
      x: Math.min(first.x, second.x),
      y: Math.min(first.y, second.y),
    });
    const southEast = this.map.containerPointToLatLng({
      x: Math.max(first.x, second.x),
      y: Math.max(first.y, second.y),
    });

    const longitudeBounds = this.normalizeLongitudeBounds(northWest.lng, southEast.lng);
    this.bounds = {
      north: this.clamp(northWest.lat, -90, 90),
      south: this.clamp(southEast.lat, -90, 90),
      ...longitudeBounds,
    };
    this.updateSelection();
  }

  normalizeLongitudeBounds(west, east) {
    if (east - west >= 360) return { west: -180, east: 180 };

    const wrap = (longitude) => ((longitude + 180) % 360 + 360) % 360 - 180;
    return {
      west: wrap(west),
      east: wrap(east),
    };
  }

  getDisplayLongitudes() {
    let west = this.bounds.west;
    let east = this.bounds.east;
    if (east < west) east += 360;

    const center = this.map.getCenter().lng;
    const offset = 360 * Math.round((center - (west + east) / 2) / 360);
    return { west: west + offset, east: east + offset };
  }

  unwrapLongitudeNear(longitude, reference) {
    return longitude + 360 * Math.round((reference - longitude) / 360);
  }

  clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  updateSelection() {
    this.selection.hidden = false;
    this.render();
    this.onChange(this.getBounds());
  }

  render() {
    if (!this.bounds) return;
    const crossing = this.bounds.west > this.bounds.east;
    if (crossing) {
      this.positionSelection(this.selection, { west: this.bounds.west, east: 180 });
      this.positionSelection(this.selectionCopy, {
        west: -180,
        east: this.bounds.east,
      });
      this.selectionCopy.hidden = false;
      for (const direction of ['e', 'ne', 'se']) {
        this.selectionCopy.append(this.handles.get(direction));
      }
    } else {
      this.positionSelection(this.selection, this.getDisplayLongitudes());
      this.selectionCopy.hidden = true;
      for (const direction of ['e', 'ne', 'se']) {
        this.selection.append(this.handles.get(direction));
      }
    }
  }

  positionSelection(element, longitudes) {
    const northWest = this.map.latLngToContainerPoint([this.bounds.north, longitudes.west]);
    const southEast = this.map.latLngToContainerPoint([this.bounds.south, longitudes.east]);
    element.style.left = `${northWest.x}px`;
    element.style.top = `${northWest.y}px`;
    element.style.width = `${Math.max(0, southEast.x - northWest.x)}px`;
    element.style.height = `${Math.max(0, southEast.y - northWest.y)}px`;
  }
}