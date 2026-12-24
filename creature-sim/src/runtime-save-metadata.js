export function buildRuntimeSaveMetadata({
  world,
  camera,
  playableScenarios,
  sessionGoals,
  challengeSystem,
  moments,
  gameState,
  tools,
  upgradeController,
  gameDirector,
  fieldStation,
  canvas
} = {}) {
  const playable = playableScenarios?.serialize?.() ?? null;
  const director = gameDirector?.serialize?.() ?? null;
  const momentState = moments?.serialize?.() ?? null;
  const activeScenario = playable?.activeRun?.scenario ?? playableScenarios?.getSnapshot?.()?.scenario ?? null;
  const worldTime = Number(world?.t ?? 0);
  const population = world?.creatures?.length ?? 0;
  const food = world?.food?.length ?? 0;
  const props = world?.sandbox?.props?.length ?? 0;

  const metadata = {
    playable,
    sessionGoals: sessionGoals?.serialize?.() ?? null,
    challenge: challengeSystem?.serialize?.() ?? null,
    director,
    moments: momentState,
    fieldJournal: fieldStation?.serialize?.() ?? null,
    upgrades: upgradeController?.serialize?.() ?? null,
    uiState: {
      watchModeEnabled: !!gameState?.watchModeEnabled,
      godModeActive: !!gameState?.godModeActive,
      godModeTool: gameState?.godModeTool ?? null,
      selectedCreatureId: gameState?.selectedId ?? null,
      favoriteCreatureId: gameState?.pinnedId ?? null,
      selectedCreatureType: gameState?.selectedCreatureType ?? null,
      selectedPropType: gameState?.selectedPropType ?? tools?.propType ?? null,
      tool: tools?.mode ?? null
    },
    preview: {
      population,
      food,
      props,
      worldTime,
      camera: camera
        ? {
            x: Number(camera.x?.toFixed?.(1) ?? camera.x ?? 0),
            y: Number(camera.y?.toFixed?.(1) ?? camera.y ?? 0),
            zoom: Number(camera.zoom?.toFixed?.(2) ?? camera.zoom ?? 1)
          }
        : null,
      scenario: activeScenario
        ? {
            id: activeScenario.id,
            name: activeScenario.name,
            progress: playableScenarios?.getSnapshot?.()?.progress ?? playable?.activeRun?.progress ?? 0,
            state: playable?.activeRun?.state ?? null
          }
        : null,
      summary: momentState?.summary ?? null
    },
    share: {
      seed:
        typeof window !== 'undefined' ? window.location.hash?.replace(/^#seed=/, '').replace(/^#/, '') || null : null,
      selectedCreatureId: gameState?.selectedId ?? null,
      favoriteCreatureId: gameState?.pinnedId ?? null
    }
  };

  if (canvas?.toDataURL) {
    try {
      const thumb = document.createElement('canvas');
      thumb.width = 220;
      thumb.height = 124;
      const ctx = thumb.getContext('2d');
      ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      metadata.preview.thumbnail = thumb.toDataURL('image/png', 0.7);
    } catch {
      metadata.preview.thumbnail = null;
    }
  }

  return metadata;
}

export function restoreRuntimeSaveMetadata(
  metadata = {},
  {
    playableScenarios,
    sessionGoals,
    challengeSystem,
    moments,
    gameState,
    uiController,
    upgradeController,
    gameDirector
  } = {}
) {
  const restored = {
    playable: false,
    sessionGoals: false,
    challenge: false,
    director: false,
    moments: false,
    uiState: false,
    upgrades: false
  };

  if (playableScenarios?.restore) {
    // A legacy sandbox can have no playable block at all. Clear the old run
    // without leaving it through live gameplay, which would retune this world.
    const applied = playableScenarios.restore(metadata.playable ?? {}, { announce: false });
    restored.playable = !!metadata.playable && !!applied;
  }

  if (metadata.sessionGoals && sessionGoals?.restore) {
    restored.sessionGoals = !!sessionGoals.restore(metadata.sessionGoals, { announce: false });
  } else if (!playableScenarios?.activeRun) {
    sessionGoals?.resetForNewSession?.({ refreshGoals: true });
  }

  if (metadata.challenge && challengeSystem?.restore) {
    restored.challenge = !!challengeSystem.restore(metadata.challenge);
  }

  if (metadata.director && gameDirector?.restore) {
    restored.director = !!gameDirector.restore(metadata.director);
  } else {
    gameDirector?.restore?.({ mode: 'sandbox' });
  }

  if (metadata.moments && moments?.restore) {
    restored.moments = !!moments.restore(metadata.moments);
  }

  if (metadata.upgrades && upgradeController?.restore) {
    restored.upgrades = !!upgradeController.restore(metadata.upgrades);
  }

  if (gameState) {
    const uiState = metadata.uiState || {};
    gameState.watchModeEnabled = !!(uiState.watchModeEnabled ?? uiState.watchMode);
    gameState.autoDirectorEnabled = gameState.watchModeEnabled || !!playableScenarios?.activeRun;
    gameState.godModeActive = !!uiState.godModeActive;
    gameState.godModeTool = uiState.godModeTool || null;
    gameState.selectedId =
      'selectedCreatureId' in uiState ? uiState.selectedCreatureId : (metadata.share?.selectedCreatureId ?? null);
    gameState.pinnedId =
      'favoriteCreatureId' in uiState ? uiState.favoriteCreatureId : (metadata.share?.favoriteCreatureId ?? null);
    gameState.lineageRootId = null;
    gameState.selectedCreatureType = uiState.selectedCreatureType || gameState.selectedCreatureType;
    gameState.selectedPropType = uiState.selectedPropType || gameState.selectedPropType;
    restored.uiState = !!metadata.uiState;
    uiController?.updateWatchModeUI?.();
    uiController?.updateGodModeUI?.();
    uiController?.updateSandboxUiVisibility?.();
    uiController?.updateSessionMetaVisibility?.();
  }

  return restored;
}

export function formatSavePreview(metadata = {}, timestamp = null) {
  const preview = metadata.preview || {};
  const parts = [];

  if (timestamp) {
    const date = new Date(timestamp);
    parts.push(date.toLocaleDateString(), date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }

  if (Number.isFinite(preview.worldTime)) {
    parts.push(`${Math.round(preview.worldTime)}s`);
  }

  if (Number.isFinite(preview.population)) {
    parts.push(`${preview.population} creatures`);
  }

  if (preview.scenario?.name) {
    const progress = Number.isFinite(preview.scenario.progress) ? ` ${Math.round(preview.scenario.progress)}%` : '';
    parts.push(`${preview.scenario.name}${progress}`);
  }

  return parts.filter(Boolean).join(' · ');
}
