/**
 * Audio Asset Management and Playback System
 * Handles loading, caching, and playing sound effects for the game.
 */

// Sound asset URLs - Using high-quality public domain/creative commons assets
const SOUNDS = {
    click: 'sounds/click.mp3',
    cashout: 'sounds/cashout.mp3',
    blast: 'sounds/blast.mp3',
};

// Cache for Audio objects
const audioObjects = {};
let isInitialized = false;

/**
 * Preloads all audio assets and reports progress
 * @param {Function} onProgress - Callback function receiving progress percentage (0-100)
 */
export async function loadAssets(onProgress) {
    const keys = Object.keys(SOUNDS);
    let loadedCount = 0;
    
    const promises = keys.map(key => {
        return new Promise((resolve) => {
            let isResolved = false;
            const audio = new Audio(SOUNDS[key]);
            
            const handleLoad = async () => {
                if (isResolved) return;
                isResolved = true;
                loadedCount++;
                
                // Artificial delay to ensure smooth loading bar animation
                await new Promise(r => setTimeout(r, 100 + Math.random() * 200));
                onProgress((loadedCount / keys.length) * 100);
                resolve();
            };

            // Event listener for when the audio is ready to play through
            audio.addEventListener('canplaythrough', handleLoad, { once: true });
            
            // Safety timeout to prevent loading hang on network issues
            setTimeout(handleLoad, 3000);
            
            audioObjects[key] = audio;
        });
    });
    
    await Promise.all(promises);
    isInitialized = true;
}

/**
 * Plays a specific sound effect
 * @param {string} type - Key of the sound in the SOUNDS object
 * @param {Object} state - Global game state to check for mute status
 */
export function playSound(type, state) {
    // Guard against muted state or uninitialized audio system
    if (state.isMuted || !isInitialized) return;
    
    const audio = audioObjects[type];
    if (audio) {
        // Reset playback position for overlapping sound effects
        audio.currentTime = 0;
        
        // Handle browser autoplay restrictions gracefully
        audio.play().catch(e => {
            // Silently fail if blocked by browser policy
            console.debug("Audio play blocked by browser policy:", e);
        });
    }
}

/**
 * Stops a specific sound effect and resets its position
 * @param {string} type - Key of the sound in the SOUNDS object
 */
export function stopSound(type) {
    const audio = audioObjects[type];
    if (audio) {
        audio.pause();
        audio.currentTime = 0;
    }
}
