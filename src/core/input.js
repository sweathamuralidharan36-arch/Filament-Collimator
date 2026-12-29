(function (Game) {
  'use strict';

  var PREVENT_DEFAULT_KEYS = {
    ArrowUp: true,
    ArrowDown: true,
    ArrowLeft: true,
    ArrowRight: true,
    Space: true
  };

  /**
   * Unified keyboard and pointer (mouse/touch/pen) input handler.
   * Normalizes diagonal keyboard vectors and converts pointer coordinates
   * into logical world space via the canvas manager.
   */
  function createInputManager(canvasManager, options) {
    var canvas = canvasManager.canvas;
    var callbacks = options || {};

    var keys = Object.create(null);
    var pointer = {
      active: false,
      isDown: false,
      x: canvasManager.worldWidth / 2,
      y: canvasManager.worldHeight / 2
    };

    function onKeyDown(event) {
      var code = event.code;
      if (PREVENT_DEFAULT_KEYS[code]) {
        event.preventDefault();
      }

      var wasDown = Boolean(keys[code]);
      keys[code] = true;

      if (!wasDown && typeof callbacks.onKeyPress === 'function') {
        callbacks.onKeyPress(code, event);
      }
    }

    function onKeyUp(event) {
      keys[event.code] = false;
    }

    function onPointerDown(event) {
      var pos = canvasManager.screenToWorld(event.clientX, event.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.isDown = true;
      pointer.active = true;
      if (typeof canvas.setPointerCapture === 'function') {
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch (_err) {
          // Ignore if pointer cannot be captured
        }
      }
    }

    function onPointerMove(event) {
      var pos = canvasManager.screenToWorld(event.clientX, event.clientY);
      pointer.x = pos.x;
      pointer.y = pos.y;
      if (event.pointerType === 'mouse' || pointer.isDown) {
        pointer.active = true;
      }
    }

    function onPointerUp(event) {
      pointer.isDown = false;
      if (typeof canvas.releasePointerCapture === 'function') {
        try {
          if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch (_err) {
          // Ignore release errors
        }
      }
      if (event.pointerType !== 'mouse') {
        pointer.active = false;
      }
    }

    function onPointerLeave() {
      if (!pointer.isDown) {
        pointer.active = false;
      }
    }

    function clearKeys() {
      var prop;
      for (prop in keys) {
        if (Object.prototype.hasOwnProperty.call(keys, prop)) {
          keys[prop] = false;
        }
      }
      pointer.isDown = false;
      pointer.active = false;
    }

    function isDown(code) {
      return Boolean(keys[code]);
    }

    function getMoveVector() {
      var x = 0;
      var y = 0;
      if (keys.ArrowLeft || keys.KeyA) x -= 1;
      if (keys.ArrowRight || keys.KeyD) x += 1;
      if (keys.ArrowUp || keys.KeyW) y -= 1;
      if (keys.ArrowDown || keys.KeyS) y += 1;

      if (x !== 0 || y !== 0) {
        var len = Math.hypot(x, y);
        return { x: x / len, y: y / len, active: true };
      }
      return { x: 0, y: 0, active: false };
    }

    function onWheel(event) {
      if (typeof callbacks.onWheel === 'function') {
        event.preventDefault();
        callbacks.onWheel(event.deltaY, event);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);

    function destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    }

    return {
      pointer: pointer,
      isDown: isDown,
      getMoveVector: getMoveVector,
      clear: clearKeys,
      destroy: destroy
    };
  }

  Game.createInputManager = createInputManager;
})(window.Game = window.Game || {});
