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
    var canvasManager = Game.createCanvasManager(elements.canvas, elements.stageWrapper, config);
    var renderer = Game.createRenderer(canvasManager, config);

    var player = Game.entities.createPlayer(config);
    var nodes = [];
    var pulses = [];
    var score = 0;
    var elapsed = 0;
    var lastHudSecond = -1;
    var lastHudScore = -1;
    var destroyed = false;

    function resetWorld() {
      player = Game.entities.createPlayer(config);
      nodes = [];
      pulses = [];
      score = 0;
      elapsed = 0;
      lastHudSecond = -1;
      lastHudScore = -1;

      for (var i = 0; i < config.NODES.TARGET_COUNT; i += 1) {
        nodes.push(Game.entities.createNode(config, player));
      }
      syncHud(true);
    }

    function syncHud(force) {
      var currentSec = Math.floor(elapsed);
      if (force || score !== lastHudScore) {
        elements.hudScore.textContent = String(score);
        lastHudScore = score;
      }
      if (force || currentSec !== lastHudSecond) {
        elements.hudTime.textContent = formatTime(elapsed);
        lastHudSecond = currentSec;
      }
    }

    function syncOverlays(currentState) {
      elements.overlayMenu.classList.toggle('hidden', currentState !== STATES.MENU);
      elements.overlayPaused.classList.toggle('hidden', currentState !== STATES.PAUSED);
      elements.hud.classList.toggle('hidden', currentState === STATES.MENU);
    }

    function handleKeyPress(code, event) {
      var target = event && event.target;
      var isButton = Boolean(target && target.tagName === 'BUTTON');

      if (code === 'KeyP' || code === 'Escape') {
        if (state.is(STATES.PLAYING)) {
          pauseGame();
        } else if (state.is(STATES.PAUSED)) {
          resumeGame();
        }
      } else if (code === 'KeyR' && !state.is(STATES.MENU)) {
        restartGame();
      } else if (!isButton && (code === 'Enter' || code === 'Space') && state.is(STATES.MENU)) {
        startGame();
      }
    }

    var input = Game.createInputManager(canvasManager, {
      onKeyPress: handleKeyPress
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

    function updateSimulation(dt) {
      var w = config.WORLD_WIDTH;
      var h = config.WORLD_HEIGHT;
      var move = input.getMoveVector();

      // Move player via keyboard vector or smooth pointer follow
      if (move.active) {
        var targetVx = move.x * config.PLAYER.SPEED;
        var targetVy = move.y * config.PLAYER.SPEED;
        var blend = Math.min(1, config.PLAYER.ACCEL * dt);
        player.vx += (targetVx - player.vx) * blend;
        player.vy += (targetVy - player.vy) * blend;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
      } else if (input.pointer.active) {
        var dx = input.pointer.x - player.x;
        var dy = input.pointer.y - player.y;
        var follow = Math.min(1, config.PLAYER.POINTER_FOLLOW * dt);
        player.vx = (dx * follow) / dt;
        player.vy = (dy * follow) / dt;
        player.x += dx * follow;
        player.y += dy * follow;
      } else {
        var damp = Math.max(0, 1 - 10 * dt);
        player.vx *= damp;
        player.vy *= damp;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
      }

      // Clamp player to world bounds
      var pad = player.radius + 6;
      player.x = Math.max(pad, Math.min(w - pad, player.x));
      player.y = Math.max(pad, Math.min(h - pad, player.y));

      player.angle += dt * 0.9;
      player.pulse += dt * 4.2;

      // Update drifting nodes & handle collection
      for (var i = 0; i < nodes.length; i += 1) {
        var node = nodes[i];
        node.x += node.vx * dt;
        node.y += node.vy * dt;

        if (node.x - node.radius < 0) {
          node.x = node.radius;
          node.vx = Math.abs(node.vx);
        } else if (node.x + node.radius > w) {
          node.x = w - node.radius;
          node.vx = -Math.abs(node.vx);
        }

        if (node.y - node.radius < 0) {
          node.y = node.radius;
          node.vy = Math.abs(node.vy);
        } else if (node.y + node.radius > h) {
          node.y = h - node.radius;
          node.vy = -Math.abs(node.vy);
        }

        if (state.is(STATES.PLAYING)) {
          var dist = Math.hypot(node.x - player.x, node.y - player.y);
          if (dist <= player.radius + node.radius + 4) {
            score += config.NODES.SCORE_VALUE;
            pulses.push(Game.entities.createPulseRing(node.x, node.y, node.radius));
            nodes[i] = Game.entities.createNode(config, player);
          }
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
        updateSimulation(dt);
        syncHud(false);
      } else if (state.is(STATES.MENU)) {
        // Gentle idle background motion while on menu screen
        elapsed += dt * 0.6;
        player.angle += dt * 0.35;
        player.pulse += dt * 2.4;
        for (var i = 0; i < nodes.length; i += 1) {
          var node = nodes[i];
          node.x += node.vx * dt * 0.55;
          node.y += node.vy * dt * 0.55;
          if (node.x - node.radius < 0) {
            node.x = node.radius;
            node.vx = Math.abs(node.vx);
          } else if (node.x + node.radius > config.WORLD_WIDTH) {
            node.x = config.WORLD_WIDTH - node.radius;
            node.vx = -Math.abs(node.vx);
          }
          if (node.y - node.radius < 0) {
            node.y = node.radius;
            node.vy = Math.abs(node.vy);
          } else if (node.y + node.radius > config.WORLD_HEIGHT) {
            node.y = config.WORLD_HEIGHT - node.radius;
            node.vy = -Math.abs(node.vy);
          }
        }
      }
    }

    function render() {
      renderer.render({
        state: state.get(),
        player: player,
        nodes: nodes,
        pulses: pulses,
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
      resetWorld();
      input.clear();
      loop.resetTimer();
      state.set(STATES.PLAYING);
      canvasManager.canvas.focus({ preventScroll: true });
    }

    function pauseGame() {
      if (state.is(STATES.PLAYING)) {
        input.clear();
        state.set(STATES.PAUSED);
      }
    }

    function resumeGame() {
      if (state.is(STATES.PAUSED)) {
        input.clear();
        loop.resetTimer();
        state.set(STATES.PLAYING);
        canvasManager.canvas.focus({ preventScroll: true });
      }
    }

    function restartGame() {
      startGame();
    }

    function returnToMenu() {
      resetWorld();
      input.clear();
      loop.resetTimer();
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
    function onPauseClick() { pauseGame(); }
    function onResumeClick() { resumeGame(); }
    function onRestartClick() { restartGame(); }
    function onMenuClick() { returnToMenu(); }
    function onReloadClick() { window.location.reload(); }

    elements.btnStart.addEventListener('click', onStartClick);
    elements.btnPause.addEventListener('click', onPauseClick);
    elements.btnResume.addEventListener('click', onResumeClick);
    elements.btnRestart.addEventListener('click', onRestartClick);
    elements.btnMenu.addEventListener('click', onMenuClick);
    elements.btnReload.addEventListener('click', onReloadClick);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    var unsubscribeState = state.onChange(syncOverlays);

    function start() {
      resetWorld();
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
      input.destroy();
      canvasManager.destroy();
      elements.btnStart.removeEventListener('click', onStartClick);
      elements.btnPause.removeEventListener('click', onPauseClick);
      elements.btnResume.removeEventListener('click', onResumeClick);
      elements.btnRestart.removeEventListener('click', onRestartClick);
      elements.btnMenu.removeEventListener('click', onMenuClick);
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
