(function (Game) {
  'use strict';

  var STATES = Object.freeze({
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    COMPLETE: 'complete',
    GAMEOVER: 'gameover'
  });

  /**
   * Minimal state machine with validated transitions and listener subscriptions.
   */
  function createStateManager(initialState) {
    var current = initialState || STATES.MENU;
    var listeners = [];

    function get() {
      return current;
    }

    function is(state) {
      return current === state;
    }

    function set(nextState) {
      if (!Object.values(STATES).includes(nextState)) {
        throw new Error('Invalid game state: ' + String(nextState));
      }
      if (nextState === current) {
        return false;
      }
      var previous = current;
      current = nextState;
      for (var i = 0; i < listeners.length; i += 1) {
        listeners[i](current, previous);
      }
      return true;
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
      STATES: STATES,
      get: get,
      is: is,
      set: set,
      onChange: onChange
    };
  }

  Game.STATES = STATES;
  Game.createStateManager = createStateManager;
})(window.Game = window.Game || {});
