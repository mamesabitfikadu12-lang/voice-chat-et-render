// ==========================================
// GAME MECHANICAL LOGIC (3D DICE & PHASES)
// ==========================================
class GameLogic {
    /**
     * Initialize game logic with game state
     * @param {GameStateManager} gameState - Game state instance
     */
    constructor(gameState) {
        this.gameState = gameState; // Reference to game state
        this.diceElements = null;   // DOM elements for dice
        this.diceShadows = null;    // DOM elements for dice shadows
        this.isInitialized = false; // Initialization flag
    }

    /**
     * Initialize game mechanics and setup DOM faces
     */
    init() {
        if (this.isInitialized) return;
        
        // Get DOM references
        this.diceElements = {
            dice1: document.getElementById('dice1'),
            dice2: document.getElementById('dice2')
        };
        this.diceShadows = document.querySelectorAll('.dice-shadow');
        
        // Validate DOM elements
        if (!this.diceElements.dice1 || !this.diceElements.dice2) {
            console.error('Dice elements not found!');
            return;
        }
        
        // Create 3D dice faces
        this.createDiceFaces(this.diceElements.dice1);
        this.createDiceFaces(this.diceElements.dice2);
        this.updateDiceDisplay();
        this.isInitialized = true;
    }

    /**
     * Create 3D dice faces with proper dot patterns
     * @param {HTMLElement} diceElement - Dice container element
     */
    createDiceFaces(diceElement) {
        const faces = [
            { class: 'face-1', value: 1 }, { class: 'face-2', value: 2 },
            { class: 'face-3', value: 3 }, { class: 'face-4', value: 4 },
            { class: 'face-5', value: 5 }, { class: 'face-6', value: 6 }
        ];
        
        diceElement.innerHTML = '';
        
        faces.forEach(face => {
            const faceElement = document.createElement('div');
            faceElement.className = `dice-face ${face.class}`;
            
            // Create 3x3 grid for dice dots
            const dotsContainer = document.createElement('div');
            dotsContainer.className = 'grid grid-cols-3 grid-rows-3';
            dotsContainer.style.cssText = 'width: 83.33%; height: 83.33%; gap: 0.25rem; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr);';
            
            // Standard dice dot patterns (0-8 positions in 3x3 grid)
            const patterns = {
                1: [4],                     // Center
                2: [0, 8],                  // Top-left, bottom-right
                3: [0, 4, 8],              // Diagonal
                4: [0, 2, 6, 8],           // Four corners
                5: [0, 2, 4, 6, 8],        // Corners + center
                6: [0, 2, 3, 5, 6, 8]      // All except center
            };
            
            const activeDots = patterns[face.value] || [];
            
            // Create dot grid cells
            for (let i = 0; i < 9; i++) {
                const dotCell = document.createElement('div');
                dotCell.style.cssText = 'display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;';
                
                if (activeDots.includes(i)) {
                    const dot = document.createElement('div');
                    dot.className = 'dice-dot';
                    dotCell.appendChild(dot);
                }
                
                dotsContainer.appendChild(dotCell);
            }
            
            faceElement.appendChild(dotsContainer);
            diceElement.appendChild(faceElement);
        });
    }

    /**
     * Update dice display with current values using CSS 3D rotations
     */
    updateDiceDisplay() {
        if (!this.diceElements || !this.diceElements.dice1) return;
        
        // 3D rotation mappings for each dice value
        const rotations = {
            1: 'rotateX(0deg) rotateY(0deg)',
            2: 'rotateX(0deg) rotateY(180deg)',
            3: 'rotateX(0deg) rotateY(-90deg)',
            4: 'rotateX(0deg) rotateY(90deg)',
            5: 'rotateX(-90deg) rotateY(0deg)',
            6: 'rotateX(90deg) rotateY(0deg)',
        };
        
        const currentRotation1 = rotations[this.gameState.dice[0]] || rotations[1];
        const currentRotation2 = rotations[this.gameState.dice[1]] || rotations[1];
        
        // Apply rotations if not currently rolling
        if (this.gameState.gameState !== GameState.ROLLING) {
            this.diceElements.dice1.style.transform = currentRotation1;
            this.diceElements.dice2.style.transform = currentRotation2;
        }
        
        // Update dice shadows based on roll state
        if (this.diceShadows) {
            this.diceShadows.forEach(shadow => {
                if (this.gameState.gameState === GameState.ROLLING) {
                    shadow.style.transform = 'translateX(-50%) scale(1.25) translateY(2px)';
                    shadow.style.opacity = '0.3';
                } else {
                    shadow.style.transform = 'translateX(-50%) scale(1)';
                    shadow.style.opacity = '0.7';
                }
            });
        }
    }

    /**
     * Start dice rolling animation
     */
    startRollAnimation() {
        if (!this.diceElements || !this.diceElements.dice1) return;
        
        this.diceElements.dice1.classList.add('is-rolling');
        this.diceElements.dice2.classList.add('is-rolling');
        this.updateDiceDisplay();
    }

    /**
     * Stop dice rolling animation
     */
    stopRollAnimation() {
        if (!this.diceElements || !this.diceElements.dice1) return;
        
        this.diceElements.dice1.classList.remove('is-rolling');
        this.diceElements.dice2.classList.remove('is-rolling');
        this.updateDiceDisplay();
    }

    /**
     * Validate if roll can be performed
     * @returns {Object} - Validation result with message
     */
    validateRoll() {
        if (!this.gameState.selectedOption) {
            return { valid: false, message: 'CHOOSE A SECTOR' };
        }
        
        if (this.gameState.betAmount <= 0) {
            return { valid: false, message: 'ADD CHIPS TO BET' };
        }
        
        if (this.gameState.betAmount > this.gameState.balance) {
            return { valid: false, message: 'INSUFFICIENT FUNDS' };
        }
        
        if (this.gameState.gameState === GameState.ROLLING) {
            return { valid: false, message: 'ROLL IN PROGRESS' };
        }
        
        return { valid: true, message: 'ROLLING...' };
    }

    /**
     * Get result message based on win status
     * @param {boolean} win - Win status
     * @param {number} payout - Payout amount
     * @returns {string} - Formatted result message
     */
    getResultMessage(win, payout) {
        return win ? `WINNER! +🪙 ${payout.toFixed(0)}` : 'HOUSE WINS';
    }

    /**
     * Get CSS class for message styling based on result
     * @param {boolean} win - Win status
     * @returns {string} - CSS class name
     */
    getMessageStyle(win) {
        return win ? 'win-message' : 'lose-message';
    }
}

// Expose elements to the global scope
window.GameLogic = GameLogic;

const gameLogic = new GameLogic(window.gameState);
window.gameLogic = gameLogic;
