class l {
  constructor(t, e = {}) {
    var i;
    if (!t || typeof t.containerPointToLatLng != "function")
      throw new TypeError("CoordinateSelector 需要有效的 Leaflet 地图实例。");
    this.map = t, this.onChange = e.onChange ?? (() => {
    }), this.drawModifier = e.drawModifier ?? null, this.bounds = null, this.enabled = !1, this.dragState = null, this.originalMapDragging = ((i = t.dragging) == null ? void 0 : i.enabled()) ?? !1, this.layer = document.createElement("div"), this.layer.className = "coordinate-selector-layer", this.selection = document.createElement("div"), this.selection.className = "coordinate-selector-selection", this.selection.style.setProperty("--cs-selection-color", e.color ?? "#e6523b"), this.selection.hidden = !0, this.selectionCopy = document.createElement("div"), this.selectionCopy.className = "coordinate-selector-selection coordinate-selector-copy", this.selectionCopy.style.setProperty("--cs-selection-color", e.color ?? "#e6523b"), this.selectionCopy.hidden = !0, this.handles = /* @__PURE__ */ new Map();
    for (const s of ["n", "ne", "e", "se", "s", "sw", "w", "nw"]) {
      const n = document.createElement("div");
      n.className = "coordinate-selector-handle", n.dataset.csHandle = s, n.setAttribute("aria-hidden", "true"), this.handles.set(s, n), this.selection.append(n);
    }
    this.layer.append(this.selection), this.layer.append(this.selectionCopy), this.layer.classList.toggle("has-draw-modifier", !!this.drawModifier), t.getContainer().append(this.layer), this.handlePointerDown = this.handlePointerDown.bind(this), this.handlePointerMove = this.handlePointerMove.bind(this), this.handlePointerUp = this.handlePointerUp.bind(this), this.render = this.render.bind(this), this.container = t.getContainer(), this.container.addEventListener("pointerdown", this.handlePointerDown), this.container.addEventListener("pointermove", this.handlePointerMove), this.container.addEventListener("pointerup", this.handlePointerUp), this.container.addEventListener("pointercancel", this.handlePointerUp), t.on("move zoom", this.render), this.setEnabled(e.enabled ?? !0);
  }
  getBounds() {
    return this.bounds ? { ...this.bounds } : null;
  }
  setBounds(t) {
    if (!t || ["north", "south", "east", "west"].some((i) => !Number.isFinite(t[i])))
      throw new TypeError("请提供有效的北纬、南纬、东经和西经数值。");
    if (t.north < -90 || t.north > 90 || t.south < -90 || t.south > 90 || t.east < -180 || t.east > 180 || t.west < -180 || t.west > 180)
      throw new RangeError("纬度范围须为 -90 至 90，经度范围须为 -180 至 180。");
    if (t.north < t.south)
      throw new RangeError("北纬不能小于南纬。");
    return this.bounds = {
      north: t.north,
      south: t.south,
      east: t.east,
      west: t.west
    }, this.selection.hidden = !1, this.render(), this.onChange(this.getBounds()), this;
  }
  clear() {
    this.bounds = null, this.selection.hidden = !0, this.selectionCopy.hidden = !0, this.onChange(null);
  }
  setEnabled(t) {
    const e = !!t;
    this.enabled !== e && (this.enabled = e, this.map.dragging && (e && !this.drawModifier ? this.map.dragging.disable() : this.originalMapDragging && this.map.dragging.enable()), this.layer.classList.toggle("is-enabled", e));
  }
  destroy() {
    this.setEnabled(!1), this.container.removeEventListener("pointerdown", this.handlePointerDown), this.container.removeEventListener("pointermove", this.handlePointerMove), this.container.removeEventListener("pointerup", this.handlePointerUp), this.container.removeEventListener("pointercancel", this.handlePointerUp), this.map.off("move zoom", this.render), this.layer.remove();
  }
  handlePointerDown(t) {
    if (!this.enabled || t.button !== 0 || !this.container.contains(t.target) || t.target.closest(".leaflet-control")) return;
    const e = t.target.closest("[data-cs-handle]"), i = this.bounds && (this.selection.contains(t.target) || this.selectionCopy.contains(t.target)), s = !this.drawModifier || t[`${this.drawModifier}Key`];
    if (!i && !s) return;
    t.preventDefault(), t.stopPropagation(), this.container.setPointerCapture(t.pointerId);
    const n = this.toContainerPoint(t);
    if (e && this.bounds && (this.selection.contains(e) || this.selectionCopy.contains(e))) {
      this.dragState = {
        type: "resize",
        direction: e.dataset.csHandle,
        bounds: this.getBounds(),
        displayLongitudes: this.getDisplayLongitudes()
      };
      return;
    }
    if (i && this.bounds) {
      const o = this.getDisplayLongitudes(), a = this.map.latLngToContainerPoint([this.bounds.north, o.west]), r = this.map.latLngToContainerPoint([this.bounds.south, o.east]);
      this.dragState = {
        type: "move",
        start: n,
        northWest: a,
        southEast: r
      };
      return;
    }
    this.clear(), this.dragState = { type: "draw", start: n };
  }
  handlePointerMove(t) {
    if (!this.dragState) return;
    t.preventDefault(), t.stopPropagation();
    const e = this.toContainerPoint(t);
    if (this.dragState.type === "draw") {
      this.setFromPoints(this.dragState.start, e);
      return;
    }
    if (this.dragState.type === "resize") {
      const s = { ...this.dragState.bounds }, n = this.map.containerPointToLatLng(e);
      this.dragState.direction.includes("n") && (s.north = n.lat), this.dragState.direction.includes("s") && (s.south = n.lat), s.north < s.south && ([s.north, s.south] = [s.south, s.north]);
      const o = (this.dragState.displayLongitudes.west + this.dragState.displayLongitudes.east) / 2, a = this.unwrapLongitudeNear(n.lng, o), r = this.dragState.direction.includes("w") ? a : this.dragState.displayLongitudes.west, h = this.dragState.direction.includes("e") ? a : this.dragState.displayLongitudes.east;
      Object.assign(s, this.normalizeLongitudeBounds(Math.min(r, h), Math.max(r, h))), this.bounds = s, this.updateSelection();
      return;
    }
    const i = {
      x: e.x - this.dragState.start.x,
      y: e.y - this.dragState.start.y
    };
    this.setFromPoints(
      { x: this.dragState.northWest.x + i.x, y: this.dragState.northWest.y + i.y },
      { x: this.dragState.southEast.x + i.x, y: this.dragState.southEast.y + i.y }
    );
  }
  handlePointerUp(t) {
    this.dragState && (t.preventDefault(), t.stopPropagation(), this.dragState = null);
  }
  toContainerPoint(t) {
    const e = this.container.getBoundingClientRect();
    return { x: t.clientX - e.left, y: t.clientY - e.top };
  }
  setFromPoints(t, e) {
    const i = this.map.containerPointToLatLng({
      x: Math.min(t.x, e.x),
      y: Math.min(t.y, e.y)
    }), s = this.map.containerPointToLatLng({
      x: Math.max(t.x, e.x),
      y: Math.max(t.y, e.y)
    }), n = this.normalizeLongitudeBounds(i.lng, s.lng);
    this.bounds = {
      north: this.clamp(i.lat, -90, 90),
      south: this.clamp(s.lat, -90, 90),
      ...n
    }, this.updateSelection();
  }
  normalizeLongitudeBounds(t, e) {
    if (e - t >= 360) return { west: -180, east: 180 };
    const i = (s) => ((s + 180) % 360 + 360) % 360 - 180;
    return {
      west: i(t),
      east: i(e)
    };
  }
  getDisplayLongitudes() {
    let t = this.bounds.west, e = this.bounds.east;
    e < t && (e += 360);
    const i = this.map.getCenter().lng, s = 360 * Math.round((i - (t + e) / 2) / 360);
    return { west: t + s, east: e + s };
  }
  unwrapLongitudeNear(t, e) {
    return t + 360 * Math.round((e - t) / 360);
  }
  clamp(t, e, i) {
    return Math.max(e, Math.min(i, t));
  }
  updateSelection() {
    this.selection.hidden = !1, this.render(), this.onChange(this.getBounds());
  }
  render() {
    if (!this.bounds) return;
    if (this.bounds.west > this.bounds.east) {
      this.positionSelection(this.selection, { west: this.bounds.west, east: 180 }), this.positionSelection(this.selectionCopy, {
        west: -180,
        east: this.bounds.east
      }), this.selectionCopy.hidden = !1;
      for (const e of ["e", "ne", "se"])
        this.selectionCopy.append(this.handles.get(e));
    } else {
      this.positionSelection(this.selection, this.getDisplayLongitudes()), this.selectionCopy.hidden = !0;
      for (const e of ["e", "ne", "se"])
        this.selection.append(this.handles.get(e));
    }
  }
  positionSelection(t, e) {
    const i = this.map.latLngToContainerPoint([this.bounds.north, e.west]), s = this.map.latLngToContainerPoint([this.bounds.south, e.east]);
    t.style.left = `${i.x}px`, t.style.top = `${i.y}px`, t.style.width = `${Math.max(0, s.x - i.x)}px`, t.style.height = `${Math.max(0, s.y - i.y)}px`;
  }
}
export {
  l as CoordinateSelector
};
