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

    RAY: Object.freeze({
      MAX_BOUNCES: 6,
      MAX_LENGTH: 1800,
      PARTICLE_SPEED: 520,
      PARTICLE_LIFE: 0.45,
      PARALLEL_OFFSETS: Object.freeze([-9, 0, 9])
    }),

    LEVELS: Object.freeze([
      Object.freeze({
        id: 0,
        name: 'Tutorial: Alignment Basics',
        description: 'Simple particle path, one adjustable bumper, and guided instructions.',
        guide: 'Aim with Pointer or WASD · Drag the angled bumper to reflect rays into the Glass Anode · Wheel / Q-E to narrow beam',
        scoreValue: 20,
        collimator: { x: 200, y: 360, angle: 0 },
        bumpers: [
          { x1: 760, y1: 280, x2: 860, y2: 400 }
        ],
        apertures: [
          { x: 520, y: 360, radius: 40, angle: 0 }
        ],
        anodes: [
          { x: 1020, y: 200, radius: 28 }
        ]
      }),
      Object.freeze({
        id: 1,
        name: 'Sector 01: Calibration Bay',
        description: 'Single-bounce angled bumper alignment into twin glass anodes.',
        scoreValue: 25,
        collimator: { x: 220, y: 360, angle: 0 },
        bumpers: [
          { x1: 640, y1: 120, x2: 780, y2: 260 },
          { x1: 640, y1: 600, x2: 780, y2: 460 }
        ],
        apertures: [
          { x: 460, y: 360, radius: 34, angle: 0 }
        ],
        anodes: [
          { x: 1020, y: 220, radius: 26 },
          { x: 1020, y: 500, radius: 26 }
        ]
      }),
      Object.freeze({
        id: 2,
        name: 'Sector 02: Resonance Array',
        description: 'Medium-difficulty chamber with multiple nodes, extra bumpers, and moving particle paths.',
        scoreValue: 40,
        collimator: { x: 160, y: 520, angle: -0.35 },
        bumpers: [
          { x1: 390, y1: 180, x2: 550, y2: 120 },
          { x1: 820, y1: 150, x2: 930, y2: 290 },
          { x1: 520, y1: 590, x2: 680, y2: 520 },
          { x1: 640, y1: 310, x2: 740, y2: 390, oscillate: { axis: 'y', amp: 55, speed: 1.4 } }
        ],
        apertures: [
          { x: 460, y: 310, radius: 30, angle: -0.6 },
          { x: 740, y: 230, radius: 30, angle: 0.2 },
          { x: 880, y: 480, radius: 28, angle: 0.5 }
        ],
        anodes: [
          { x: 1070, y: 220, radius: 24 },
          { x: 1070, y: 480, radius: 24 },
          { x: 280, y: 200, radius: 24 }
        ]
      }),
      Object.freeze({
        id: 3,
        name: 'Sector 03: High-Vacuum Core',
        description: 'Time-sensitive repositioning challenge with fast-heating glass anodes.',
        scoreValue: 60,
        timeLimit: 60,
        heatRate: 0.4,
        collimator: { x: 170, y: 360, angle: 0 },
        bumpers: [
          { x1: 460, y1: 110, x2: 620, y2: 190 },
          { x1: 460, y1: 610, x2: 620, y2: 530 },
          { x1: 860, y1: 250, x2: 940, y2: 470 },
          { x1: 690, y1: 310, x2: 690, y2: 410, oscillate: { axis: 'y', amp: 70, speed: 1.8 } }
        ],
        apertures: [
          { x: 360, y: 260, radius: 26, angle: -0.4 },
          { x: 360, y: 460, radius: 26, angle: 0.4 },
          { x: 800, y: 170, radius: 26, angle: 0 }
        ],
        anodes: [
          { x: 1090, y: 180, radius: 22 },
          { x: 1090, y: 360, radius: 22 },
          { x: 1090, y: 540, radius: 22 }
        ]
      }),
      Object.freeze({
        id: 4,
        name: 'Sector 04: Quantum Array',
        description: 'Advanced laboratory with complex bumper arrays, 4 targets, and interconnected paths.',
        scoreValue: 85,
        timeLimit: 75,
        heatRate: 0.45,
        collimator: { x: 150, y: 360, angle: 0 },
        bumpers: [
          { x1: 360, y1: 140, x2: 500, y2: 220 },
          { x1: 360, y1: 580, x2: 500, y2: 500 },
          { x1: 680, y1: 210, x2: 780, y2: 330, oscillate: { axis: 'y', amp: 60, speed: 1.6 } },
          { x1: 680, y1: 510, x2: 780, y2: 390, oscillate: { axis: 'x', amp: 45, speed: 1.3 } },
          { x1: 920, y1: 250, x2: 960, y2: 470 }
        ],
        apertures: [
          { x: 310, y: 260, radius: 26, angle: -0.4 },
          { x: 310, y: 460, radius: 26, angle: 0.4 },
          { x: 590, y: 190, radius: 25, angle: 0.1 },
          { x: 850, y: 360, radius: 25, angle: 0 }
        ],
        anodes: [
          { x: 1110, y: 160, radius: 21 },
          { x: 1110, y: 300, radius: 21 },
          { x: 1110, y: 440, radius: 21 },
          { x: 1110, y: 580, radius: 21 }
        ]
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
