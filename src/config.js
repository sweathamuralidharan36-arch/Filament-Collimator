(function (Game) {
  'use strict';

  /**
   * Central configuration for the logical coordinate system, timing, and theme.
   * All rendering and physics use virtual width/height so gameplay is identical
   * across desktop, tablet, and mobile viewports.
   */
  Game.CONFIG = Object.freeze({
    WORLD_WIDTH: 1280,
    WORLD_HEIGHT: 720,

    // Fixed-timestep simulation settings
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.1, // Clamp dt spikes after tab switches or slow frames
    MAX_DPR: 2,        // Cap devicePixelRatio to balance crispness and performance

    // Starter entity tuning
    PLAYER: Object.freeze({
      RADIUS: 18,
      SPEED: 420,
      ACCEL: 14,
      POINTER_FOLLOW: 16
    }),

    NODES: Object.freeze({
      TARGET_COUNT: 6,
      MIN_RADIUS: 10,
      MAX_RADIUS: 16,
      DRIFT_SPEED: 42,
      SCORE_VALUE: 10,
      SPAWN_MARGIN: 64
    }),

    LEVELS: Object.freeze([
      Object.freeze({
        id: 1,
        name: 'Sector 01: Calibration Bay',
        description: 'Steady drift speed and larger target nodes for optical alignment.',
        nodeCount: 6,
        driftSpeed: 42,
        scoreValue: 10
      }),
      Object.freeze({
        id: 2,
        name: 'Sector 02: Resonance Array',
        description: 'Increased node density and faster vacuum chamber currents.',
        nodeCount: 8,
        driftSpeed: 68,
        scoreValue: 15
      }),
      Object.freeze({
        id: 3,
        name: 'Sector 03: High-Vacuum Core',
        description: 'Rapidly drifting filaments for maximum collimator precision.',
        nodeCount: 10,
        driftSpeed: 96,
        scoreValue: 25
      })
    ]),

    // Optional visual assets (renderer falls back cleanly if unavailable)
    ASSETS: Object.freeze({
      LAB_BACKDROP: 'assets/vacuum-tube-lab.jpg',
      BACKDROP_DIM_MENU: 0.24,
      BACKDROP_DIM_PLAYING: 0.42
    }),

    // Visual theme palette
    COLORS: Object.freeze({
      BACKGROUND: '#0a0e14',
      GRID_MINOR: 'rgba(110, 150, 195, 0.07)',
      GRID_MAJOR: 'rgba(110, 150, 195, 0.16)',
      AXIS: 'rgba(77, 212, 247, 0.2)',
      PLAYER_CORE: '#e8fbff',
      PLAYER_RING: '#4dd4f7',
      PLAYER_GLOW: 'rgba(77, 212, 247, 0.25)',
      NODE_FILL: '#ffd27d',
      NODE_GLOW: 'rgba(255, 210, 125, 0.25)',
      BEAM: 'rgba(77, 212, 247, 0.18)',
      TEXT_MUTED: 'rgba(147, 167, 190, 0.65)'
    }),

    GRID_STEP: 40,
    GRID_MAJOR_EVERY: 4
  });
})(window.Game = window.Game || {});
