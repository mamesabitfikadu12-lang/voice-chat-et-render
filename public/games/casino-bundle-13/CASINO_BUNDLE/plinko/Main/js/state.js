/**
 * state.js — Global Game State
 * ─────────────────────────────────────────────────────────────────────────────
 * Single source of truth for all mutable game data.
 * Every module reads from and writes to this object directly.
 *
 * Properties
 * ──────────
 * balance          – Player's current wallet balance (BDT)
 * betAmount        – Stake for the next ball drop
 * riskLevel        – 'low' | 'normal' | 'high' — affects multiplier table
 * lines            – Number of peg rows (8–16)
 * isAutoPlaying    – Whether auto-play is currently active
 * autoRoundsLeft   – Remaining rounds in a finite auto-play session (0 = idle)
 * isInfinite       – True when the ∞ auto-play option is selected
 * showSplash       – Controls splash-screen visibility on first load
 * showBetModal     – Modal open/close flag
 * showRefillModal  – Modal open/close flag
 * showHowToModal   – Modal open/close flag
 * showAutoMenu     – Popup rounds-picker open/close flag
 * refillAmount     – Staged value inside the refill input field
 * notification     – Currently displayed notification string (or null)
 * activeSlot       – Index of the multiplier slot last hit (for highlight effect)
 * ─────────────────────────────────────────────────────────────────────────────
 */
const gameState = {
    balance:          ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0)),
    betAmount:        20.00,
    riskLevel:        'normal',
    lines:            8,
    isAutoPlaying:    false,
    autoRoundsLeft:   0,
    isInfinite:       false,
    showSplash:       true,
    showBetModal:     false,
    showRefillModal:  false,
    showHowToModal:   false,
    showAutoMenu:     false,
    refillAmount:     '1000',
    notification:     null,
    activeSlot:       null
};
