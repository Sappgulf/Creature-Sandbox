/**
 * Input Pointer - Pointer event handling and creature dragging
 */
import { gameState } from './game-state.js';
import { domCache } from './dom-cache.js';
import { eventSystem, GameEvents } from './event-system.js';
import { clamp } from './utils.js';
import { getDebugFlags } from './debug-flags.js';

export function applyInputPointerMethods(InputManager) {
  /**
   * Handle pointer down events
   */
  InputManager.prototype.onPointerDown = function (e) {
    // A second finger must cancel ownership even when the native touchstart
    // has already marked this as a pinch (Safari and Chromium order differently).
    const touch = e.pointerType === 'touch';
    if (touch && e.isPrimary === false) {
      // A second finger supersedes a pending tap or brush; drop an
      // existing grab gently, never fling it because a pinch began.
      this.onPointerCancel({ pointerId: this._activePointerId ?? this._minimapPointerId });
      gameState.pinchActive = true;
      return;
    }
    if (gameState.pinchActive) return;
    // Only one pointer may drive tools/drags at a time; additional fingers are
    // reserved for pinch/pan.
    if (this._activePointerId != null && e.pointerId !== this._activePointerId) return;

    const rect = this.canvas.getBoundingClientRect();
    const canvasX = e.clientX - rect.left;
    const canvasY = e.clientY - rect.top;
    const sx = canvasX - rect.width / 2;
    const sy = canvasY - rect.height / 2;
    const worldPos = this.camera.screenToWorld(sx, sy);

    if (this.handleMiniMapClick(canvasX, canvasY, e, !touch)) {
      // Remember which pointer was consumed so pointerup does not also run the
      // inspect focusOn and drag the camera back off the travel target.
      this._minimapPointerId = e.pointerId;
      if (touch) {
        this.canvas.setPointerCapture(e.pointerId);
        this._touchStart = { x: e.clientX, y: e.clientY, moved: false };
      }
      return;
    }

    this.canvas.setPointerCapture(e.pointerId);
    if (gameState.lastPointer) {
      gameState.lastPointer.x = e.clientX;
      gameState.lastPointer.y = e.clientY;
    } else {
      gameState.lastPointer = { x: e.clientX, y: e.clientY };
    }
    if (gameState.lastPointerWorld) {
      gameState.lastPointerWorld.x = worldPos.x;
      gameState.lastPointerWorld.y = worldPos.y;
    } else {
      gameState.lastPointerWorld = { x: worldPos.x, y: worldPos.y };
    }
    if (this.world) {
      if (this.world.lastPointerWorld) {
        this.world.lastPointerWorld.x = worldPos.x;
        this.world.lastPointerWorld.y = worldPos.y;
      } else {
        this.world.lastPointerWorld = { x: worldPos.x, y: worldPos.y };
      }
    }

    if (this.tools.mode !== 'inspect') {
      this._setHoveredCreature(null);
    }

    if (e.button === 1 || e.button === 2 || e.altKey || e.metaKey) {
      gameState.panning = true;
      this.noteCameraOverride();
      return;
    }

    if (e.button === 0) {
      gameState.painting = true;
      this._activePointerId = e.pointerId;

      const allowDrag = !gameState.godModeActive;
      const dragCandidate = allowDrag ? this._prepareCreatureDrag(worldPos.x, worldPos.y, e) : false;
      if (dragCandidate) {
        gameState.travelDrag = null;
        gameState.travelPreview = null;
      }

      if (this.tools.mode === 'inspect' && !e.shiftKey && !dragCandidate && !gameState.godModeActive) {
        gameState.travelDrag = {
          startX: this.camera.targetX,
          startY: this.camera.targetY,
          active: false,
          latest: null
        };
        gameState.travelPreview = null;
      } else {
        gameState.travelDrag = null;
        gameState.travelPreview = null;
      }

      if (touch) {
        // Delay a tap until release: a second finger or an OS cancellation
        // must never place an animal, erase a creature, or use a power.
        this._touchStart = {
          x: e.clientX,
          y: e.clientY,
          moved: false,
          mode: this.tools.mode,
          god: gameState.godModeActive,
          godTool: gameState.godModeTool
        };
        if (this.tools.mode === 'inspect' && !dragCandidate) this.scheduleGodHold(e);
      } else {
        this.handlePointerAction(e, false);
      }
    }
  };

  /**
   * Handle pointer move events
   */
  InputManager.prototype.onPointerMove = function (e) {
    // A pinch owns both pointers: never paint/spawn/fire a god tool while it is
    // active, and only the pointer that started an interaction may drive it.
    if (gameState.pinchActive) return;
    if (this._activePointerId != null && e.pointerId !== this._activePointerId) return;

    if (e.pointerType === 'touch') {
      const start = this._touchStart;
      if (!start) return;
      const distance = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (distance >= this.grabMoveThresholdTouch) start.moved = true;
      if (this._minimapPointerId === e.pointerId) return;
      if (this._activePointerId !== e.pointerId) return;
      const rect = this.canvas.getBoundingClientRect();
      const point = this.camera.screenToWorld(
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2
      );
      // Preserve cursor position for brush previews and simulation input.
      Object.assign(gameState.lastPointerWorld, point);
      Object.assign(this.world.lastPointerWorld, point);
      if (start.moved) {
        this._lastTouchTap = null;
        this.clearGodHold();
      }
      if (this.dragState.active || this.dragState.pending) {
        this.camera.travel = null;
        this.noteCameraOverride();
        this._updateCreatureDrag(e);
        return;
      }
      if (!start.moved || this.godHoldTriggered || !this._touchToolMatches(start)) return;
      if (start.mode === 'inspect' && !start.god) {
        // Follow the finger in Observe; do not focus on its release point.
        this.camera.travel = null;
        this.noteCameraOverride();
        this.camera.pan(gameState.lastPointer.x - e.clientX, gameState.lastPointer.y - e.clientY);
        gameState.lastPointer.x = e.clientX;
        gameState.lastPointer.y = e.clientY;
      } else {
        const paint = start.god
          ? ['food', 'calm', 'prop', 'remove'].includes(start.godTool)
          : ['food', 'prop', 'erase'].includes(start.mode);
        if (paint) {
          this.handlePointerAction(e, !start.stroke);
          start.stroke = true;
        }
      }
      return;
    }

    if (this.godHoldPointerId === e.pointerId && this.godHoldStart) {
      const dx = e.clientX - this.godHoldStart.x;
      const dy = e.clientY - this.godHoldStart.y;
      if (Math.hypot(dx, dy) > this.godHoldThreshold) {
        this.clearGodHold();
      }
    }

    if (this.dragState.active || this.dragState.pending) {
      this.noteCameraOverride();
      this._updateCreatureDrag(e);
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left - rect.width / 2;
    const sy = e.clientY - rect.top - rect.height / 2;
    const worldPos = this.camera.screenToWorld(sx, sy);

    if (gameState.lastPointerWorld) {
      gameState.lastPointerWorld.x = worldPos.x;
      gameState.lastPointerWorld.y = worldPos.y;
    } else {
      gameState.lastPointerWorld = { x: worldPos.x, y: worldPos.y };
    }
    if (this.world) {
      if (this.world.lastPointerWorld) {
        this.world.lastPointerWorld.x = worldPos.x;
        this.world.lastPointerWorld.y = worldPos.y;
      } else {
        this.world.lastPointerWorld = { x: worldPos.x, y: worldPos.y };
      }
    }

    if (gameState.panning) {
      this.noteCameraOverride();
      const dx = e.clientX - gameState.lastPointer.x;
      const dy = e.clientY - gameState.lastPointer.y;
      this.camera.pan(-dx, -dy);
      if (gameState.lastPointer) {
        gameState.lastPointer.x = e.clientX;
        gameState.lastPointer.y = e.clientY;
      } else {
        gameState.lastPointer = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (!gameState.painting) {
      this._updateHoverTarget(e);
    }

    if (!gameState.painting) return;

    this.handlePointerAction(e, true);
  };

  /**
   * Handle pointer up events
   */
  InputManager.prototype.onPointerUp = function (e) {
    if (e.pointerType === 'touch') {
      if (gameState.pinchActive || (this._activePointerId !== e.pointerId && this._minimapPointerId !== e.pointerId))
        return;
      this._finishTouch(e);
      return;
    }
    this.canvas.releasePointerCapture?.(e.pointerId);
    this.clearGodHold();
    if (this._activePointerId === e.pointerId) this._activePointerId = null;

    // Minimap tap already moved the camera; do not let the inspect path focus
    // on the raw world position under the map.
    if (this._minimapPointerId != null && this._minimapPointerId === e.pointerId) {
      this._minimapPointerId = null;
      gameState.travelDrag = null;
      gameState.travelPreview = null;
      gameState.painting = false;
      gameState.panning = false;
      return;
    }

    const wasDragging = this.dragState.active;
    if (this.dragState.active || this.dragState.pending) {
      this._releaseCreatureDrag(e);
      this.dragState.pending = false;
      this.dragState.active = false;
      this.dragState.creature = null;
      this.dragState.pointerId = null;
      gameState.creatureDragActive = false;
    }
    if (wasDragging) {
      gameState.travelDrag = null;
      gameState.travelPreview = null;
      gameState.painting = false;
      gameState.panning = false;
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left - rect.width / 2;
    const sy = e.clientY - rect.top - rect.height / 2;
    const { x, y } = this.camera.screenToWorld(sx, sy);

    if (gameState.travelDrag && gameState.travelDrag.active && gameState.travelDrag.latest) {
      const dx = gameState.travelDrag.latest.x - gameState.travelDrag.startX;
      const dy = gameState.travelDrag.latest.y - gameState.travelDrag.startY;
      const distance = Math.hypot(dx, dy);
      const duration = Math.min(3.5, Math.max(0.45, distance / 600));

      if (typeof this.camera.startTravel === 'function') {
        this.camera.startTravel(gameState.travelDrag.latest.x, gameState.travelDrag.latest.y, duration);
      } else {
        this.camera.focusOn(gameState.travelDrag.latest.x, gameState.travelDrag.latest.y);
      }
    } else if (this.tools.mode === 'inspect' && e.button === 0 && !e.shiftKey && !gameState.godModeActive) {
      this.camera.focusOn(x, y);
    }

    gameState.travelDrag = null;
    gameState.travelPreview = null;
    gameState.painting = false;
    gameState.panning = false;
  };

  InputManager.prototype._touchToolMatches = function (start) {
    return (
      start.mode === this.tools.mode &&
      start.god === gameState.godModeActive &&
      (!start.god || start.godTool === gameState.godModeTool)
    );
  };

  InputManager.prototype._finishTouch = function (e) {
    const start = this._touchStart;
    const held = this.godHoldTriggered;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= this.grabMoveThresholdTouch) start.moved = true;
    const isMap = this._minimapPointerId === e.pointerId;
    if (isMap || held || start.moved) this._lastTouchTap = null;
    const wasDragging = this.dragState.active;
    if (wasDragging) this._releaseCreatureDrag(e);
    if (!wasDragging && !held && !start.moved) {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left,
        py = e.clientY - rect.top;
      if (isMap) {
        this.handleMiniMapClick(px, py, e);
      } else if (this._touchToolMatches(start)) {
        const observe = start.mode === 'inspect' && !start.god;
        const now = performance.now(),
          last = this._lastTouchTap;
        if (observe && last && now - last.time < 300 && Math.hypot(px - last.x, py - last.y) < 30) {
          const point = this.camera.screenToWorld(px - rect.width / 2, py - rect.height / 2);
          this.noteCameraOverride();
          this.camera.focusOn(point.x, point.y);
          this.camera.setZoom(this.camera.targetZoom * 1.5);
          this._lastTouchTap = null;
        } else {
          this.handlePointerAction(e, false);
          this._lastTouchTap = observe ? { x: px, y: py, time: now } : null;
        }
      }
    }
    // Release pending or completed pointer ownership without emitting another
    // tap, focus, or throw. A completed grab was already released above.
    if (wasDragging) this.dragState.active = false;
    const tapHistory = this._lastTouchTap;
    this.onPointerCancel(e);
    this._lastTouchTap = tapHistory;
  };

  /**
   * Handle pointer cancel events (OS gesture, notification, alt-tab)
   * Without this, a cancelled drag left the creature grabbed and
   * gameState.painting stuck true.
   */
  InputManager.prototype.onPointerCancel = function (e) {
    const owner = this._activePointerId ?? this._minimapPointerId;
    if (owner != null && e?.pointerId != null && owner !== e.pointerId) return;
    this.clearGodHold();
    // Visibility changes cancel with no pointer id, and releasePointerCapture
    // throws NotFoundError when nothing is captured. Only release a real pointer,
    // and treat "not captured" as the outcome we wanted anyway.
    if (e?.pointerId != null) {
      try {
        this.canvas.releasePointerCapture?.(e.pointerId);
      } catch {
        // Capture already ended, so there is nothing to release.
      }
    }
    this._activePointerId = null;
    this._touchStart = null;
    this._lastTouchTap = null;
    this._minimapPointerId = null;

    if (this.dragState.active || this.dragState.pending) {
      const creature = this.dragState.creature;
      if (creature) {
        creature.isGrabbed = false;
        creature.grabTarget = { x: creature.x, y: creature.y };
        if (this.dragState.active) this.world?.throwCreature?.(creature.id, 0, 0);
      }
      this.dragState.pending = false;
      this.dragState.active = false;
      this.dragState.creature = null;
      this.dragState.pointerId = null;
      this.canvas.style.cursor = 'default';
    }
    gameState.creatureDragActive = false;

    gameState.painting = false;
    gameState.panning = false;
    gameState.travelDrag = null;
    gameState.travelPreview = null;
  };

  /**
   * Handle pointer leave events
   */
  InputManager.prototype.onPointerLeave = function () {
    this._setHoveredCreature(null);
  };

  /**
   * Handle wheel events for zooming
   */
  InputManager.prototype.onWheel = function (e) {
    e.preventDefault();
    const now = performance.now();
    gameState.autoDirectorOverrideUntil = now + 2000;
    if (this.camera?.setUserOverride) {
      this.camera.setUserOverride(false);
    }
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left - rect.width / 2;
    const sy = e.clientY - rect.top - rect.height / 2;

    // Two-finger horizontal swipes (and trackpads scrolling sideways) pan
    // instead of zooming — vertical scroll remains zoom-at-cursor.
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 4) {
      this.camera.pan(e.deltaX, e.deltaY);
      return;
    }

    const normalizedDelta = clamp(e.deltaY, -120, 120) * 0.0012;
    if (typeof this.camera.zoomByAt === 'function') {
      this.camera.zoomByAt(normalizedDelta, sx, sy);
    } else {
      this.camera.zoomBy(normalizedDelta);
    }
  };

  /**
   * Handle mini-map clicks
   */
  InputManager.prototype.handleMiniMapClick = function (canvasX, canvasY, event, commit = true) {
    const renderer = this.world?.renderer;
    if (!renderer?.enableMiniMap) return false;

    const bounds = renderer.lastMiniMap;
    if (!bounds) return false;

    if (
      canvasX < bounds.x ||
      canvasX > bounds.x + bounds.width ||
      canvasY < bounds.y ||
      canvasY > bounds.y + bounds.height
    ) {
      return false;
    }

    if (event.button !== 0) return false;
    if (!commit) return true;

    gameState.travelDrag = null;
    gameState.travelPreview = null;

    const normalizedX = Math.min(1, Math.max(0, (canvasX - bounds.x) / bounds.width));
    const normalizedY = Math.min(1, Math.max(0, (canvasY - bounds.y) / bounds.height));
    const targetX = normalizedX * bounds.worldWidth;
    const targetY = normalizedY * bounds.worldHeight;

    this.noteCameraOverride();
    this.camera.focusOn(targetX, targetY);
    gameState.painting = false;
    gameState.panning = false;

    return true;
  };

  /**
   * Handle pointer actions (drawing/spawning/selecting)
   */
  InputManager.prototype.handlePointerAction = function (e, isDrag) {
    const rect = this.canvas.getBoundingClientRect();
    const canvasX = e.clientX - rect.left;
    const canvasY = e.clientY - rect.top;

    const sx = canvasX - rect.width / 2;
    const sy = canvasY - rect.height / 2;
    const { x, y } = this.camera.screenToWorld(sx, sy);

    if (this.godHoldTriggered) {
      return;
    }

    if (gameState.godModeActive) {
      this.handleGodModeAction(x, y, isDrag);
      return;
    }

    const mode = this.tools?.mode || 'inspect';

    switch (mode) {
      case 'food': {
        if (!isDrag || Math.random() < 0.3) {
          if (this.tools?.scatterFood) {
            this.tools.scatterFood(x, y, e.shiftKey ? 2 : 10);
          } else {
            this.world.addFood(x, y);
          }
        }
        break;
      }

      case 'spawn': {
        if (isDrag) break;

        if (gameState.geneEditorSpawnMode) {
          // Consume the one-shot placement synchronously; async worker
          // creation must never leave a regular spawn tool armed.
          gameState.setGeneEditorSpawnMode(false);
          this.tools.setMode('inspect');
          eventSystem.emit('tool:changed', { mode: 'inspect' });
          eventSystem.emit('gene-editor:spawn', { x, y });
          break;
        }

        const selectedType = gameState.selectedCreatureType || 'herbivore';
        const debugFlags = getDebugFlags();
        if (debugFlags.spawnDebug) {
          console.debug('[Spawn][input]', {
            mode,
            selectedType,
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            hasToolSpawner: Boolean(this.tools?.spawnCreature)
          });
        }
        if (this.tools?.spawnCreature) {
          this.tools.spawnCreature(x, y, { type: selectedType });
        } else {
          const creature = this.world.spawnCreatureType(selectedType, x, y, true);
          if (creature)
            eventSystem.emit(GameEvents.CREATURE_SPAWN, { creatureId: creature.id, type: selectedType, x, y });
        }
        break;
      }

      case 'erase': {
        if (this.tools?.eraseAt) {
          this.tools.eraseAt(x, y);
        } else if (this.tools?.eraseCreatures) {
          this.tools.eraseCreatures(x, y);
        } else {
          const creature = this._findCreatureAt(x, y);
          if (creature) {
            creature.alive = false;
            creature.deathTime = this.world.t;
          }
        }
        break;
      }
      case 'prop': {
        // Drag paints props; rate-limit so a single stroke places a trail
        // instead of a prop per pointermove event.
        const now = performance.now();
        if (isDrag && now - (this._lastPropPlaceAt || 0) < 160) break;
        this._lastPropPlaceAt = now;
        const selectedType = gameState.selectedPropType || this.tools?.propType || 'bounce';
        if (this.tools?.placeProp) {
          this.tools.placeProp(x, y, { type: selectedType });
        }
        break;
      }

      case 'inspect':
      default: {
        if (!isDrag) {
          const creature = this._findCreatureAt(x, y);
          if (creature) {
            this._selectCreatureWithCamera(creature, { preferZoom: 1.12 });

            const selectedInfo = document.getElementById('selected-info');
            if (selectedInfo) selectedInfo.classList.remove('hidden');
            if (typeof creature.reactToPoke === 'function') {
              creature.reactToPoke({ x, y });
            }
            if (gameState.selectionPulseUntil === null) {
              gameState.selectionPulseUntil = 0;
            }
            gameState.selectionPulseUntil = performance.now() + 400;
            this.world?.particles?.addImpactRing?.(creature.x, creature.y, {
              color: 'rgba(123, 183, 255, 1)',
              size: 6
            });
          } else {
            const prop = this._findPropAt ? this._findPropAt(x, y) : null;
            if (prop) {
              this.camera.focusOn(prop.x, prop.y);
              gameState.selectionPulseUntil = performance.now() + 400;
              this.tools?.inspectProp?.(prop);
              this.world?.particles?.addImpactRing?.(prop.x, prop.y, {
                color: prop.color || 'rgba(196, 181, 253, 1)',
                size: 6
              });
            } else {
              gameState.clearSelection();
              this.camera.followMode = 'free';
              this.camera.followTarget = null;
            }
          }
        }
        break;
      }
    }
  };

  /**
   * Prepare creature for dragging
   */
  InputManager.prototype._prepareCreatureDrag = function (x, y, event) {
    if (this.tools.mode !== 'inspect' || event.shiftKey) return false;
    const creature = this._findCreatureAt(x, y);
    if (!creature) return false;

    this.dragState.pending = true;
    this.dragState.active = false;
    gameState.creatureDragActive = true;
    this.dragState.creature = creature;
    this.dragState.pointerId = event.pointerId;
    this.dragState.startX = event.clientX;
    this.dragState.startY = event.clientY;
    this.dragState.startTime = performance.now();
    this.dragState.lastX = event.clientX;
    this.dragState.lastY = event.clientY;
    this.dragState.lastWorldX = x;
    this.dragState.lastWorldY = y;
    this.dragState.lastTime = this.dragState.startTime;
    this.dragState.velocityX = 0;
    this.dragState.velocityY = 0;
    this.dragState.moved = false;
    this.dragState.grabOffsetX = creature.x - x;
    this.dragState.grabOffsetY = creature.y - y;

    return true;
  };

  /**
   * Activate creature drag after threshold
   */
  InputManager.prototype._activateCreatureDrag = function (worldX, worldY) {
    const { creature } = this.dragState;
    if (!creature) return;
    this.dragState.active = true;
    this.dragState.pending = false;
    creature.isGrabbed = true;
    // Grabbing is deliberate; cancel the hold-to-toggle-god-mode timer so a
    // long press on a creature does not flip the world into God Mode.
    this.clearGodHold?.();
    this.world?.grabCreature?.(creature.id, creature.x, creature.y);
    this.canvas.style.cursor = 'grabbing';
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
    if (typeof creature.reactToGrab === 'function') {
      creature.reactToGrab({ x: worldX, y: worldY });
    }
    creature.grabTarget = creature.grabTarget || { x: worldX, y: worldY };
    creature.grabTarget.x = worldX + this.dragState.grabOffsetX;
    creature.grabTarget.y = worldY + this.dragState.grabOffsetY;
    this.world?.moveGrab?.(creature.id, creature.grabTarget.x, creature.grabTarget.y);
  };

  /**
   * Update creature drag position
   */
  InputManager.prototype._updateCreatureDrag = function (event) {
    if (event.pointerId !== this.dragState.pointerId) return;

    const rect = this.canvas.getBoundingClientRect();
    const canvasX = event.clientX - rect.left;
    const canvasY = event.clientY - rect.top;
    const sx = canvasX - rect.width / 2;
    const sy = canvasY - rect.height / 2;
    const { x: worldX, y: worldY } = this.camera.screenToWorld(sx, sy);

    if (this.dragState.pending) {
      const dx = event.clientX - this.dragState.startX;
      const dy = event.clientY - this.dragState.startY;
      const dist = Math.hypot(dx, dy);
      const heldMs = performance.now() - this.dragState.startTime;
      const moveThreshold = event.pointerType === 'touch' ? this.grabMoveThresholdTouch : this.grabMoveThreshold;
      const activateMs = event.pointerType === 'touch' ? this.grabActivateMsTouch : this.grabActivateMs;
      if (dist >= moveThreshold || heldMs >= activateMs) {
        if (dist >= moveThreshold) this.dragState.moved = true;
        this._activateCreatureDrag(worldX, worldY);
      } else {
        return;
      }
    }

    const creature = this.dragState.creature;
    if (!creature || !this.dragState.active) return;

    const now = performance.now();
    const dt = Math.max(0.016, (now - this.dragState.lastTime) / 1000);
    const vx = (worldX - this.dragState.lastWorldX) / dt;
    const vy = (worldY - this.dragState.lastWorldY) / dt;
    if (Math.abs(vx) > 2 || Math.abs(vy) > 2) this.dragState.moved = true;

    this.dragState.velocityX = this.dragState.velocityX * 0.6 + vx * 0.4;
    this.dragState.velocityY = this.dragState.velocityY * 0.6 + vy * 0.4;

    this.dragState.lastWorldX = worldX;
    this.dragState.lastWorldY = worldY;
    this.dragState.lastTime = now;

    creature.grabTarget.x = worldX + this.dragState.grabOffsetX;
    creature.grabTarget.y = worldY + this.dragState.grabOffsetY;
    this.world?.moveGrab?.(creature.id, creature.grabTarget.x, creature.grabTarget.y);
  };

  /**
   * Release creature drag
   */
  InputManager.prototype._releaseCreatureDrag = function (event) {
    if (event.pointerId !== this.dragState.pointerId) return;
    const creature = this.dragState.creature;
    if (!creature) return;

    if (this.dragState.active) {
      const throwVX = this.dragState.velocityX;
      const throwVY = this.dragState.velocityY;
      const throwSpeed = Math.hypot(throwVX, throwVY);
      // Throwing while paused queued an impulse that fired on unpause; release
      // the grab but skip the launch.
      if (!gameState.paused && throwSpeed >= this.throwSpeedMin) {
        const clampedSpeed = Math.min(throwSpeed, this.throwSpeedMax);
        const speedScale = clampedSpeed / Math.max(throwSpeed, 1);
        const scaledVX = throwVX * speedScale;
        const scaledVY = throwVY * speedScale;
        creature.applyImpulse?.(scaledVX * this.throwImpulseScale, scaledVY * this.throwImpulseScale, {
          decay: 5.4,
          cap: this.throwImpulseCap
        });
        this.world?.throwCreature?.(creature.id, scaledVX * this.throwImpulseScale, scaledVY * this.throwImpulseScale);
        creature.dir = Math.atan2(scaledVY, scaledVX);
        eventSystem.emit(GameEvents.CREATURE_THROWN, { creatureId: creature.id, speed: clampedSpeed });
        if (typeof navigator.vibrate === 'function') {
          navigator.vibrate([20, 30, 40]);
        }
        const intensity = clamp((clampedSpeed - this.throwSpeedMin) / (this.throwSpeedMax - this.throwSpeedMin), 0, 1);
        const ringSize = 6 + intensity * 12;
        this.world?.particles?.addImpactRing?.(creature.x, creature.y, { color: '#facc15', size: ringSize });
      } else {
        // Slow/gentle release: still tell the worker to drop the creature (it
        // would otherwise stay grabbed forever), with zero impulse. A moved
        // drag counts toward launch goals so the "release gently" hint and the
        // CREATURE_THROWN objective agree.
        this.world?.throwCreature?.(creature.id, 0, 0);
        if (this.dragState.moved) {
          eventSystem.emit(GameEvents.CREATURE_THROWN, { creatureId: creature.id, speed: 0, gentle: true });
        }
      }
      if (typeof creature.reactToDrop === 'function') {
        creature.reactToDrop({ x: creature.x, y: creature.y });
      }
    }

    creature.isGrabbed = false;
    creature.grabTarget = creature.grabTarget || { x: creature.x, y: creature.y };
    if (event.pointerType === 'touch') {
      this._setHoveredCreature(null);
    } else {
      this._updateHoverTarget(event);
    }
  };

  /**
   * Update hover target
   */
  InputManager.prototype._updateHoverTarget = function (event) {
    if (this.tools.mode !== 'inspect') {
      this._setHoveredCreature(null);
      return;
    }

    if (event.pointerType === 'touch') {
      this._setHoveredCreature(null);
      return;
    }

    const rect = this.canvas.getBoundingClientRect();
    const canvasX = event.clientX - rect.left;
    const canvasY = event.clientY - rect.top;
    const sx = canvasX - rect.width / 2;
    const sy = canvasY - rect.height / 2;
    const { x, y } = this.camera.screenToWorld(sx, sy);
    const hoverRadius = 34 / this.camera.zoom;
    const creature = this._findCreatureAt(x, y, hoverRadius);
    this._setHoveredCreature(creature?.id ?? null);
  };

  /**
   * Set hovered creature
   */
  InputManager.prototype._setHoveredCreature = function (id) {
    if (gameState.hoveredId === id) return;
    gameState.hoveredId = id;
    if (this.dragState.active) {
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    if (id && this.tools.mode === 'inspect') {
      this.canvas.style.cursor = 'grab';
    } else {
      this.canvas.style.cursor = 'default';
    }
  };

  /**
   * Find creature at world coordinates.
   * Default radius matches _updateHover's hoverRadius (34px) -- it was
   * previously 25px, tighter than hover, so a creature could show the
   * "grab" hover affordance and still fail to select on click.
   */
  InputManager.prototype._findCreatureAt = function (x, y, searchRadius = 34 / this.camera.zoom) {
    let nearest = null;
    let minDist = searchRadius;

    for (const c of this.world.creatures) {
      if (!c.alive) continue;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < minDist) {
        minDist = d;
        nearest = c;
      }
    }

    return nearest;
  };

  /**
   * Find sandbox prop at world coordinates.
   * Mirrors _findCreatureAt, but the hit area also covers the prop's own
   * radius so large props (gravity well, fan) inspect reliably.
   */
  InputManager.prototype._findPropAt = function (x, y, searchRadius = 34 / this.camera.zoom) {
    const props = this.world.sandbox?.props;
    if (!Array.isArray(props) || props.length === 0) return null;

    let nearest = null;
    let minDist = Infinity;

    for (const p of props) {
      if (!p) continue;
      const d = Math.hypot((p.x ?? 0) - x, (p.y ?? 0) - y);
      const limit = Math.max(searchRadius, p.radius || 0);
      if (d < limit && d < minDist) {
        minDist = d;
        nearest = p;
      }
    }

    return nearest;
  };

  /**
   * Select creature with camera
   */
  InputManager.prototype._selectCreatureWithCamera = function (creature, { preferZoom = 0.9 } = {}) {
    if (!creature) return;
    gameState.selectCreature(creature.id);
    this.gameLoop?.playableScenarios?.recordGuidedStep('observe');
    this.tutorial?.trackSelection?.();

    this.camera.followMode = 'smooth-follow';
    this.camera.followTarget = creature.id;
    this.camera.clearUserOverride();
    this.camera.focusOn(creature.x, creature.y);

    const targetZoom = clamp(
      Math.max(this.camera.targetZoom || this.camera.zoom || 0.8, preferZoom),
      this.camera.minZoom,
      Math.min(this.camera.maxZoom, 1.35)
    );
    this.camera.setZoom(targetZoom);

    if (gameState.inspectorAutoOpen !== false) {
      gameState.setInspectorVisible(true);
      const inspector = domCache.get('inspector');
      if (inspector) inspector.classList.remove('minimized');
      this.updateInspectorVisibility();
    }
  };
}
