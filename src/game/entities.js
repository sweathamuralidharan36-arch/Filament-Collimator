(function (Game) {
  'use strict';

  function createCollimator(x, y, angle, config) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      radius: config.PLAYER.RADIUS + 4,
      angle: angle || 0,
      aperture: 0.65, // 0 = ultra-narrow focused beam, 1 = wide parallel array
      pulse: 0
    };
  }

  function createBumperWall(x1, y1, x2, y2, oscillate) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy) || 1;
    // Unit normal perpendicular to segment
    var nx = -dy / len;
    var ny = dx / len;
    return {
      x1: x1,
      y1: y1,
      x2: x2,
      y2: y2,
      cx: (x1 + x2) / 2,
      cy: (y1 + y2) / 2,
      baseCx: (x1 + x2) / 2,
      baseCy: (y1 + y2) / 2,
      oscillate: oscillate || null,
      angle: Math.atan2(dy, dx),
      nx: nx,
      ny: ny,
      length: len,
      flash: 0,
      hovered: false,
      dragging: false
    };
  }

  function createTargetAperture(x, y, radius, angle) {
    return {
      x: x,
      y: y,
      radius: radius || 30,
      angle: angle || 0,
      energized: false,
      glow: 0,
      alignedCount: 0,
      flash: 0
    };
  }

  function createGlassAnode(x, y, radius) {
    return {
      x: x,
      y: y,
      radius: radius || 24,
      charge: 0,
      temperature: 0,
      overheated: false,
      cooldownTimer: 0,
      lit: false,
      scored: false
    };
  }

  function createRayParticle(x, y, vx, vy, life, color) {
    return {
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      life: life,
      maxLife: life,
      color: color || '#7ce8ff'
    };
  }

  function createPulseRing(x, y, startRadius) {
    return {
      x: x,
      y: y,
      radius: startRadius,
      alpha: 0.85,
      growth: 140
    };
  }

  Game.entities = {
    createCollimator: createCollimator,
    createBumperWall: createBumperWall,
    createTargetAperture: createTargetAperture,
    createGlassAnode: createGlassAnode,
    createRayParticle: createRayParticle,
    createPulseRing: createPulseRing
  };
})(window.Game = window.Game || {});
