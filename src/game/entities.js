(function (Game) {
  'use strict';

  /**
   * Factory helpers for starter game entities.
   * Replace or extend these with your own domain objects.
   */
  function createPlayer(config) {
    return {
      x: config.WORLD_WIDTH / 2,
      y: config.WORLD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: config.PLAYER.RADIUS,
      angle: 0,
      pulse: 0
    };
  }

  function createNode(config, existingPlayer, driftSpeed) {
    var margin = config.NODES.SPAWN_MARGIN;
    var minR = config.NODES.MIN_RADIUS;
    var maxR = config.NODES.MAX_RADIUS;
    var radius = minR + Math.random() * (maxR - minR);
    var x = margin + Math.random() * (config.WORLD_WIDTH - margin * 2);
    var y = margin + Math.random() * (config.WORLD_HEIGHT - margin * 2);

    // Keep newly spawned nodes slightly away from the player
    if (existingPlayer) {
      var dx = x - existingPlayer.x;
      var dy = y - existingPlayer.y;
      var dist = Math.hypot(dx, dy);
      if (dist < 110) {
        x = (x + config.WORLD_WIDTH * 0.4) % (config.WORLD_WIDTH - margin * 2) + margin;
      }
    }

    var heading = Math.random() * Math.PI * 2;
    var baseSpeed = typeof driftSpeed === 'number' ? driftSpeed : config.NODES.DRIFT_SPEED;
    var speed = baseSpeed * (0.6 + Math.random() * 0.8);

    return {
      x: x,
      y: y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      radius: radius,
      phase: Math.random() * Math.PI * 2
    };
  }

  function createPulseRing(x, y, startRadius) {
    return {
      x: x,
      y: y,
      radius: startRadius,
      alpha: 0.85,
      growth: 130
    };
  }

  Game.entities = {
    createPlayer: createPlayer,
    createNode: createNode,
    createPulseRing: createPulseRing
  };
})(window.Game = window.Game || {});
