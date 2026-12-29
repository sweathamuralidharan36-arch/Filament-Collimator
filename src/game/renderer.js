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
    var backdropImage = null;
    var backdropReady = false;
    var vignetteGradient = null;

    function initBackdrop() {
      if (!config.ASSETS || !config.ASSETS.LAB_BACKDROP) {
        return;
      }
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          backdropImage = img;
          backdropReady = true;
        }
      };
      img.onerror = function () {
        backdropImage = null;
        backdropReady = false;
      };
      img.src = config.ASSETS.LAB_BACKDROP;
    }

    function getVignette() {
      if (!vignetteGradient) {
        vignetteGradient = ctx.createRadialGradient(
          w / 2, h / 2, h * 0.25,
          w / 2, h / 2, Math.max(w, h) * 0.68
        );
        vignetteGradient.addColorStop(0, 'rgba(6, 10, 16, 0.08)');
        vignetteGradient.addColorStop(1, 'rgba(5, 8, 13, 0.62)');
      }
      return vignetteGradient;
    }

    initBackdrop();

    function drawCoverImage(img) {
      var imgRatio = img.naturalWidth / img.naturalHeight;
      var viewRatio = w / h;
      var drawW = w;
      var drawH = h;
      var offsetX = 0;
      var offsetY = 0;

      if (imgRatio > viewRatio) {
        drawW = h * imgRatio;
        offsetX = (w - drawW) / 2;
      } else {
        drawH = w / imgRatio;
        offsetY = (h - drawH) / 2;
      }

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    }

    function drawBackground(stateName) {
      ctx.fillStyle = colors.BACKGROUND;
      ctx.fillRect(0, 0, w, h);

      if (backdropReady && backdropImage) {
        drawCoverImage(backdropImage);

        var dim = (stateName === Game.STATES.MENU)
          ? (config.ASSETS.BACKDROP_DIM_MENU || 0.24)
          : (config.ASSETS.BACKDROP_DIM_PLAYING || 0.42);
        ctx.fillStyle = 'rgba(7, 11, 18, ' + dim + ')';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = getVignette();
        ctx.fillRect(0, 0, w, h);
      }

      var step = config.GRID_STEP;
      var majorEvery = config.GRID_MAJOR_EVERY;
      var i;
      var x;
      var y;

      ctx.save();
      if (backdropReady) {
        // Keep the calibration grid subtle over the laboratory photograph
        ctx.globalAlpha = stateName === Game.STATES.MENU ? 0.35 : 0.6;
      }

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
      ctx.restore();
    }

    function drawBumperWalls(bumpers) {
      for (var i = 0; i < bumpers.length; i += 1) {
        var b = bumpers[i];
        var angle = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);

        ctx.save();
        ctx.translate(b.x1, b.y1);
        ctx.rotate(angle);

        // Machined tungsten-steel backing bar
        ctx.fillStyle = b.dragging ? '#253344' : '#1b2430';
        ctx.strokeStyle = (b.hovered || b.dragging) ? '#7ce8ff' : '#53687e';
        ctx.lineWidth = (b.hovered || b.dragging) ? 2 : 1.5;
        ctx.beginPath();
        ctx.roundRect(0, -6, b.length, 12, 4);
        ctx.fill();
        ctx.stroke();

        // Center pivot ring (indicates adjustable rotation)
        ctx.beginPath();
        ctx.arc(b.length / 2, 0, 5, 0, Math.PI * 2);
        ctx.fillStyle = (b.hovered || b.dragging) ? '#ffd27d' : '#3a4a5e';
        ctx.fill();

        // Reflective mirror edge
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(b.length - 4, 0);
        ctx.strokeStyle = b.flash > 0.05 ? '#ffffff' : '#7adcf7';
        ctx.lineWidth = 2.5 + b.flash * 2.5;
        ctx.stroke();

        // Mounting bolts
        ctx.fillStyle = '#8fa4ba';
        ctx.beginPath();
        ctx.arc(8, 0, 2.2, 0, Math.PI * 2);
        ctx.arc(b.length - 8, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    function drawTargetApertures(apertures, elapsed) {
      for (var i = 0; i < apertures.length; i += 1) {
        var ap = apertures[i];
        ctx.save();
        ctx.translate(ap.x, ap.y);

        // Outer energized halo
        var haloStrength = Math.max(ap.glow, ap.flash || 0);
        if (haloStrength > 0.02) {
          ctx.beginPath();
          ctx.arc(0, 0, ap.radius * (1.45 + (ap.flash || 0) * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(77, 212, 247, ' + (0.28 * haloStrength).toFixed(3) + ')';
          ctx.fill();
        }

        // Outer machined ring
        ctx.beginPath();
        ctx.arc(0, 0, ap.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ap.glow > 0.4 ? '#7ce8ff' : '#4a5d73';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Segmented iris blades
        ctx.rotate(ap.angle + elapsed * 0.25);
        ctx.strokeStyle = 'rgba(148, 179, 214, 0.55)';
        ctx.lineWidth = 1.5;
        for (var s = 0; s < 6; s += 1) {
          var a = (s * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (ap.radius * 0.55), Math.sin(a) * (ap.radius * 0.55));
          ctx.lineTo(Math.cos(a + 0.35) * ap.radius, Math.sin(a + 0.35) * ap.radius);
          ctx.stroke();
        }

        // Inner alignment ring
        ctx.beginPath();
        ctx.arc(0, 0, ap.radius * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = ap.glow > 0.4 ? '#ffd27d' : 'rgba(77, 212, 247, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.restore();
      }
    }

    function drawGlassAnodes(anodes, elapsed) {
      for (var i = 0; i < anodes.length; i += 1) {
        var anode = anodes[i];
        var r = anode.radius;

        ctx.save();
        ctx.translate(anode.x, anode.y);

        // Amber plasma glow when charging/lit
        if (anode.charge > 0.02 || anode.lit) {
          var glowAlpha = Math.max(0.18, anode.charge * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 210, 125, ' + glowAlpha.toFixed(3) + ')';
          ctx.fill();
        }

        // Borosilicate glass envelope
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 32, 48, 0.72)';
        ctx.fill();
        ctx.strokeStyle = anode.scored ? '#ffd27d' : 'rgba(150, 200, 240, 0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glass specular highlight arc
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, -Math.PI * 0.8, -Math.PI * 0.25);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Internal helical electrode filament
        var coreR = 5 + anode.charge * 5 + Math.sin(elapsed * 5 + i) * 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fillStyle = anode.charge > 0.15 ? '#ffd27d' : '#53687e';
        ctx.fill();

        // Charge progress arc
        if (anode.charge > 0.01) {
          ctx.beginPath();
          ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * anode.charge);
          ctx.strokeStyle = anode.overheated ? '#6b7c93' : '#ffd27d';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Temperature indicator & thermal warning ring
        if (anode.temperature > 0.02 || anode.overheated) {
          var temp = Math.max(0, Math.min(1, anode.temperature));
          var isWarning = temp >= 0.72 || anode.overheated;
          var warnPulse = isWarning ? (0.55 + 0.45 * Math.sin(elapsed * 12)) : 1;

          ctx.beginPath();
          ctx.arc(0, 0, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * temp);
          ctx.strokeStyle = isWarning
            ? 'rgba(255, 92, 108, ' + warnPulse.toFixed(2) + ')'
            : 'rgba(255, 168, 76, 0.85)';
          ctx.lineWidth = isWarning ? 3 : 2;
          ctx.stroke();

          if (anode.overheated) {
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 92, 108, ' + (0.45 * warnPulse).toFixed(2) + ')';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        ctx.restore();
      }
    }

    function drawParticleRays(raySegments, rayParticles) {
      if (!raySegments || raySegments.length === 0) {
        return;
      }

      ctx.save();
      ctx.lineCap = 'round';

      // Draw each ray segment attenuated by its bounce intensity
      for (var i = 0; i < raySegments.length; i += 1) {
        var seg = raySegments[i];
        var intensity = typeof seg.intensity === 'number' ? seg.intensity : 1;

        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);

        // Outer cyan bloom
        ctx.strokeStyle = 'rgba(77, 212, 247, ' + (0.24 * intensity).toFixed(3) + ')';
        ctx.lineWidth = 12 * (0.55 + 0.45 * intensity);
        ctx.stroke();

        // Mid plasma
        ctx.strokeStyle = 'rgba(124, 232, 255, ' + (0.68 * intensity).toFixed(3) + ')';
        ctx.lineWidth = 4.5 * (0.6 + 0.4 * intensity);
        ctx.stroke();

        // Bright white-cyan core
        ctx.strokeStyle = 'rgba(232, 251, 255, ' + (0.95 * intensity).toFixed(3) + ')';
        ctx.lineWidth = 1.6 * (0.7 + 0.3 * intensity);
        ctx.stroke();

        // Subtle reflection flare at bumper bounce points
        if (seg.reflected) {
          ctx.beginPath();
          ctx.arc(seg.x2, seg.y2, 5.5 * intensity, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(232, 251, 255, ' + (0.75 * intensity).toFixed(3) + ')';
          ctx.fill();
        }
      }

      // Smooth path-following particles with glowing trails
      for (var j = 0; j < rayParticles.length; j += 1) {
        var p = rayParticles[j];
        var alpha = Math.max(0, Math.min(1, p.alpha || 1));

        // Glowing trail
        ctx.globalAlpha = alpha * 0.45;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#4dd4f7';
        ctx.fill();

        // Bright core
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }

      ctx.restore();
    }

    function drawPulses(pulses) {
      ctx.save();
      for (var i = 0; i < pulses.length; i += 1) {
        var p = pulses[i];
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd27d';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawTungstenCollimator(collimator) {
      var glowRadius = collimator.radius * (1.85 + Math.sin(collimator.pulse) * 0.12);

      ctx.beginPath();
      ctx.arc(collimator.x, collimator.y, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = colors.PLAYER_GLOW;
      ctx.fill();

      ctx.save();
      ctx.translate(collimator.x, collimator.y);
      ctx.rotate(collimator.angle);

      // Tungsten housing body
      ctx.fillStyle = '#1b2430';
      ctx.strokeStyle = '#7389a1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, collimator.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Copper cooling collar
      ctx.beginPath();
      ctx.arc(0, 0, collimator.radius * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = '#c88349';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Tungsten-glow focusing nozzle & interactive narrowing jaws
      var ap = typeof collimator.aperture === 'number' ? collimator.aperture : 0.65;
      var jawGap = 2 + ap * 7;
      var heatGlow = 0.35 + (1 - ap) * 0.55;

      ctx.fillStyle = '#2a3748';
      ctx.strokeStyle = colors.PLAYER_RING;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(collimator.radius - 4, -9, 14, 18, 3);
      ctx.fill();
      ctx.stroke();

      // Adjustable tungsten collimator jaws
      ctx.fillStyle = '#4a5d73';
      ctx.fillRect(collimator.radius + 1, -jawGap - 3, 9, 3);
      ctx.fillRect(collimator.radius + 1, jawGap, 9, 3);

      // Tungsten-glow nozzle core
      ctx.beginPath();
      ctx.arc(collimator.radius + 6, 0, 3.5 + (1 - ap) * 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 210, 125, ' + heatGlow.toFixed(2) + ')';
      ctx.fill();

      // Center glowing filament core
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.PLAYER_CORE;
      ctx.fill();

      ctx.restore();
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

    function drawGuideBanner(guideText, stateName) {
      if (!guideText || stateName !== Game.STATES.PLAYING) {
        return;
      }
      ctx.save();
      ctx.font = '500 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      var textWidth = ctx.measureText(guideText).width;
      var boxW = Math.min(w - 40, textWidth + 36);
      var boxH = 34;
      var boxX = (w - boxW) / 2;
      var boxY = h - 48;

      ctx.fillStyle = 'rgba(10, 14, 20, 0.78)';
      ctx.strokeStyle = 'rgba(77, 212, 247, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e8f1f8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(guideText, w / 2, boxY + boxH / 2);
      ctx.restore();
    }

    function render(snapshot) {
      canvasManager.beginFrame();
      drawBackground(snapshot.state);
      drawBumperWalls(snapshot.bumpers);
      drawTargetApertures(snapshot.apertures, snapshot.elapsed);
      drawParticleRays(snapshot.raySegments, snapshot.rayParticles);
      drawPulses(snapshot.pulses);
      drawGlassAnodes(snapshot.anodes, snapshot.elapsed);
      drawTungstenCollimator(snapshot.collimator);
      drawGuideBanner(snapshot.guideText, snapshot.state);
      drawWatermark(snapshot.state);
    }

    return {
      render: render
    };
  }

  Game.createRenderer = createRenderer;
})(window.Game = window.Game || {});
