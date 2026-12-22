/**
 * @fileoverview Main application entry point
 * @module RoyalStepsGame
 */

import { GameCore } from './game.js';
import { SceneManager } from './scene.js';
import { UIManager } from './ui.js';
import { Character } from './character.js';

/**
 * Main game application controller
 * @class
 */
export class RoyalStepsGame {
    /**
     * Create game application
     * @constructor
     */
    constructor() {
        /** @private @type {GameCore|null} */
        this.gameCore = null;
        
        /** @private @type {UIManager|null} */
        this.uiManager = null;
        
        /** @private @type {SceneManager|null} */
        this.sceneManager = null;

        /** @private @type {Character|null} */
        this.character = null;
    }

    /**
     * Initialize game application
     * @async
     * @returns {Promise<void>}
     */
    async init() {
        console.log('Initializing Royal Steps Casino...');
        
        const loadingScreen = document.getElementById('loadingScreen');
        const loadingText = document.getElementById('loadingText');
        const splashScreen = document.getElementById('splashScreen');
        
        // Loading messages to cycle through
        const messages = [
            'Loading Assets',
            'Loading Library',
            'Creating World',
            'Polishing Steps',
            'Preparing Casino'
        ];
        let messageIndex = 0;
        
        // Cycle loading text
        const messageInterval = setInterval(() => {
            if (loadingText) {
                messageIndex = (messageIndex + 1) % messages.length;
                loadingText.textContent = messages[messageIndex];
            }
        }, 800);

        // Setup THREE.js Loading Manager
        THREE.DefaultLoadingManager.onStart = (url, itemsLoaded, itemsTotal) => {
            console.log(`Started loading: ${url}. \nLoaded ${itemsLoaded} of ${itemsTotal} files.`);
        };

        THREE.DefaultLoadingManager.onLoad = () => {
            console.log('All assets loaded');
            clearInterval(messageInterval);
            
            // Small delay for smooth transition
            setTimeout(() => {
                if (loadingScreen) {
                    loadingScreen.style.opacity = '0';
                    setTimeout(() => {
                        loadingScreen.classList.add('hidden');
                        if (splashScreen) {
                            splashScreen.classList.remove('opacity-0', 'pointer-events-none');
                            splashScreen.style.transition = 'opacity 1s ease';
                            splashScreen.style.opacity = '1';
                            // Ensure character resizes to correct dimensions
                            if (this.character) this.character.onResize();
                        }
                    }, 1000);
                }
            }, 500);
        };

        THREE.DefaultLoadingManager.onError = (url) => {
            console.error('There was an error loading ' + url);
        };
        
        try {
            // Initialize character animation for splash screen
            this.character = new Character('characterContainer');
            
            // Initialize core game logic
            this.gameCore = new GameCore();
            this.gameCore.loadFromStorage();
            
            // Initialize UI manager
            this.uiManager = new UIManager(this.gameCore);
            this.uiManager.setupEventListeners();
            this.uiManager.updateUI();
            this.uiManager.updateHistoryDisplay();
            
            // Initialize scene manager
            this.sceneManager = new SceneManager();
            
            // Pre-initialize scene to start loading assets
            this.sceneManager.init();
            
            // Make globally accessible
            window.sceneManager = this.sceneManager;
            window.game = this;
            
            console.log('Game initialized successfully');
        } catch (error) {
            console.error('Failed to initialize game:', error);
            this.handleInitError();
        }
    }

    /**
     * Enter game (transition from splash screen)
     * @async
     * @returns {Promise<boolean>} True if successful
     */
    async enterGame() {
        try {
            // Initialize audio
            await this.gameCore.audioService.init();
            
            // Check if scene was initialized successfully
            if (this.sceneManager.webglError) {
                this.sceneManager.showWebGLError();
                return false;
            }
            
            this.gameCore.audioService.playClick();
            return true;
            
        } catch (error) {
            console.error('Failed to enter game:', error);
            return false;
        }
    }

    /**
     * Handle initialization error
     * @private
     * @returns {void}
     */
    handleInitError() {
        // Could show error message to user
        console.error('Game initialization failed');
    }

    /**
     * Cleanup game resources
     * @returns {void}
     */
    dispose() {
        if (this.sceneManager) {
            this.sceneManager.dispose();
        }
        
        // Clear global references
        window.sceneManager = null;
        window.game = null;
    }
}

// ====================
// GLOBAL INITIALIZATION
// ====================

/**
 * Initialize game when DOM is loaded
 * @returns {Promise<void>}
 */
async function initializeGame() {
    console.log('DOM loaded, initializing game...');
    
    try {
        // Create global game instance
        window.game = new RoyalStepsGame();
        await window.game.init();
        
        // Setup enter game button
        const enterBtn = document.getElementById('enterGameBtn');
        if (enterBtn) {
            enterBtn.addEventListener('click', async () => {
                const success = await window.game.enterGame();
                if (success && window.game.uiManager) {
                    window.game.uiManager.enterGame();
                }
            });
        }
        
        // Setup WebGL retry button
        const retryBtn = document.getElementById('retryWebGL');
        if (retryBtn) {
            retryBtn.addEventListener('click', async () => {
                const errorElement = document.getElementById('webglError');
                if (errorElement) {
                    errorElement.classList.add('hidden');
                }
                
                const success = await window.game.enterGame();
                const splashScreen = document.getElementById('splashScreen');
                const gameContainer = document.getElementById('gameContainer');
                
                if (success) {
                    if (splashScreen) splashScreen.classList.add('hidden');
                    if (gameContainer) {
                        gameContainer.classList.remove('opacity-0', 'pointer-events-none');
                        gameContainer.style.opacity = '1';
                    }
                } else if (errorElement) {
                    errorElement.classList.remove('hidden');
                }
            });
        }
        
    } catch (error) {
        console.error('Failed to initialize game:', error);
    }
}

// Start initialization when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGame);
} else {
    initializeGame();
}
