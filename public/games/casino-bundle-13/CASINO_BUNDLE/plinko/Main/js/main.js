/**
 * main.js — Application Bootstrap
 * ─────────────────────────────────────────────────────────────────────────────
 * Single entry point. Waits for the DOM to be fully parsed, then hands
 * control to UI.init() which kicks off the full startup sequence:
 *
 *   UI.init()
 *     └── UI.showSplashScreen()   (1.4 s animated loading bar)
 *           └── UI.showMainGame() (injects HTML scaffold + event listeners)
 *                 └── Physics.init() (Matter.js engine + game loop)
 * ─────────────────────────────────────────────────────────────────────────────
 */
window.addEventListener('DOMContentLoaded', () => {
    UI.init();
});
