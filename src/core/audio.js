(function (Game) {
  'use strict';

  var STORAGE_KEY = 'filament_collimator_muted';

  /**
   * Lightweight procedural Web Audio synthesizer for UI and gameplay cues.
   * Requires no external audio files and degrades gracefully if AudioContext
   * is unavailable or blocked.
   */
  function createAudioManager() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var muted = false;
    var listeners = [];

    try {
      muted = window.localStorage.getItem(STORAGE_KEY) === 'true';
    } catch (_err) {
      muted = false;
    }

    function ensureContext() {
      if (!AudioCtx) {
        return null;
      }
      if (!ctx) {
        try {
          ctx = new AudioCtx();
        } catch (_err) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function playTone(freq, duration, type, gainValue, endFreq) {
      if (muted) {
        return;
      }
      var audio = ensureContext();
      if (!audio) {
        return;
      }

      var now = audio.currentTime;
      var osc = audio.createOscillator();
      var gain = audio.createGain();

      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (typeof endFreq === 'number') {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(gainValue || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(audio.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playClick() {
      playTone(520, 0.06, 'triangle', 0.05, 680);
    }

    function playStart() {
      playTone(330, 0.12, 'sine', 0.07, 660);
    }

    function playCollect() {
      playTone(587.33, 0.11, 'sine', 0.08, 880);
    }

    function playPause() {
      playTone(420, 0.09, 'triangle', 0.05, 260);
    }

    function playComplete() {
      playTone(523.25, 0.14, 'sine', 0.08, 783.99);
    }

    function isMuted() {
      return muted;
    }

    function setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(muted));
      } catch (_err) {
        // Ignore storage errors
      }
      for (var i = 0; i < listeners.length; i += 1) {
        listeners[i](muted);
      }
    }

    function toggleMute() {
      setMuted(!muted);
      if (!muted) {
        playClick();
      }
      return muted;
    }

    function onChange(callback) {
      if (typeof callback !== 'function') {
        return function noop() {};
      }
      listeners.push(callback);
      return function unsubscribe() {
        var idx = listeners.indexOf(callback);
        if (idx !== -1) {
          listeners.splice(idx, 1);
        }
      };
    }

    return {
      isMuted: isMuted,
      setMuted: setMuted,
      toggleMute: toggleMute,
      onChange: onChange,
      playClick: playClick,
      playStart: playStart,
      playCollect: playCollect,
      playPause: playPause,
      playComplete: playComplete
    };
  }

  Game.createAudioManager = createAudioManager;
})(window.Game = window.Game || {});
