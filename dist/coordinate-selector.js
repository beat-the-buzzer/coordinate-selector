class h {
  constructor(t, e = {}) {
    var n;
    if (!t || typeof t.containerPointToLatLng != "function")
      throw new TypeError("CoordinateSelector 需要有效的 Leaflet 地图实例。");
    this.map = t, this.onChange = e.onChange ?? (() => {
    }), this.drawModifier = e.drawModifier ?? null, this.bounds = null, this.enabled = !1, this.dragState = null, this.originalMapDragging = ((n = t.dragging) == null ? void 0 : n.enabled()) ?? !1, this.layer = document.createElement("div"), this.layer.className = "coordinate-selector-layer", this.selection = document.createElement("div"), this.selection.className = "coordinate-selector-selection", this.selection.style.setProperty("--cs-selection-color", e.color ?? "#e6523b"), this.selection.hidden = !0, this.handles = /* @__PURE__ */ new Map();
    for (const i of ["n", "ne", "e", "se", "s", "sw", "w", "nw"]) {
      const s = document.createElement("div");
      s.className = "coordinate-selector-handle", s.dataset.csHandle = i, s.setAttribute("aria-hidden", "true"), this.handles.set(i, s), this.selection.append(s);
    }
    this.layer.append(this.selection), this.layer.classList.toggle("has-draw-modifier", !!this.drawModifier), t.getContainer().append(this.layer), this.handlePointerDown = this.handlePointerDown.bind(this), this.handlePointerMove = this.handlePointerMove.bind(this), this.handlePointerUp = this.handlePointerUp.bind(this), this.render = this.render.bind(this), this.container = t.getContainer(), this.container.addEventListener("pointerdown", this.handlePointerDown), this.container.addEventListener("pointermove", this.handlePointerMove), this.container.addEventListener("pointerup", this.handlePointerUp), this.container.addEventListener("pointercancel", this.handlePointerUp), t.on("move zoom", this.render), this.setEnabled(e.enabled ?? !0);
  }
  getBounds() {
    return this.bounds ? { ...this.bounds } : null;
  }
  setBounds(t) {
    if (!t || ["north", "south", "east", "west"].some((n) => !Number.isFinite(t[n])))
      throw new TypeError("请提供有效的北纬、南纬、东经和西经数值。");
    if (t.north < -90 || t.north > 90 || t.south < -90 || t.south > 90 || t.east < -180 || t.east > 180 || t.west < -180 || t.west > 180)
      throw new RangeError("纬度范围须为 -90 至 90，经度范围须为 -180 至 180。");
    if (t.north < t.south || t.east < t.west)
      throw new RangeError("北纬不能小于南纬，东经不能小于西经。");
    return this.bounds = {
      north: t.north,
      south: t.south,
      east: t.east,
      west: t.west
    }, this.selection.hidden = !1, this.render(), this.onChange(this.getBounds()), this;
  }
  clear() {
    this.bounds = null, this.selection.hidden = !0, this.onChange(null);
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
    const e = t.target.closest("[data-cs-handle]"), n = this.bounds && this.selection.contains(t.target), i = !this.drawModifier || t[`${this.drawModifier}Key`];
    if (!n && !i) return;
    t.preventDefault(), t.stopPropagation(), this.container.setPointerCapture(t.pointerId);
    const s = this.toContainerPoint(t);
    if (e && this.selection.contains(e) && this.bounds) {
      this.dragState = {
        type: "resize",
        direction: e.dataset.csHandle,
        bounds: this.getBounds()
      };
      return;
    }
    if (this.selection.contains(t.target) && this.bounds) {
      const o = this.map.latLngToContainerPoint([this.bounds.north, this.bounds.west]), a = this.map.latLngToContainerPoint([this.bounds.south, this.bounds.east]);
      this.dragState = {
        type: "move",
        start: s,
        northWest: o,
        southEast: a
      };
      return;
    }
    this.clear(), this.dragState = { type: "draw", start: s };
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
      const i = { ...this.dragState.bounds }, s = this.map.containerPointToLatLng(e);
      this.dragState.direction.includes("n") && (i.north = s.lat), this.dragState.direction.includes("s") && (i.south = s.lat), this.dragState.direction.includes("w") && (i.west = s.lng), this.dragState.direction.includes("e") && (i.east = s.lng), i.north < i.south && ([i.north, i.south] = [i.south, i.north]), i.east < i.west && ([i.east, i.west] = [i.west, i.east]), this.bounds = i, this.updateSelection();
      return;
    }
    const n = {
      x: e.x - this.dragState.start.x,
      y: e.y - this.dragState.start.y
    };
    this.setFromPoints(
      { x: this.dragState.northWest.x + n.x, y: this.dragState.northWest.y + n.y },
      { x: this.dragState.southEast.x + n.x, y: this.dragState.southEast.y + n.y }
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
    const n = this.map.containerPointToLatLng({
      x: Math.min(t.x, e.x),
      y: Math.min(t.y, e.y)
    }), i = this.map.containerPointToLatLng({
      x: Math.max(t.x, e.x),
      y: Math.max(t.y, e.y)
    });
    this.bounds = {
      north: n.lat,
      south: i.lat,
      east: i.lng,
      west: n.lng
    }, this.updateSelection();
  }
  updateSelection() {
    this.selection.hidden = !1, this.render(), this.onChange(this.getBounds());
  }
  render() {
    if (!this.bounds) return;
    const t = this.map.latLngToContainerPoint([this.bounds.north, this.bounds.west]), e = this.map.latLngToContainerPoint([this.bounds.south, this.bounds.east]);
    this.selection.style.left = `${t.x}px`, this.selection.style.top = `${t.y}px`, this.selection.style.width = `${Math.max(0, e.x - t.x)}px`, this.selection.style.height = `${Math.max(0, e.y - t.y)}px`;
  }
}
export {
  h as CoordinateSelector
};
