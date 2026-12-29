(function (Game) {
  'use strict';

  function formatTime(seconds) {
    var total = Math.max(0, Math.floor(seconds));
    var mins = Math.floor(total / 60);
    var secs = total % 60;
    return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  /**
   * Main game engine tying together state, input, simulation loop,
   * renderer, and UI overlays.
   */
  function createGameEngine(elements, config) {
    var STATES = Game.STATES;
    var state = Game.createStateManager(STATES.MENU);
    var audio = Game.createAudioManager();
    var canvasManager = Game.createCanvasManager(elements.canvas, elements.stageWrapper, config);
    var renderer = Game.createRenderer(canvasManager, config);

    var levels = config.LEVELS && config.LEVELS.length > 0
      ? config.LEVELS
      : [{ id: 1, name: 'Sector 01: Calibration Bay', description: '', nodeCount: config.NODES.TARGET_COUNT, driftSpeed: config.NODES.DRIFT_SPEED, scoreValue: config.NODES.SCORE_VALUE }];
    var selectedLevelIndex = 0;
    var menuView = 'main'; // 'main' | 'levels' | 'instructions'
    var PROGRESS_KEY = 'filament_collimator_progress';
    var progress = { unlockedIndex: 1, completed: {} };

    try {
      var saved = window.localStorage.getItem(PROGRESS_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        if (parsed && typeof parsed.unlockedIndex === 'number') {
          progress.unlockedIndex = Math.max(1, parsed.unlockedIndex);
        }
        if (parsed && parsed.completed && typeof parsed.completed === 'object') {
          progress.completed = parsed.completed;
        }
      }
    } catch (_err) {
      // Ignore storage errors
    }

    function saveProgress() {
      try {
        window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
      } catch (_err) {
        // Ignore storage errors
      }
    }

    var collimator = Game.entities.createCollimator(220, 360, 0, config);
    var bumpers = [];
    var apertures = [];
    var anodes = [];
    var raySegments = [];
    var rayParticles = [];
    var pulses = [];
    var activeBumper = null;
    var activeDrag = null; // { type: 'bumper-move' | 'bumper-rotate' | 'aperture-move' | 'collimator-move', target }
    var selectedBumperIndex = 0;
    var wasPointerDown = false;
    var score = 0;
    var elapsed = 0;
    var lastHudSecond = -1;
    var lastHudScore = -1;
    var destroyed = false;

    function getActiveLevel() {
      return levels[selectedLevelIndex] || levels[0];
    }

    function resetWorld() {
      var level = getActiveLevel();
      var colCfg = level.collimator || { x: 220, y: 360, angle: 0 };
      collimator = Game.entities.createCollimator(colCfg.x, colCfg.y, colCfg.angle, config);
      bumpers = (level.bumpers || []).map(function (b) {
        return Game.entities.createBumperWall(b.x1, b.y1, b.x2, b.y2, b.oscillate);
      });
      apertures = (level.apertures || []).map(function (a) {
        return Game.entities.createTargetAperture(a.x, a.y, a.radius, a.angle);
      });
      anodes = (level.anodes || []).map(function (n) {
        return Game.entities.createGlassAnode(n.x, n.y, n.radius);
      });
      raySegments = [];
      rayParticles = [];
      pulses = [];
      score = 0;
      elapsed = 0;
      lastHudSecond = -1;
      lastHudScore = -1;

      elements.hudLevel.textContent = (level.id < 10 ? '0' : '') + level.id;
      elements.menuLevelBadge.textContent = level.name;
      traceParticleRays(0);
      syncHud(true);
    }

    function syncHud(force) {
      var level = getActiveLevel();
      var displayTime = level.timeLimit ? Math.max(0, level.timeLimit - elapsed) : elapsed;
      var currentSec = Math.floor(displayTime);
      if (force || score !== lastHudScore) {
        elements.hudScore.textContent = String(score);
        lastHudScore = score;
      }
      if (force || currentSec !== lastHudSecond) {
        elements.hudTime.textContent = formatTime(displayTime);
        lastHudSecond = currentSec;
      }

      elements.hudParticles.textContent = String(rayParticles.length);

      var scoredCount = 0;
      var maxTemp = 0;
      for (var i = 0; i < anodes.length; i += 1) {
        if (anodes[i].scored) {
          scoredCount += 1;
        }
        if (anodes[i].temperature > maxTemp) {
          maxTemp = anodes[i].temperature;
        }
      }
      elements.hudTargets.textContent = scoredCount + '/' + anodes.length;
      var tempPct = Math.round(maxTemp * 100);
      elements.hudTemp.textContent = tempPct + '%';
      elements.hudTempPill.classList.toggle('is-warning', maxTemp >= 0.72);
    }

    function syncOverlays(currentState) {
      var inMenu = currentState === STATES.MENU;
      elements.overlayMenu.classList.toggle('hidden', !inMenu || menuView !== 'main');
      elements.overlayLevels.classList.toggle('hidden', !inMenu || menuView !== 'levels');
      elements.overlayInstructions.classList.toggle('hidden', !inMenu || menuView !== 'instructions');
      elements.overlayPaused.classList.toggle('hidden', currentState !== STATES.PAUSED);
      elements.overlayComplete.classList.toggle('hidden', currentState !== STATES.COMPLETE);
      elements.overlayGameover.classList.toggle('hidden', currentState !== STATES.GAMEOVER);
      elements.hud.classList.toggle('hidden', inMenu || currentState === STATES.COMPLETE || currentState === STATES.GAMEOVER);
    }

    function syncSoundButtons(muted) {
      var label = muted ? 'Sound: Off' : 'Sound: On';
      var pressed = String(muted);
      elements.btnSoundMenu.textContent = label;
      elements.btnSoundMenu.setAttribute('aria-pressed', pressed);
      elements.btnSoundHud.textContent = label;
      elements.btnSoundHud.setAttribute('aria-pressed', pressed);
    }

    function syncMusicButtons(enabled) {
      var label = enabled ? 'Music: On' : 'Music: Off';
      var pressed = String(enabled);
      elements.btnMusicMenu.textContent = label;
      elements.btnMusicMenu.setAttribute('aria-pressed', pressed);
      elements.btnMusicHud.textContent = label;
      elements.btnMusicHud.setAttribute('aria-pressed', pressed);
    }

    function renderLevelList() {
      var list = elements.levelList;
      list.innerHTML = '';
      for (var i = 0; i < levels.length; i += 1) {
        (function (index) {
          var lvl = levels[index];
          var isUnlocked = index <= progress.unlockedIndex;
          var bestScore = progress.completed[String(lvl.id)];
          var isCompleted = typeof bestScore === 'number';

          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'level-card'
            + (index === selectedLevelIndex ? ' is-selected' : '')
            + (!isUnlocked ? ' is-locked' : '');
          btn.disabled = !isUnlocked;
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(index === selectedLevelIndex));

          var headerEl = document.createElement('div');
          headerEl.className = 'level-card-header';

          var titleEl = document.createElement('span');
          titleEl.className = 'level-card-title';
          titleEl.textContent = lvl.name;

          var statusEl = document.createElement('span');
          statusEl.className = 'level-status' + (isCompleted ? ' is-completed' : '');
          if (!isUnlocked) {
            statusEl.textContent = 'Locked';
          } else if (isCompleted) {
            statusEl.textContent = 'Replay · Best ' + bestScore;
          } else {
            statusEl.textContent = 'Unlocked';
          }

          headerEl.appendChild(titleEl);
          headerEl.appendChild(statusEl);

          var descEl = document.createElement('span');
          descEl.className = 'level-card-desc';
          descEl.textContent = lvl.description;

          btn.appendChild(headerEl);
          btn.appendChild(descEl);
          btn.addEventListener('click', function () {
            if (!isUnlocked) {
              return;
            }
            selectedLevelIndex = index;
            audio.playClick();
            resetWorld();
            renderLevelList();
            setMenuView('main');
          });
          list.appendChild(btn);
        })(i);
      }
    }

    function setMenuView(view) {
      menuView = view;
      syncOverlays(state.get());
    }

    function handleKeyPress(code, event) {
      var target = event && event.target;
      var isButton = Boolean(target && target.tagName === 'BUTTON');

      if (code === 'Tab' && state.is(STATES.PLAYING) && bumpers.length > 0) {
        if (event) {
          event.preventDefault();
        }
        selectedBumperIndex = (selectedBumperIndex + 1) % bumpers.length;
        audio.playClick();
        return;
      }

      if (code === 'KeyM') {
        audio.toggleMute();
        return;
      }

      if (code === 'Escape' && state.is(STATES.MENU) && menuView !== 'main') {
        audio.playClick();
        setMenuView('main');
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (state.is(STATES.PLAYING)) {
          pauseGame();
        } else if (state.is(STATES.PAUSED)) {
          resumeGame();
        }
      } else if (code === 'KeyR' && !state.is(STATES.MENU)) {
        restartGame();
      } else if (!isButton && (code === 'Enter' || code === 'Space') && state.is(STATES.MENU) && menuView === 'main') {
        startGame();
      }
    }

    var input = Game.createInputManager(canvasManager, {
      onKeyPress: handleKeyPress,
      onWheel: function (deltaY) {
        if (state.is(STATES.PLAYING)) {
          var step = deltaY > 0 ? 0.08 : -0.08;
          collimator.aperture = Math.max(0.05, Math.min(1, collimator.aperture + step));
        }
      }
    });

    function showFatalError(err) {
      var message = err && err.message ? err.message : String(err);
      console.error('[Filament Collimator]', err);
      elements.errorMessage.textContent = message;
      elements.overlayMenu.classList.add('hidden');
      elements.overlayPaused.classList.add('hidden');
      elements.hud.classList.add('hidden');
      elements.overlayError.classList.remove('hidden');
    }

    function intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2) {
      var sx = x2 - x1;
      var sy = y2 - y1;
      var denom = dx * sy - dy * sx;
      if (Math.abs(denom) < 1e-6) {
        return null;
      }
      var qpx = x1 - ox;
      var qpy = y1 - oy;
      var t = (qpx * sy - qpy * sx) / denom;
      var u = (qpx * dy - qpy * dx) / denom;
      if (t > 0.5 && u >= 0 && u <= 1) {
        return { t: t, x: ox + dx * t, y: oy + dy * t };
      }
      return null;
    }

    function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
      var fx = ox - cx;
      var fy = oy - cy;
      var b = 2 * (fx * dx + fy * dy);
      var c = fx * fx + fy * fy - r * r;
      var disc = b * b - 4 * c;
      if (disc < 0) {
        return null;
      }
      var sqrtDisc = Math.sqrt(disc);
      var t1 = (-b - sqrtDisc) / 2;
      if (t1 > 0.5) {
        return { t: t1, x: ox + dx * t1, y: oy + dy * t1 };
      }
      return null;
    }

    function pointToSegmentDist(px, py, x1, y1, x2, y2) {
      var vx = x2 - x1;
      var vy = y2 - y1;
      var lenSq = vx * vx + vy * vy;
      if (lenSq <= 1e-6) {
        return Math.hypot(px - x1, py - y1);
      }
      var t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
      return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
    }

    function resolveCircleSegment(circle, x1, y1, x2, y2, thickness) {
      var vx = x2 - x1;
      var vy = y2 - y1;
      var lenSq = vx * vx + vy * vy;
      if (lenSq <= 1e-6) {
        return;
      }
      var t = Math.max(0, Math.min(1, ((circle.x - x1) * vx + (circle.y - y1) * vy) / lenSq));
      var cx = x1 + t * vx;
      var cy = y1 + t * vy;
      var dx = circle.x - cx;
      var dy = circle.y - cy;
      var dist = Math.hypot(dx, dy);
      var minDist = circle.radius + (thickness || 6);
      if (dist < minDist && dist > 1e-6) {
        var nx = dx / dist;
        var ny = dy / dist;
        var overlap = minDist - dist;
        circle.x += nx * overlap;
        circle.y += ny * overlap;
        var vn = circle.vx * nx + circle.vy * ny;
        if (vn < 0) {
          circle.vx -= vn * nx;
          circle.vy -= vn * ny;
        }
      }
    }

    function resolveCircleCircle(circle, cx, cy, r) {
      var dx = circle.x - cx;
      var dy = circle.y - cy;
      var dist = Math.hypot(dx, dy);
      var minDist = circle.radius + r + 2;
      if (dist < minDist && dist > 1e-6) {
        var nx = dx / dist;
        var ny = dy / dist;
        var overlap = minDist - dist;
        circle.x += nx * overlap;
        circle.y += ny * overlap;
        var vn = circle.vx * nx + circle.vy * ny;
        if (vn < 0) {
          circle.vx -= vn * nx;
          circle.vy -= vn * ny;
        }
      }
    }

    function traceSingleRay(ox, oy, dx, dy, rayIndex) {
      var w = config.WORLD_WIDTH;
      var h = config.WORLD_HEIGHT;
      var maxBounces = (config.RAY && config.RAY.MAX_BOUNCES) || 6;
      var maxLen = (config.RAY && config.RAY.MAX_LENGTH) || 1800;
      var intensity = 1;
      var totalLength = 0;
      var segments = [];

      for (var bounce = 0; bounce <= maxBounces; bounce += 1) {
        var bestT = maxLen;
        var hitType = 'none';
        var hitBumper = null;
        var hitAnode = null;
        var hitX = ox + dx * maxLen;
        var hitY = oy + dy * maxLen;

        if (dx > 1e-6) {
          var txMax = (w - ox) / dx;
          if (txMax > 0.5 && txMax < bestT) { bestT = txMax; hitX = w; hitY = oy + dy * txMax; hitType = 'wall'; }
        } else if (dx < -1e-6) {
          var txMin = (0 - ox) / dx;
          if (txMin > 0.5 && txMin < bestT) { bestT = txMin; hitX = 0; hitY = oy + dy * txMin; hitType = 'wall'; }
        }
        if (dy > 1e-6) {
          var tyMax = (h - oy) / dy;
          if (tyMax > 0.5 && tyMax < bestT) { bestT = tyMax; hitX = ox + dx * tyMax; hitY = h; hitType = 'wall'; }
        } else if (dy < -1e-6) {
          var tyMin = (0 - oy) / dy;
          if (tyMin > 0.5 && tyMin < bestT) { bestT = tyMin; hitX = ox + dx * tyMin; hitY = 0; hitType = 'wall'; }
        }

        for (var i = 0; i < bumpers.length; i += 1) {
          var b = bumpers[i];
          var bHit = intersectRaySegment(ox, oy, dx, dy, b.x1, b.y1, b.x2, b.y2);
          if (bHit && bHit.t < bestT) {
            bestT = bHit.t;
            hitX = bHit.x;
            hitY = bHit.y;
            hitType = 'bumper';
            hitBumper = b;
            hitAnode = null;
          }
        }

        for (var j = 0; j < anodes.length; j += 1) {
          var anode = anodes[j];
          var aHit = intersectRayCircle(ox, oy, dx, dy, anode.x, anode.y, anode.radius);
          if (aHit && aHit.t < bestT) {
            bestT = aHit.t;
            hitX = aHit.x;
            hitY = aHit.y;
            hitType = 'anode';
            hitAnode = anode;
            hitBumper = null;
          }
        }

        var segLen = Math.hypot(hitX - ox, hitY - oy);
        var seg = {
          rayIndex: rayIndex,
          x1: ox,
          y1: oy,
          x2: hitX,
          y2: hitY,
          length: segLen,
          intensity: intensity,
          reflected: hitType === 'bumper'
        };
        segments.push(seg);
        raySegments.push(seg);
        totalLength += segLen;

        for (var k = 0; k < apertures.length; k += 1) {
          var ap = apertures[k];
          if (pointToSegmentDist(ap.x, ap.y, ox, oy, hitX, hitY) <= ap.radius * 0.72) {
            ap.energized = true;
          }
        }

        if (hitType === 'bumper' && hitBumper) {
          hitBumper.flash = Math.max(hitBumper.flash, intensity);
          var nx = hitBumper.nx;
          var ny = hitBumper.ny;
          var dot = dx * nx + dy * ny;
          if (dot > 0) {
            nx = -nx;
            ny = -ny;
            dot = -dot;
          }
          dx = dx - 2 * dot * nx;
          dy = dy - 2 * dot * ny;
          var len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;
          ox = hitX + dx * 1.5;
          oy = hitY + dy * 1.5;
          intensity *= 0.86;
        } else if (hitType === 'anode' && hitAnode) {
          hitAnode.lit = true;
          hitAnode.hitIntensity = Math.max(hitAnode.hitIntensity || 0, intensity);
          break;
        } else {
          break;
        }
      }

      return { segments: segments, totalLength: totalLength };
    }

    function traceParticleRays(dt) {
      var offsets = (config.RAY && config.RAY.PARALLEL_OFFSETS) || [-9, 0, 9];
      raySegments = [];
      for (var a = 0; a < apertures.length; a += 1) {
        apertures[a].energized = false;
      }
      for (var n = 0; n < anodes.length; n += 1) {
        anodes[n].lit = false;
        anodes[n].hitIntensity = 0;
      }

      var dx = Math.cos(collimator.angle);
      var dy = Math.sin(collimator.angle);
      var perpX = -dy;
      var perpY = dx;
      var baseOx = collimator.x + dx * (collimator.radius + 6);
      var baseOy = collimator.y + dy * (collimator.radius + 6);
      var apertureScale = typeof collimator.aperture === 'number' ? collimator.aperture : 0.65;
      var concentration = 1 + (1 - apertureScale) * 0.55;

      var rayPaths = [];
      for (var r = 0; r < offsets.length; r += 1) {
        var off = offsets[r] * apertureScale;
        var ox = baseOx + perpX * off;
        var oy = baseOy + perpY * off;
        var path = traceSingleRay(ox, oy, dx, dy, r);
        for (var s = 0; s < path.segments.length; s += 1) {
          path.segments[s].intensity = Math.min(1.35, path.segments[s].intensity * concentration);
        }
        rayPaths.push(path);
      }

      // Consistent-speed, consistent-direction particles along each parallel ray
      if (dt > 0) {
        var pSpeed = (config.RAY && config.RAY.PARTICLE_SPEED) || 520;
        if (rayParticles.length < offsets.length * 24 && Math.random() < 0.9) {
          for (var rIdx = 0; rIdx < rayPaths.length; rIdx += 1) {
            if (rayPaths[rIdx].totalLength > 10) {
              rayParticles.push({
                rayIndex: rIdx,
                dist: 0,
                speed: pSpeed,
                x: rayPaths[rIdx].segments[0].x1,
                y: rayPaths[rIdx].segments[0].y1,
                alpha: 1,
                hitApertures: {}
              });
            }
          }
        }

        for (var pIdx = rayParticles.length - 1; pIdx >= 0; pIdx -= 1) {
          var rp = rayParticles[pIdx];
          var path = rayPaths[rp.rayIndex];
          if (!path || path.totalLength <= 10) {
            rayParticles.splice(pIdx, 1);
            continue;
          }
          rp.dist += rp.speed * dt;
          if (rp.dist >= path.totalLength) {
            rayParticles.splice(pIdx, 1);
            continue;
          }

          var remaining = rp.dist;
          for (var s = 0; s < path.segments.length; s += 1) {
            var seg = path.segments[s];
            if (remaining <= seg.length || s === path.segments.length - 1) {
              var frac = seg.length > 0 ? Math.min(1, remaining / seg.length) : 0;
              rp.x = seg.x1 + (seg.x2 - seg.x1) * frac;
              rp.y = seg.y1 + (seg.y2 - seg.y1) * frac;
              rp.alpha = seg.intensity;

              // Detect correctly aligned particles passing through glowing target openings
              if (state.is(STATES.PLAYING)) {
                for (var apIdx = 0; apIdx < apertures.length; apIdx += 1) {
                  var targetAp = apertures[apIdx];
                  if (!rp.hitApertures[apIdx] && Math.hypot(rp.x - targetAp.x, rp.y - targetAp.y) <= targetAp.radius * 0.65) {
                    rp.hitApertures[apIdx] = true;
                    targetAp.alignedCount += 1;
                    targetAp.flash = 1;
                    score += 5;
                    if (targetAp.alignedCount === 1 || targetAp.alignedCount % 10 === 0) {
                      audio.playCollect();
                      pulses.push(Game.entities.createPulseRing(targetAp.x, targetAp.y, targetAp.radius * 0.7));
                    }
                  }
                }
              }
              break;
            }
            remaining -= seg.length;
          }
        }
      }
    }

    function setBumperAngle(bumper, angle) {
      var half = bumper.length / 2;
      var cos = Math.cos(angle);
      var sin = Math.sin(angle);
      bumper.angle = angle;
      bumper.x1 = bumper.cx - cos * half;
      bumper.y1 = bumper.cy - sin * half;
      bumper.x2 = bumper.cx + cos * half;
      bumper.y2 = bumper.cy + sin * half;
      bumper.nx = -sin;
      bumper.ny = cos;
    }

    function updateBumperAdjustment() {
      var px = input.pointer.x;
      var py = input.pointer.y;
      var isDown = input.pointer.isDown;
      var w = config.WORLD_WIDTH;
      var h = config.WORLD_HEIGHT;

      for (var i = 0; i < bumpers.length; i += 1) {
        bumpers[i].hovered = input.pointer.active && pointToSegmentDist(px, py, bumpers[i].x1, bumpers[i].y1, bumpers[i].x2, bumpers[i].y2) <= 22;
      }

      if (isDown && !wasPointerDown) {
        activeDrag = null;
        // 1. Check bumper walls (center = reposition, ends = rotate)
        for (var j = 0; j < bumpers.length; j += 1) {
          if (bumpers[j].hovered) {
            selectedBumperIndex = j;
            activeBumper = bumpers[j];
            activeBumper.dragging = true;
            var centerDist = Math.hypot(px - activeBumper.cx, py - activeBumper.cy);
            activeDrag = {
              type: centerDist <= 18 ? 'bumper-move' : 'bumper-rotate',
              target: activeBumper
            };
            audio.playClick();
            break;
          }
        }
        // 2. Check target openings (reposition)
        if (!activeDrag) {
          for (var a = 0; a < apertures.length; a += 1) {
            if (Math.hypot(px - apertures[a].x, py - apertures[a].y) <= apertures[a].radius + 6) {
              activeDrag = { type: 'aperture-move', target: apertures[a] };
              audio.playClick();
              break;
            }
          }
        }
        // 3. Check collimator body (reposition)
        if (!activeDrag && Math.hypot(px - collimator.x, py - collimator.y) <= collimator.radius + 8) {
          activeDrag = { type: 'collimator-move', target: collimator };
          audio.playClick();
        }
      } else if (!isDown && activeDrag) {
        if (activeBumper) {
          activeBumper.dragging = false;
          activeBumper = null;
        }
        activeDrag = null;
      }

      if (activeDrag && isDown) {
        var tgt = activeDrag.target;
        if (activeDrag.type === 'bumper-move') {
          tgt.cx = Math.max(40, Math.min(w - 40, px));
          tgt.cy = Math.max(40, Math.min(h - 40, py));
          tgt.baseCx = tgt.cx;
          tgt.baseCy = tgt.cy;
          setBumperAngle(tgt, tgt.angle);
        } else if (activeDrag.type === 'bumper-rotate') {
          var dx = px - tgt.cx;
          var dy = py - tgt.cy;
          if (Math.hypot(dx, dy) > 8) {
            setBumperAngle(tgt, Math.atan2(dy, dx));
          }
        } else if (activeDrag.type === 'aperture-move') {
          tgt.x = Math.max(tgt.radius + 10, Math.min(w - tgt.radius - 10, px));
          tgt.y = Math.max(tgt.radius + 10, Math.min(h - tgt.radius - 10, py));
        } else if (activeDrag.type === 'collimator-move') {
          tgt.x = Math.max(tgt.radius + 10, Math.min(w - tgt.radius - 10, px));
          tgt.y = Math.max(tgt.radius + 10, Math.min(h - tgt.radius - 10, py));
        }
      }

      wasPointerDown = isDown;
    }

    function updateSimulation(dt) {
      var w = config.WORLD_WIDTH;
      var h = config.WORLD_HEIGHT;
      var move = input.getMoveVector();

      updateBumperAdjustment();

      // Move tungsten collimator via keyboard
      if (move.active) {
        var targetVx = move.x * config.PLAYER.SPEED;
        var targetVy = move.y * config.PLAYER.SPEED;
        var blend = Math.min(1, config.PLAYER.ACCEL * dt);
        collimator.vx += (targetVx - collimator.vx) * blend;
        collimator.vy += (targetVy - collimator.vy) * blend;
      } else {
        var damp = Math.max(0, 1 - 10 * dt);
        collimator.vx *= damp;
        collimator.vy *= damp;
      }

      collimator.x += collimator.vx * dt;
      collimator.y += collimator.vy * dt;

      var pad = collimator.radius + 10;
      collimator.x = Math.max(pad, Math.min(w - pad, collimator.x));
      collimator.y = Math.max(pad, Math.min(h - pad, collimator.y));

      // Resolve physical collisions against angled bumper walls & glass anodes
      for (var cb = 0; cb < bumpers.length; cb += 1) {
        resolveCircleSegment(collimator, bumpers[cb].x1, bumpers[cb].y1, bumpers[cb].x2, bumpers[cb].y2, 7);
      }
      for (var ca = 0; ca < anodes.length; ca += 1) {
        resolveCircleCircle(collimator, anodes[ca].x, anodes[ca].y, anodes[ca].radius);
      }

      // Aim collimator toward pointer when active (unless dragging a component)
      if (!activeDrag && input.pointer.active) {
        var aimDx = input.pointer.x - collimator.x;
        var aimDy = input.pointer.y - collimator.y;
        if (Math.hypot(aimDx, aimDy) > 6) {
          collimator.angle = Math.atan2(aimDy, aimDx);
        }
      } else if (move.active) {
        collimator.angle = Math.atan2(move.y, move.x);
      }

      // Interactive beam narrowing/widening via Q/E or [/]
      if (input.isDown('KeyQ') || input.isDown('BracketLeft')) {
        collimator.aperture = Math.max(0.05, collimator.aperture - dt * 0.9);
      }
      if (input.isDown('KeyE') || input.isDown('BracketRight')) {
        collimator.aperture = Math.min(1, collimator.aperture + dt * 0.9);
      }

      // Smooth keyboard rotation for collimator (Z/C) and selected bumper wall (J/L)
      if (input.isDown('KeyZ')) {
        collimator.angle -= dt * 2.2;
      }
      if (input.isDown('KeyC')) {
        collimator.angle += dt * 2.2;
      }
      if (bumpers.length > 0) {
        var selBumper = bumpers[selectedBumperIndex % bumpers.length];
        if (selBumper) {
          if (input.isDown('KeyJ')) {
            setBumperAngle(selBumper, selBumper.angle - dt * 2.0);
          }
          if (input.isDown('KeyL')) {
            setBumperAngle(selBumper, selBumper.angle + dt * 2.0);
          }
        }
      }

      collimator.pulse += dt * 4.5;

      // Decay bumper hit flashes & animate oscillating bumpers (moving particle paths)
      for (var b = 0; b < bumpers.length; b += 1) {
        var bmp = bumpers[b];
        if (bmp.flash > 0) {
          bmp.flash = Math.max(0, bmp.flash - dt * 4.5);
        }
        if (bmp.oscillate && !bmp.dragging) {
          var offset = Math.sin(elapsed * bmp.oscillate.speed) * bmp.oscillate.amp;
          if (bmp.oscillate.axis === 'x') {
            bmp.cx = bmp.baseCx + offset;
          } else {
            bmp.cy = bmp.baseCy + offset;
          }
          setBumperAngle(bmp, bmp.angle);
        }
      }

      traceParticleRays(dt);

      // Smoothly animate aperture glow & detection flash
      for (var a = 0; a < apertures.length; a += 1) {
        var ap = apertures[a];
        var targetGlow = ap.energized ? 1 : 0;
        ap.glow += (targetGlow - ap.glow) * Math.min(1, dt * 8);
        if (ap.flash > 0) {
          ap.flash = Math.max(0, ap.flash - dt * 5);
        }
      }

      // Charge glass anodes, manage thermal state & damage prevention
      var level = getActiveLevel();
      for (var n = 0; n < anodes.length; n += 1) {
        var anode = anodes[n];

        if (anode.overheated) {
          anode.cooldownTimer = Math.max(0, anode.cooldownTimer - dt);
          anode.temperature = Math.max(0, anode.temperature - dt * 0.36);
          anode.charge = Math.max(0, anode.charge - dt * 0.25);
          if (anode.cooldownTimer <= 0 && anode.temperature <= 0.15) {
            anode.overheated = false;
          }
          continue;
        }

        if (anode.lit) {
          var intensity = Math.max(0.45, anode.hitIntensity || 1);
          var chargeRate = 1.4 * intensity;
          anode.charge = Math.min(1, anode.charge + dt * chargeRate);
          var heatRate = level.heatRate || 0.26;
          anode.temperature = Math.min(1, anode.temperature + dt * heatRate * intensity);

          if (anode.charge >= 1 && !anode.scored) {
            anode.scored = true;
            score += level.scoreValue;
            audio.playCollect();
            pulses.push(Game.entities.createPulseRing(anode.x, anode.y, anode.radius));
          }

          // Damage prevention: thermal cutoff when temperature reaches 1.0
          if (anode.temperature >= 1) {
            anode.overheated = true;
            anode.cooldownTimer = 2.8;
            audio.playPause();
            pulses.push(Game.entities.createPulseRing(anode.x, anode.y, anode.radius * 1.2));
          }
        } else {
          anode.charge = Math.max(0, anode.charge - dt * 0.5);
          anode.temperature = Math.max(0, anode.temperature - dt * 0.22);
        }
      }

      // Check if all glass anodes in the sector are energized
      if (anodes.length > 0 && state.is(STATES.PLAYING)) {
        var allScored = true;
        for (var sc = 0; sc < anodes.length; sc += 1) {
          if (!anodes[sc].scored) {
            allScored = false;
            break;
          }
        }
        if (allScored) {
          completeLevel();
        }
      }

      // Update pulse effects
      for (var j = pulses.length - 1; j >= 0; j -= 1) {
        var p = pulses[j];
        p.radius += p.growth * dt;
        p.alpha -= dt * 1.9;
        if (p.alpha <= 0) {
          pulses.splice(j, 1);
        }
      }
    }

    function update(dt) {
      if (state.is(STATES.PLAYING)) {
        elapsed += dt;
        var activeLevel = getActiveLevel();
        if (activeLevel.timeLimit && elapsed >= activeLevel.timeLimit) {
          input.clear();
          audio.playPause();
          state.set(STATES.GAMEOVER);
          return;
        }
        updateSimulation(dt);
        syncHud(false);
      } else if (state.is(STATES.MENU)) {
        elapsed += dt * 0.6;
        collimator.pulse += dt * 2.4;
        collimator.angle = Math.sin(elapsed * 0.7) * 0.25;
        traceParticleRays(dt * 0.65);
      }
    }

    function render() {
      var level = getActiveLevel();
      renderer.render({
        state: state.get(),
        collimator: collimator,
        bumpers: bumpers,
        apertures: apertures,
        anodes: anodes,
        raySegments: raySegments,
        rayParticles: rayParticles,
        pulses: pulses,
        guideText: level.guide || '',
        elapsed: elapsed
      });
    }

    var loop = Game.createGameLoop({
      fixedDt: config.FIXED_DT,
      maxFrameDt: config.MAX_FRAME_DT,
      onUpdate: update,
      onRender: render,
      onError: showFatalError
    });

    function startGame() {
      menuView = 'main';
      resetWorld();
      input.clear();
      loop.resetTimer();
      audio.playStart();
      audio.updateMusicState();
      state.set(STATES.PLAYING);
      canvasManager.canvas.focus({ preventScroll: true });
    }

    function pauseGame() {
      if (state.is(STATES.PLAYING)) {
        input.clear();
        audio.playPause();
        state.set(STATES.PAUSED);
      }
    }

    function resumeGame() {
      if (state.is(STATES.PAUSED)) {
        input.clear();
        loop.resetTimer();
        audio.playClick();
        state.set(STATES.PLAYING);
        canvasManager.canvas.focus({ preventScroll: true });
      }
    }

    function restartGame() {
      startGame();
    }

    function completeLevel() {
      if (!state.is(STATES.PLAYING)) {
        return;
      }
      var level = getActiveLevel();
      var prevBest = progress.completed[String(level.id)] || 0;
      progress.completed[String(level.id)] = Math.max(prevBest, score);
      if (selectedLevelIndex >= progress.unlockedIndex && selectedLevelIndex < levels.length - 1) {
        progress.unlockedIndex = selectedLevelIndex + 1;
      }
      saveProgress();
      renderLevelList();
      input.clear();
      audio.playComplete();
      elements.completeLevelName.textContent = level.name;
      elements.completeScore.textContent = String(score);
      elements.completeTime.textContent = formatTime(elapsed);
      elements.btnNextLevel.classList.toggle('hidden', selectedLevelIndex >= levels.length - 1);
      state.set(STATES.COMPLETE);
    }

    function nextLevel() {
      if (selectedLevelIndex < levels.length - 1) {
        selectedLevelIndex += 1;
        renderLevelList();
      }
      startGame();
    }

    function returnToMenu() {
      menuView = 'main';
      resetWorld();
      input.clear();
      loop.resetTimer();
      audio.playClick();
      state.set(STATES.MENU);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        if (state.is(STATES.PLAYING)) {
          pauseGame();
        }
      } else {
        loop.resetTimer();
      }
    }

    function onStartClick() { startGame(); }
    function onLevelsClick() { audio.playClick(); renderLevelList(); setMenuView('levels'); }
    function onLevelsBackClick() { audio.playClick(); setMenuView('main'); }
    function onInstructionsClick() { audio.playClick(); setMenuView('instructions'); }
    function onInstructionsBackClick() { audio.playClick(); setMenuView('main'); }
    function onSoundClick() { audio.toggleMute(); }
    function onMusicClick() { audio.toggleMusic(); }
    function onPauseClick() { pauseGame(); }
    function onResumeClick() { resumeGame(); }
    function onRestartClick() { restartGame(); }
    function onMenuClick() { returnToMenu(); }
    function onNextLevelClick() { nextLevel(); }
    function onReplayClick() { restartGame(); }
    function onReloadClick() { window.location.reload(); }

    elements.btnStart.addEventListener('click', onStartClick);
    elements.btnLevels.addEventListener('click', onLevelsClick);
    elements.btnLevelsBack.addEventListener('click', onLevelsBackClick);
    elements.btnInstructions.addEventListener('click', onInstructionsClick);
    elements.btnInstructionsBack.addEventListener('click', onInstructionsBackClick);
    elements.btnSoundMenu.addEventListener('click', onSoundClick);
    elements.btnSoundHud.addEventListener('click', onSoundClick);
    elements.btnMusicMenu.addEventListener('click', onMusicClick);
    elements.btnMusicHud.addEventListener('click', onMusicClick);
    elements.btnPause.addEventListener('click', onPauseClick);
    elements.btnResume.addEventListener('click', onResumeClick);
    elements.btnRestart.addEventListener('click', onRestartClick);
    elements.btnMenu.addEventListener('click', onMenuClick);
    elements.btnNextLevel.addEventListener('click', onNextLevelClick);
    elements.btnReplay.addEventListener('click', onReplayClick);
    elements.btnCompleteMenu.addEventListener('click', onMenuClick);
    elements.btnRetry.addEventListener('click', onReplayClick);
    elements.btnGameoverMenu.addEventListener('click', onMenuClick);
    elements.btnReload.addEventListener('click', onReloadClick);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    var unsubscribeState = state.onChange(syncOverlays);
    var unsubscribeAudio = audio.onChange(syncSoundButtons);
    var unsubscribeMusic = audio.onMusicChange(syncMusicButtons);

    function start() {
      resetWorld();
      renderLevelList();
      syncSoundButtons(audio.isMuted());
      syncMusicButtons(audio.isMusicEnabled());
      syncOverlays(state.get());
      render();
      loop.start();
    }

    function destroy() {
      if (destroyed) {
        return;
      }
      destroyed = true;
      loop.stop();
      unsubscribeState();
      unsubscribeAudio();
      unsubscribeMusic();
      input.destroy();
      canvasManager.destroy();
      elements.btnStart.removeEventListener('click', onStartClick);
      elements.btnLevels.removeEventListener('click', onLevelsClick);
      elements.btnLevelsBack.removeEventListener('click', onLevelsBackClick);
      elements.btnInstructions.removeEventListener('click', onInstructionsClick);
      elements.btnInstructionsBack.removeEventListener('click', onInstructionsBackClick);
      elements.btnSoundMenu.removeEventListener('click', onSoundClick);
      elements.btnSoundHud.removeEventListener('click', onSoundClick);
      elements.btnMusicMenu.removeEventListener('click', onMusicClick);
      elements.btnMusicHud.removeEventListener('click', onMusicClick);
      elements.btnPause.removeEventListener('click', onPauseClick);
      elements.btnResume.removeEventListener('click', onResumeClick);
      elements.btnRestart.removeEventListener('click', onRestartClick);
      elements.btnMenu.removeEventListener('click', onMenuClick);
      elements.btnNextLevel.removeEventListener('click', onNextLevelClick);
      elements.btnReplay.removeEventListener('click', onReplayClick);
      elements.btnCompleteMenu.removeEventListener('click', onMenuClick);
      elements.btnRetry.removeEventListener('click', onReplayClick);
      elements.btnGameoverMenu.removeEventListener('click', onMenuClick);
      elements.btnReload.removeEventListener('click', onReloadClick);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }

    return {
      start: start,
      pause: pauseGame,
      resume: resumeGame,
      restart: restartGame,
      returnToMenu: returnToMenu,
      showFatalError: showFatalError,
      getState: state.get,
      destroy: destroy
    };
  }

  Game.createGameEngine = createGameEngine;
})(window.Game = window.Game || {});
