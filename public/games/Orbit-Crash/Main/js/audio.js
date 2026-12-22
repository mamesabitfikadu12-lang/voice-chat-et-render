/**
 * Audio Management System
 * Handles background music and sound effects (SFX).
 * Only 4 sounds are used as per production requirements: BGM, Click, Crash, and Cashout.
 */

import { state } from './state.js';

// Audio object to store HTMLAudioElement instances
export const audio = {
  bgm: null,
  sfx: {}
};

/**
 * Initializes all audio assets.
 * Uses local sound files from the sounds/ directory.
 */
export function initAudio() {
  // 1. Background Music (BGM) - Deep Space Ambient
  audio.bgm = new Audio('sounds/bgm.mp3');
  audio.bgm.loop = true;
  audio.bgm.volume = 0.8;
  
  audio.sfx = {
    // 2. Button Click - Standard UI feedback
    click: new Audio('sounds/click.mp3'),
    
    // 3. Flew Away (Crash) - Whoosh sound for game end
    crash: new Audio('sounds/crash.mp3'),
    
    // 4. Cashout - Winning chime for successful exit
    cashout: new Audio('sounds/cashout.mp3')
  };
  
  // Set default volume for all SFX
  Object.values(audio.sfx).forEach(s => {
    s.volume = 0.7;
  });
}

/**
 * Plays a sound effect by its key.
 * @param {string} key - The key of the SFX to play ('click', 'crash', 'cashout').
 */
export function playSFX(key) {
  if (!state.isMuted && audio.sfx[key]) {
    // Reset to start in case it's already playing
    audio.sfx[key].currentTime = 0;
    audio.sfx[key].play().catch(err => console.warn('Audio play blocked:', err));
  }
}

/**
 * Updates the mute/unmute icons in the UI based on the current state.
 * @param {Object} elements - DOM elements for updating icons.
 */
export function updateMuteUI(elements) {
  // SVG paths for mute/unmute icons
  const muteIconContent = state.isMuted 
    ? '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
    : '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>';

  if (elements.muteIconMobile) elements.muteIconMobile.innerHTML = muteIconContent;
  if (elements.muteIconDesktop) elements.muteIconDesktop.innerHTML = muteIconContent;
}

/**
 * Toggles the mute state of the application.
 * Updates UI icons and handles BGM playback.
 * @param {Object} elements - DOM elements for updating icons.
 */
export function toggleMute(elements) {
  state.isMuted = !state.isMuted;
  updateMuteUI(elements);
  
  if (audio.bgm) {
    if (state.isMuted) {
      audio.bgm.pause();
    } else if (state.isAssetsLoaded) {
      audio.bgm.play().catch(() => {});
    }
  }
}
