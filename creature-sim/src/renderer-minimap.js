import { habitatLayoutKey, paintHabitatRaster } from './habitat-terrain.js';

export function applyMinimapMethods(Renderer) {
  const numericDiet = value => {
    if (value && typeof value === 'object') {
      const expressed = Number(value.expressed ?? value.value ?? value.mean);
      return Number.isFinite(expressed) ? expressed : 0;
    }
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
    return value ? 1 : 0;
  };

  const createLayerCanvas = (width, height) => {
    const safeWidth = Math.max(1, Math.ceil(width));
    const safeHeight = Math.max(1, Math.ceil(height));
    const canvas = document.createElement('canvas');
    canvas.width = safeWidth;
    canvas.height = safeHeight;
    return canvas;
  };

  Renderer.prototype._miniMapDisplayLayout = function (world, opts = {}) {
    // The adaptive backing store may differ from the device's DPR.
    const layoutWidth = Number(opts.viewportWidth || this._viewportWidth || 0);
    const dpr = layoutWidth > 0 ? this.ctx.canvas.width / layoutWidth : window.devicePixelRatio || 1;
    return this._getMiniMapLayout(world, opts, dpr);
  };

  Renderer.prototype.drawMiniMap = function (world, opts = {}, layout = this._miniMapDisplayLayout(world, opts)) {
    const ctx = this.ctx;
    const camera = this.camera;

    // Auto-hide when camera is moving
    if (this.miniMapAutoHide && opts.cameraMoving) {
      this.miniMapTargetOpacity = 0.0;
    } else {
      this.miniMapTargetOpacity = 1.0;
    }

    // Smooth fade
    this.miniMapOpacity += (this.miniMapTargetOpacity - this.miniMapOpacity) * 0.15;

    // The canvas no longer shows a map, so these pixels belong to the field.
    if (this.miniMapOpacity < 0.01) {
      this.lastMiniMap = null;
      return;
    }

    // Reset transform for overlay
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = this.miniMapOpacity;

    const { mapXCss, mapYCss, mapX, mapY, mapW, mapH, mapWCanvas, mapHCanvas, scaleX, scaleY, aspectRatio, dpr } =
      layout;
    // Store CSS coordinates for click handler
    this.lastMiniMap = {
      x: mapXCss,
      y: mapYCss,
      width: mapW,
      height: mapH,
      scaleX,
      scaleY,
      worldWidth: world.width,
      worldHeight: world.height
    };

    // Opaque underlay only while the baked map is warming.
    ctx.fillStyle = '#233b30';
    ctx.fillRect(mapX, mapY, mapWCanvas, mapHCanvas);

    const activeDisaster =
      this.miniMapSettings.disaster && typeof world.getActiveDisaster === 'function' ? world.getActiveDisaster() : null;

    // Draw cached static biome layer. Biomes do not change during normal play,
    // so avoid resampling 1000+ cells every frame.
    const biomeLayer = this._getMiniMapBiomeLayer(world, layout);
    ctx.globalAlpha = this.miniMapOpacity;
    if (biomeLayer) {
      ctx.drawImage(biomeLayer, mapX, mapY, mapWCanvas, mapHCanvas);
    }
    // Disaster tint goes over the terrain (it used to sit underneath it).
    if (activeDisaster) {
      const tint = this._getDisasterTint(activeDisaster.type);
      if (tint) {
        ctx.fillStyle = tint;
        ctx.fillRect(mapX, mapY, mapWCanvas, mapHCanvas);
      }
    }

    if (this.miniMapSettings.heatmap) {
      // OPTIMIZED: Draw creature population as HEAT MAP with caching
      const heatmapSize = 100;
      const heatmapW = Math.floor(heatmapSize * aspectRatio);
      const heatmapH = heatmapSize;
      const heatmapCanvasW = Math.max(1, Math.ceil(mapWCanvas));
      const heatmapCanvasH = Math.max(1, Math.ceil(mapHCanvas));

      // Check if we need to update the heatmap cache
      const cache = this._heatmapCache;
      this.performance.frameCount = (this.performance.frameCount || 0) + 1;
      const shouldUpdate =
        !cache.data ||
        cache.width !== heatmapW ||
        cache.height !== heatmapH ||
        cache.canvasWidth !== heatmapCanvasW ||
        cache.canvasHeight !== heatmapCanvasH ||
        this.performance.frameCount - cache.lastUpdate >= cache.updateInterval;

      if (shouldUpdate) {
        // Reuse or create heatmap array
        if (!cache.data || cache.data.length !== heatmapW * heatmapH) {
          cache.data = new Uint8Array(heatmapW * heatmapH);
        } else {
          cache.data.fill(0);
        }
        cache.width = heatmapW;
        cache.height = heatmapH;
        cache.canvasWidth = heatmapCanvasW;
        cache.canvasHeight = heatmapCanvasH;
        cache.lastUpdate = this.performance.frameCount;

        // Populate heatmap
        for (const c of world.creatures) {
          const hx = Math.floor((c.x / world.width) * heatmapW);
          const hy = Math.floor((c.y / world.height) * heatmapH);
          if (hx >= 0 && hx < heatmapW && hy >= 0 && hy < heatmapH) {
            const index = hy * heatmapW + hx;
            cache.data[index] = Math.min(cache.data[index] + 1, 255);
          }
        }

        if (!cache.canvas || cache.canvas.width !== heatmapCanvasW || cache.canvas.height !== heatmapCanvasH) {
          cache.canvas = createLayerCanvas(heatmapCanvasW, heatmapCanvasH);
        }
        const heatmapCtx = cache.canvas.getContext('2d');
        if (heatmapCtx) {
          heatmapCtx.clearRect(0, 0, heatmapCanvasW, heatmapCanvasH);
          const heatmap = cache.data;
          const cellW = (heatmapCanvasW / heatmapW) * 1.5;
          const cellH = (heatmapCanvasH / heatmapH) * 1.5;
          for (let hy = 0; hy < heatmapH; hy++) {
            for (let hx = 0; hx < heatmapW; hx++) {
              const count = heatmap[hy * heatmapW + hx];
              if (count > 0) {
                const intensity = Math.min(count / 3, 1);
                heatmapCtx.fillStyle = `rgba(123, 183, 255, ${intensity * 0.5})`;
                heatmapCtx.fillRect((hx / heatmapW) * heatmapCanvasW, (hy / heatmapH) * heatmapCanvasH, cellW, cellH);
              }
            }
          }
        }
      }

      if (cache.canvas) {
        ctx.drawImage(cache.canvas, mapX, mapY, mapWCanvas, mapHCanvas);
      }
    }

    // Batch the same faction dots into three paths instead of filling and
    // stroking each individual icon. Exact selected/pinned markers remain.
    ctx.save();
    const radius = Math.max(1.5, 1.6 * dpr),
      groups = [[], [], []];
    const creatures = Array.isArray(world.creatures) ? world.creatures : [];
    const step = creatures.length > 150 ? 2 : 1;
    for (let i = 0; i < creatures.length; i += step) {
      const c = creatures[i];
      if (!c || c.alive === false || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
      const diet = numericDiet(c.genes?.diet),
        group = c.genes?.predator || diet > 0.7 ? 2 : diet > 0.3 ? 1 : 0;
      groups[group].push(c);
    }
    const colours = ['#d5ed94', '#f5ca72', '#f29a80'];
    for (let i = 0; i < groups.length; i++) {
      const items = groups[i];
      if (!items.length) continue;
      ctx.fillStyle = colours[i];
      ctx.strokeStyle = '#294437';
      ctx.lineWidth = Math.max(0.7, dpr * 0.6);
      ctx.beginPath();
      for (const c of items) {
        const x = mapX + c.x * scaleX * dpr,
          y = mapY + c.y * scaleY * dpr;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (this.miniMapSettings.territories && world.territories && world.territories.size) {
      ctx.save();
      const scaleAvg = (scaleX + scaleY) * 0.5;
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.6)';
      ctx.lineWidth = 1.6;
      for (const territory of world.territories.values()) {
        const cx = mapX + territory.x * scaleX * dpr;
        const cy = mapY + territory.y * scaleY * dpr;
        const radius = Number.isFinite(territory.radius) ? territory.radius * scaleAvg * dpr : 0;
        if (!(radius > 0)) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (world.territoryConflicts && world.territoryConflicts.length) {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.7)';
        for (const conflict of world.territoryConflicts) {
          const cx = mapX + conflict.x * scaleX * dpr;
          const cy = mapY + conflict.y * scaleY * dpr;
          ctx.beginPath();
          ctx.arc(cx, cy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    const sandboxProps = world.sandbox?.props;
    if (Array.isArray(sandboxProps) && sandboxProps.length > 0) {
      ctx.save();
      for (const prop of sandboxProps) {
        if (!prop) continue;
        const px = mapX + prop.x * scaleX * dpr;
        const py = mapY + prop.y * scaleY * dpr;
        ctx.fillStyle = prop.color || 'rgba(196, 181, 253, 0.9)';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.5, 1.6 * dpr), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw camera view rectangle (YOUR LOCATION)
    const viewW = opts.viewportWidth / camera.zoom;
    const viewH = opts.viewportHeight / camera.zoom;
    const viewX = camera.x - viewW / 2;
    const viewY = camera.y - viewH / 2;

    ctx.strokeStyle = 'rgba(247, 238, 192, 0.92)';
    ctx.lineWidth = 2;
    // Clamp to the panel: zoomed out past the whole world, the viewport is
    // wider than the map itself and the raw rect sprayed a giant outline
    // across the playfield.
    const vrx = mapX + viewX * scaleX * dpr;
    const vry = mapY + viewY * scaleY * dpr;
    const vrw = viewW * scaleX * dpr;
    const vrh = viewH * scaleY * dpr;
    const vcx = Math.max(vrx, mapX);
    const vcy = Math.max(vry, mapY);
    const vcw = Math.min(vrx + vrw, mapX + mapWCanvas) - vcx;
    const vch = Math.min(vry + vrh, mapY + mapHCanvas) - vcy;
    if (vcw > 0 && vch > 0) {
      ctx.strokeRect(vcx, vcy, vcw, vch);
    }

    const drawCreatureMarker = (id, fillStyle, strokeStyle, icon = null) => {
      if (!id) return;
      const creature = typeof world.getAnyCreatureById === 'function' ? world.getAnyCreatureById(id) : null;
      if (!creature) return;
      const mx = mapX + creature.x * scaleX * dpr;
      const my = mapY + creature.y * scaleY * dpr;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = fillStyle;
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (icon) {
        ctx.fillStyle = strokeStyle;
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, 0, 0);
      }
      ctx.restore();
    };

    drawCreatureMarker(opts.selectedId, 'rgba(250, 204, 21, 0.9)', 'rgba(251, 191, 36, 1)', '●');
    if (opts.pinnedId && opts.pinnedId !== opts.selectedId) {
      drawCreatureMarker(opts.pinnedId, 'rgba(167, 139, 250, 0.9)', 'rgba(129, 140, 248, 1)', '★');
    }
    if (activeDisaster && this.miniMapSettings.disaster) {
      const label = `${activeDisaster.name} · ${Math.ceil(activeDisaster.timeRemaining ?? 0)}s`;
      ctx.save();
      ctx.font = `bold ${10 * dpr}px sans-serif`;
      ctx.textBaseline = 'middle';
      const labelWidth = ctx.measureText(label).width + 12 * dpr;
      const iceAge = activeDisaster.type === 'iceAge';
      ctx.fillStyle = iceAge ? 'rgba(12, 22, 36, 0.85)' : 'rgba(20, 12, 12, 0.78)';
      ctx.strokeStyle = iceAge ? 'rgba(170, 215, 255, 0.85)' : 'rgba(248, 113, 113, 0.7)';
      // Bottom-left, clear of the biome labels drawn along the top edge.
      const badgeY = mapY + mapHCanvas - 24 * dpr;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(mapX + 6 * dpr, badgeY, labelWidth, 18 * dpr, 5 * dpr);
      } else {
        ctx.rect(mapX + 6 * dpr, badgeY, labelWidth, 18 * dpr);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = iceAge ? 'rgba(230, 244, 255, 0.95)' : 'rgba(255, 226, 226, 0.95)';
      ctx.fillText(label, mapX + 12 * dpr, badgeY + 9 * dpr);
      ctx.restore();
    }

    // Compass marker (world north is up).
    ctx.save();
    ctx.fillStyle = 'rgba(216, 225, 239, 0.85)';
    ctx.font = `bold ${9 * dpr}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('N', mapX + mapWCanvas - 6 * dpr, mapY + 12 * dpr);
    ctx.strokeStyle = 'rgba(216, 225, 239, 0.6)';
    ctx.lineWidth = Math.max(1, dpr);
    ctx.beginPath();
    ctx.moveTo(mapX + mapWCanvas - 10 * dpr, mapY + 16 * dpr);
    ctx.lineTo(mapX + mapWCanvas - 10 * dpr, mapY + 22 * dpr);
    ctx.stroke();
    ctx.restore();

    // A brass-green field instrument frame, not a neon HUD rectangle.
    ctx.strokeStyle = 'rgba(207,217,177,.95)';
    ctx.lineWidth = 1.6 * dpr;
    ctx.strokeRect(mapX - dpr, mapY - dpr, mapWCanvas + 2 * dpr, mapHCanvas + 2 * dpr);

    // Label
    ctx.fillStyle = 'rgba(216, 225, 239, 0.8)';
    ctx.font = `bold ${10 * dpr}px sans-serif`;
    ctx.fillText(this.isMobile ? 'MAP · TAP TO TRAVEL' : 'HABITAT MAP', mapX + 4 * dpr, mapY - 6 * dpr);

    ctx.restore();
  };

  Renderer.prototype._getMiniMapLayout = function (world, opts = {}, dpr = 1) {
    const canvas = this.ctx.canvas;
    const cssWidth = Math.max(
      1,
      Number(this.camera?.viewportWidth) ||
        Number(opts.viewportCssWidth) ||
        Number(canvas.clientWidth) ||
        Number(opts.viewportWidth) / Math.max(1, dpr) ||
        1
    );
    const cssHeight = Math.max(
      1,
      Number(this.camera?.viewportHeight) ||
        Number(opts.viewportCssHeight) ||
        Number(canvas.clientHeight) ||
        Number(opts.viewportHeight) / Math.max(1, dpr) ||
        1
    );
    const key = [
      Math.round(cssWidth * 10),
      Math.round(cssHeight * 10),
      Math.round(dpr * 100),
      Math.round(world.width),
      Math.round(world.height),
      Math.round(Number(opts.hudBottomHeight) || 0)
    ].join('|');
    const cache = this._miniMapLayoutCache || (this._miniMapLayoutCache = { key: null, layout: null });
    if (cache.key === key && cache.layout) return cache.layout;

    // FULLY FIXED: Show complete world with perfect aspect ratio
    // Narrow screens got the same 220px map, a quarter of a phone's field.
    const narrow = cssWidth < 600;
    const maxMapWidth = narrow ? 132 : this.isMobile ? 166 : 220;
    const maxMapHeight = narrow ? 100 : this.isMobile ? 118 : 160;
    const aspectRatio = world.width / world.height; // 4000/2800 = 1.43

    // Calculate map size maintaining world aspect ratio
    let mapW, mapH;
    if (world.width / maxMapWidth > world.height / maxMapHeight) {
      // Width-constrained
      mapW = maxMapWidth;
      mapH = maxMapWidth / aspectRatio;
    } else {
      // Height-constrained
      mapH = maxMapHeight;
      mapW = maxMapHeight * aspectRatio;
    }

    // Calculate CSS pixel positions (for click handler)
    const cssMarginX = Math.max(16, Math.round(cssWidth * 0.015));
    const cssMarginY = Math.max(16, Math.round(cssHeight * 0.015)) + Math.max(0, Number(opts.hudBottomHeight) || 0);
    const mapXCss = cssWidth - mapW - cssMarginX;
    const mapYCss = cssHeight - mapH - cssMarginY;

    const layout = {
      mapXCss,
      mapYCss,
      mapX: mapXCss * dpr,
      mapY: mapYCss * dpr,
      mapW,
      mapH,
      mapWCanvas: mapW * dpr,
      mapHCanvas: mapH * dpr,
      scaleX: mapW / world.width,
      scaleY: mapH / world.height,
      aspectRatio,
      dpr
    };
    cache.key = key;
    cache.layout = layout;
    return layout;
  };

  Renderer.prototype._getMiniMapBiomeLayer = function (world, layout) {
    const canvasWidth = Math.max(1, Math.ceil(layout.mapWCanvas));
    const canvasHeight = Math.max(1, Math.ceil(layout.mapHCanvas));
    const key = [habitatLayoutKey(world), canvasWidth, canvasHeight].join('|');
    const cache = this._miniMapBiomeCache || (this._miniMapBiomeCache = { key: null, canvas: null, pendingKey: null });
    if (cache.key === key && cache.canvas) return cache.canvas;
    if (cache.pendingKey === key) return null;
    cache.pendingKey = key;
    const build = () => {
      if (cache.pendingKey !== key) return;
      cache.pendingKey = null;
      const layer = createLayerCanvas(canvasWidth, canvasHeight),
        layerCtx = layer.getContext('2d');
      if (!layerCtx) return;
      paintHabitatRaster(layerCtx, world, canvasWidth, canvasHeight, { map: true });
      // Fine grid and labels are static terrain annotation, not per-frame work.
      layerCtx.strokeStyle = 'rgba(242,237,187,.13)';
      layerCtx.lineWidth = Math.max(0.7, layout.dpr * 0.6);
      layerCtx.beginPath();
      for (let x = 1000; x < world.width; x += 1000) {
        const px = (x / world.width) * canvasWidth;
        layerCtx.moveTo(px, 0);
        layerCtx.lineTo(px, canvasHeight);
      }
      for (let y = 1000; y < world.height; y += 1000) {
        const py = (y / world.height) * canvasHeight;
        layerCtx.moveTo(0, py);
        layerCtx.lineTo(canvasWidth, py);
      }
      layerCtx.stroke();
      this._drawBiomeLabels(
        world,
        0,
        0,
        canvasWidth / world.width / layout.dpr,
        canvasHeight / world.height / layout.dpr,
        layout.dpr,
        layerCtx
      );
      cache.key = key;
      cache.canvas = layer;
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(build, { timeout: 1500 });
    } else {
      setTimeout(build, 80);
    }
    return null;
  };

  // NEW: Draw biome labels on mini-map
  Renderer.prototype._drawBiomeLabels = function (world, mapX, mapY, scaleX, scaleY, dpr = 1, targetCtx = this.ctx) {
    const ctx = targetCtx;
    const scaleXPx = scaleX * dpr;
    const scaleYPx = scaleY * dpr;

    // Sample biomes at key locations
    const samplePoints = [
      { x: world.width * 0.15, y: world.height * 0.15 },
      { x: world.width * 0.85, y: world.height * 0.15 },
      { x: world.width * 0.5, y: world.height * 0.5 },
      { x: world.width * 0.15, y: world.height * 0.85 },
      { x: world.width * 0.85, y: world.height * 0.85 }
    ];

    const drawnBiomes = new Set();

    for (const point of samplePoints) {
      const biome = world.getBiomeAt(point.x, point.y);
      // STABILITY: Guard against undefined biome or type
      const biomeType = biome?.type;
      if (!biome || !biomeType || drawnBiomes.has(biomeType)) continue;

      drawnBiomes.add(biomeType);

      const mx = mapX + point.x * scaleXPx;
      const my = mapY + point.y * scaleYPx;

      ctx.save();
      ctx.font = `bold ${8 * dpr}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.lineWidth = 2 * dpr;

      // biomeType already defined above with guard
      const label = (biomeType || 'unknown').charAt(0).toUpperCase() + (biomeType || 'unknown').slice(1);
      ctx.strokeText(label, mx, my);
      ctx.fillText(label, mx, my);
      ctx.restore();
    }
  };

  Renderer.prototype._getDisasterTint = function (type) {
    switch (type) {
      case 'meteorStorm':
        return 'rgba(248, 113, 113, 0.18)';
      case 'iceAge':
        return 'rgba(214, 234, 255, 0.34)';
      case 'plague':
        return 'rgba(192, 132, 252, 0.18)';
      case 'drought':
        return 'rgba(250, 204, 21, 0.16)';
      default:
        return null;
    }
  };
}
