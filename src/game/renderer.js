(function (Game) {
  'use strict';

  /**
   * Pure Canvas 2D rendering layer. Keeps drawing logic cleanly separated
   * from simulation state and input handling.
   */
  function createRenderer(canvasManager, config) {
    var ctx = canvasManager.ctx;
    var w = config.WORLD_WIDTH;
    var h = config.WORLD_HEIGHT;
    var colors = config.COLORS;

    function drawBackground() {
      ctx.fillStyle = colors.BACKGROUND;
      ctx.fillRect(0, 0, w, h);

      var step = config.GRID_STEP;
      var majorEvery = config.GRID_MAJOR_EVERY;
      var i;
      var x;
      var y;

      // Minor grid lines
      ctx.beginPath();
      for (i = 1, x = step; x < w; i += 1, x += step) {
        if (i % majorEvery !== 0) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
      }
      for (i = 1, y = step; y < h; i += 1, y += step) {
        if (i % majorEvery !== 0) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
      }
      ctx.strokeStyle = colors.GRID_MINOR;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Major grid lines
      ctx.beginPath();
      for (i = 1, x = step; x < w; i += 1, x += step) {
        if (i % majorEvery === 0) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
      }
      for (i = 1, y = step; y < h; i += 1, y += step) {
        if (i % majorEvery === 0) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
      }
      ctx.strokeStyle = colors.GRID_MAJOR;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Center optical axes
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.strokeStyle = colors.AXIS;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    function drawFilaments(player, nodes) {
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = colors.BEAM;
      for (var i = 0; i < nodes.length; i += 1) {
        var node = nodes[i];
        var dist = Math.hypot(node.x - player.x, node.y - player.y);
        if (dist < 280) {
          ctx.globalAlpha = (1 - dist / 280) * 0.7;
          ctx.beginPath();
          ctx.moveTo(player.x, player.y);
          ctx.lineTo(node.x, node.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawNodes(nodes, elapsed) {
      for (var i = 0; i < nodes.length; i += 1) {
        var node = nodes[i];
        var r = node.radius + Math.sin(elapsed * 3.2 + node.phase) * 1.4;

        // Soft outer halo
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 1.75, 0, Math.PI * 2);
        ctx.fillStyle = colors.NODE_GLOW;
        ctx.fill();

        // Core node
        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
        ctx.fillStyle = colors.NODE_FILL;
        ctx.fill();
      }
    }

    function drawPulses(pulses) {
      ctx.save();
      for (var i = 0; i < pulses.length; i += 1) {
        var p = pulses[i];
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.strokeStyle = colors.PLAYER_RING;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawPlayer(player) {
      var glowRadius = player.radius * (1.9 + Math.sin(player.pulse) * 0.15);

      ctx.beginPath();
      ctx.arc(player.x, player.y, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = colors.PLAYER_GLOW;
      ctx.fill();

      // Rotating collimator ring
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
      ctx.strokeStyle = colors.PLAYER_RING;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Directional ticks
      ctx.beginPath();
      for (var i = 0; i < 4; i += 1) {
        var a = (i * Math.PI) / 2;
        ctx.moveTo(Math.cos(a) * (player.radius - 4), Math.sin(a) * (player.radius - 4));
        ctx.lineTo(Math.cos(a) * (player.radius + 7), Math.sin(a) * (player.radius + 7));
      }
      ctx.strokeStyle = colors.PLAYER_CORE;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();

      // Center core
      ctx.beginPath();
      ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = colors.PLAYER_CORE;
      ctx.fill();
    }

    function drawWatermark(stateName) {
      if (stateName !== Game.STATES.MENU) {
        return;
      }
      ctx.save();
      ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = colors.TEXT_MUTED;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(w + 'x' + h + ' logical canvas', w - 20, h - 16);
      ctx.restore();
    }

    function render(snapshot) {
      canvasManager.beginFrame();
      drawBackground();
      drawFilaments(snapshot.player, snapshot.nodes);
      drawPulses(snapshot.pulses);
      drawNodes(snapshot.nodes, snapshot.elapsed);
      drawPlayer(snapshot.player);
      drawWatermark(snapshot.state);
    }

    return {
      render: render
    };
  }

  Game.createRenderer = createRenderer;
})(window.Game = window.Game || {});
