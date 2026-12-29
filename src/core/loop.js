(function (Game) {
  'use strict';

  /**
   * Fixed-timestep requestAnimationFrame game loop with delta clamping
   * and an error boundary so runtime faults fail visibly instead of silently.
   */
  function createGameLoop(options) {
    var fixedDt = options.fixedDt || (1 / 60);
    var maxFrameDt = options.maxFrameDt || 0.1;
    var onUpdate = options.onUpdate;
    var onRender = options.onRender;
    var onError = options.onError;

    var rafId = 0;
    var running = false;
    var lastTime = 0;
    var accumulator = 0;

    function tick(now) {
      if (!running) {
        return;
      }

      try {
        if (lastTime === 0) {
          lastTime = now;
        }
        var rawDt = (now - lastTime) / 1000;
        lastTime = now;

        // Clamp negative or excessively large frame deltas (e.g. tab switch)
        var frameDt = Math.max(0, Math.min(maxFrameDt, rawDt));
        accumulator += frameDt;

        while (accumulator >= fixedDt) {
          onUpdate(fixedDt);
          accumulator -= fixedDt;
        }

        var alpha = accumulator / fixedDt;
        onRender(alpha);

        rafId = window.requestAnimationFrame(tick);
      } catch (err) {
        stop();
        if (typeof onError === 'function') {
          onError(err);
        } else {
          console.error('Game loop error:', err);
        }
      }
    }

    function start() {
      if (running) {
        return;
      }
      running = true;
      lastTime = 0;
      accumulator = 0;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function resetTimer() {
      lastTime = 0;
      accumulator = 0;
    }

    return {
      start: start,
      stop: stop,
      resetTimer: resetTimer,
      isRunning: function () { return running; }
    };
  }

  Game.createGameLoop = createGameLoop;
})(window.Game = window.Game || {});
