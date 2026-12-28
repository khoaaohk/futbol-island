'use strict';
// Passed to Playwright before page scripts run. Keep this function self-contained.
module.exports = () => {
  const media = HTMLMediaElement.prototype;
  const play = media.play;
  media.play = function () {
    try { this.muted = true; this.volume = 0; } catch {}
    return play.apply(this, arguments);
  };
  for (const key of ['AudioContext', 'webkitAudioContext']) {
    const Context = window[key];
    if (!Context) continue;
    window[key] = class extends Context {
      constructor(...args) {
        super(...args);
        try {
          const gain = this.createGain();
          gain.gain.value = 0;
          gain.connect(super.destination);
          Object.defineProperty(this, 'destination', { get: () => gain });
        } catch {}
      }
    };
  }
};
