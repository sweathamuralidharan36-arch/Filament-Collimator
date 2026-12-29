(function (Game) {
  'use strict';

  var REQUIRED_IDS = {
    stageWrapper: '.stage-wrapper',
    canvas: '#game-canvas',
    hud: '#hud',
    hudLevel: '#hud-level',
    hudScore: '#hud-score',
    hudTime: '#hud-time',
    hudParticles: '#hud-particles',
    hudTargets: '#hud-targets',
    hudTemp: '#hud-temp',
    hudTempPill: '#hud-temp-pill',
    overlayMenu: '#overlay-menu',
    overlayLevels: '#overlay-levels',
    overlayInstructions: '#overlay-instructions',
    overlayPaused: '#overlay-paused',
    overlayComplete: '#overlay-complete',
    overlayGameover: '#overlay-gameover',
    overlayError: '#overlay-error',
    errorMessage: '#error-message',
    completeLevelName: '#complete-level-name',
    completeScore: '#complete-score',
    completeTime: '#complete-time',
    menuLevelBadge: '#menu-level-badge',
    levelList: '#level-list',
    btnStart: '#btn-start',
    btnLevels: '#btn-levels',
    btnLevelsBack: '#btn-levels-back',
    btnInstructions: '#btn-instructions',
    btnInstructionsBack: '#btn-instructions-back',
    btnSoundMenu: '#btn-sound-menu',
    btnSoundHud: '#btn-sound-hud',
    btnMusicMenu: '#btn-music-menu',
    btnMusicHud: '#btn-music-hud',
    btnPause: '#btn-pause',
    btnResume: '#btn-resume',
    btnRestart: '#btn-restart',
    btnMenu: '#btn-menu',
    btnNextLevel: '#btn-next-level',
    btnReplay: '#btn-replay',
    btnCompleteMenu: '#btn-complete-menu',
    btnRetry: '#btn-retry',
    btnGameoverMenu: '#btn-gameover-menu',
    btnReload: '#btn-reload'
  };

  var REQUIRED_MODULES = [
    'CONFIG',
    'STATES',
    'createAudioManager',
    'createStateManager',
    'createCanvasManager',
    'createInputManager',
    'createGameLoop',
    'entities',
    'createRenderer',
    'createGameEngine'
  ];

  function collectElements() {
    var elements = {};
    var keys = Object.keys(REQUIRED_IDS);
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      var selector = REQUIRED_IDS[key];
      var el = document.querySelector(selector);
      if (!el) {
        throw new Error('Missing required DOM element: ' + selector);
      }
      elements[key] = el;
    }
    return elements;
  }

  function verifyDependencies() {
    for (var i = 0; i < REQUIRED_MODULES.length; i += 1) {
      var name = REQUIRED_MODULES[i];
      if (!Game[name]) {
        throw new Error('Missing required game module: Game.' + name);
      }
    }
  }

  function showFallbackError(err) {
    var message = err && err.message ? err.message : String(err);
    console.error('[Filament Collimator] Bootstrap failed:', err);

    var errorOverlay = document.querySelector('#overlay-error');
    var errorMessage = document.querySelector('#error-message');
    var menuOverlay = document.querySelector('#overlay-menu');
    var reloadBtn = document.querySelector('#btn-reload');

    if (menuOverlay) {
      menuOverlay.classList.add('hidden');
    }
    if (errorMessage) {
      errorMessage.textContent = message;
    }
    if (errorOverlay) {
      errorOverlay.classList.remove('hidden');
    }
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        window.location.reload();
      }, { once: true });
    }
  }

  function bootstrap() {
    try {
      verifyDependencies();
      var elements = collectElements();

      if (Game.instance && typeof Game.instance.destroy === 'function') {
        Game.instance.destroy();
      }

      var engine = Game.createGameEngine(elements, Game.CONFIG);
      Game.instance = engine;
      engine.start();

      window.addEventListener('beforeunload', function () {
        if (Game.instance && typeof Game.instance.destroy === 'function') {
          Game.instance.destroy();
        }
      }, { once: true });
    } catch (err) {
      showFallbackError(err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window.Game = window.Game || {});
