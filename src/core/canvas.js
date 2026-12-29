(function (Game) {
  'use strict';

  /**
   * Manages responsive aspect-locked Canvas sizing, DPR scaling,
   * and screen-to-world coordinate conversion.
   */
  function createCanvasManager(canvas, container, config) {
    if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
      throw new Error('A valid <canvas> element is required.');
    }

    var ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context is not supported by this browser.');
    }

    var worldWidth = config.WORLD_WIDTH;
    var worldHeight = config.WORLD_HEIGHT;
    var maxDpr = config.MAX_DPR || 2;
    var aspect = worldWidth / worldHeight;

    var scale = 1;
    var dpr = 1;
    var cssWidth = worldWidth;
    var cssHeight = worldHeight;
    var resizeObserver = null;

    function resize() {
      var rect = container.getBoundingClientRect();
      var availWidth = Math.max(1, Math.floor(rect.width));
      var availHeight = Math.max(1, Math.floor(rect.height));

      if (availWidth / availHeight > aspect) {
        cssHeight = availHeight;
        cssWidth = Math.floor(cssHeight * aspect);
      } else {
        cssWidth = availWidth;
        cssHeight = Math.floor(cssWidth / aspect);
      }

      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      var pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      var pixelHeight = Math.max(1, Math.round(cssHeight * dpr));

      canvas.style.width = cssWidth + 'px';
      canvas.style.height = cssHeight + 'px';

      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }

      scale = pixelWidth / worldWidth;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function beginFrame() {
      // Ensure transform stays exact even after any external context change
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function screenToWorld(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return { x: worldWidth / 2, y: worldHeight / 2 };
      }
      var nx = (clientX - rect.left) / rect.width;
      var ny = (clientY - rect.top) / rect.height;
      return {
        x: Math.max(0, Math.min(worldWidth, nx * worldWidth)),
        y: Math.max(0, Math.min(worldHeight, ny * worldHeight))
      };
    }

    function handleWindowResize() {
      resize();
    }

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(function () {
        resize();
      });
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', handleWindowResize, { passive: true });
    window.addEventListener('orientationchange', handleWindowResize, { passive: true });

    resize();

    function destroy() {
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
    }

    return {
      canvas: canvas,
      ctx: ctx,
      worldWidth: worldWidth,
      worldHeight: worldHeight,
      resize: resize,
      beginFrame: beginFrame,
      screenToWorld: screenToWorld,
      destroy: destroy
    };
  }

  Game.createCanvasManager = createCanvasManager;
})(window.Game = window.Game || {});
