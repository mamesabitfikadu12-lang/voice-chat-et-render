/**
 * physics.js — Physics Engine & Canvas Renderer Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Wraps Matter.js and owns the full simulation + render pipeline.
 *
 * Responsibilities
 * ────────────────
 * • MULTIPLIERS table   – Per-row, per-risk payout values
 * • init()              – Create engine, attach collision events, start loop
 * • getBoardConfig()    – Calculate peg/ball dimensions for current canvas size
 * • resetBoard()        – Rebuild peg bodies for a new row/risk selection
 * • dropBall()          – Spawn a new ball with a predetermined target slot
 * • getPredeterminedSlot() – Weighted random slot resolver (house-edge curve)
 * • startGameLoop()     – requestAnimationFrame driver
 * • render()            – Full canvas paint: pegs, balls, multiplier slots, dropper
 * • playTick()          – Web Audio API peg-hit sound (sine wave beep)
 * ─────────────────────────────────────────────────────────────────────────────
 */
const Physics = {

    /* ══════════════════════════════════════════════════════════════════════
       MULTIPLIER TABLE
       Indexed by [lines][riskLevel] → array of slot payout values.
       Array length = lines + 1 (one slot per gap between pegs in last row).
       ══════════════════════════════════════════════════════════════════════ */
    MULTIPLIERS: {
        8:  {
            low:    [2.0, 1.5, 1.2, 1.0, 0.8, 1.0, 1.2, 1.5, 2.0],
            normal: [6, 3, 1.7, 1.1, 0.5, 1.1, 1.7, 3, 6],
            high:   [15, 6, 2, 0.7, 0.2, 0.7, 2, 6, 15]
        },
        9:  {
            low:    [2.2, 1.6, 1.3, 1.1, 0.9, 0.9, 1.1, 1.3, 1.6, 2.2],
            normal: [8, 4, 2, 1.3, 0.7, 0.7, 1.3, 2, 4, 8],
            high:   [22, 8, 3, 1.1, 0.4, 0.4, 1.1, 3, 8, 22]
        },
        10: {
            low:    [2.5, 1.8, 1.4, 1.2, 1.0, 0.9, 1.0, 1.2, 1.4, 1.8, 2.5],
            normal: [10, 5, 2.5, 1.5, 0.8, 0.5, 0.8, 1.5, 2.5, 5, 10],
            high:   [30, 10, 4, 1.5, 0.5, 0.2, 0.5, 1.5, 4, 10, 30]
        },
        11: {
            low:    [2.8, 2.0, 1.5, 1.3, 1.1, 1.0, 1.0, 1.1, 1.3, 1.5, 2.0, 2.8],
            normal: [14, 7, 3.5, 1.8, 0.9, 0.6, 0.6, 0.9, 1.8, 3.5, 7, 14],
            high:   [45, 15, 6, 2, 0.7, 0.3, 0.3, 0.7, 2, 6, 15, 45]
        },
        12: {
            low:    [3.2, 2.3, 1.7, 1.4, 1.2, 1.1, 1.0, 1.1, 1.2, 1.4, 1.7, 2.3, 3.2],
            normal: [18, 9, 4.5, 2.2, 1.1, 0.7, 0.5, 0.7, 1.1, 2.2, 4.5, 9, 18],
            high:   [60, 20, 8, 3, 1, 0.4, 0.2, 0.4, 1, 3, 8, 20, 60]
        },
        13: {
            low:    [3.6, 2.6, 1.9, 1.5, 1.3, 1.2, 1.1, 1.1, 1.2, 1.3, 1.5, 1.9, 2.6, 3.6],
            normal: [22, 12, 6, 3, 1.4, 0.8, 0.6, 0.6, 0.8, 1.4, 3, 6, 12, 22],
            high:   [90, 30, 12, 4.5, 1.5, 0.5, 0.2, 0.2, 0.5, 1.5, 4.5, 12, 30, 90]
        },
        14: {
            low:    [4.2, 3.0, 2.2, 1.7, 1.4, 1.3, 1.2, 1.1, 1.2, 1.3, 1.4, 1.7, 2.2, 3.0, 4.2],
            normal: [28, 15, 8, 4.5, 1.8, 1.0, 0.7, 0.5, 0.7, 1.0, 1.8, 4.5, 8, 15, 28],
            high:   [140, 45, 18, 6.5, 2, 0.7, 0.2, 0.1, 0.2, 0.7, 2, 6.5, 18, 45, 140]
        },
        15: {
            low:    [5.0, 3.5, 2.6, 2.0, 1.6, 1.4, 1.2, 1.1, 1.1, 1.2, 1.4, 1.6, 2.0, 2.6, 3.5, 5.0],
            normal: [40, 20, 11, 6, 2.5, 1.2, 0.8, 0.5, 0.5, 0.8, 1.2, 2.5, 6, 11, 20, 40],
            high:   [220, 70, 28, 10, 3.5, 1.2, 0.3, 0.1, 0.1, 0.3, 1.2, 3.5, 10, 28, 70, 220]
        },
        16: {
            low:    [6.0, 4.2, 3.1, 2.4, 1.9, 1.6, 1.4, 1.2, 1.1, 1.2, 1.4, 1.6, 1.9, 2.4, 3.1, 4.2, 6.0],
            normal: [60, 30, 15, 8, 3.5, 1.8, 1.1, 0.6, 0.4, 0.6, 1.1, 1.8, 3.5, 8, 15, 30, 60],
            high:   [500, 150, 60, 22, 8, 3, 0.8, 0.2, 0.1, 0.2, 0.8, 3, 8, 22, 60, 150, 500]
        }
    },

    /* ── State ───────────────────────────────────────────────────────────── */
    engine:           null,   // Matter.Engine instance
    world:            null,   // Matter.World alias
    balls:            [],     // Active balls: [{ body, bet, targetSlot }]
    pegBodies:        [],     // All static peg Matter.Bodies
    pegContactCounts: new Map(), // peg-index → contact count (for hit animation)
    audioCtx:         null,   // Web Audio context (lazy init on first hit)
    animationFrameId: null,   // rAF handle (currently unused but reserved)

    /* ══════════════════════════════════════════════════════════════════════
       INITIALISATION
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Boots the Matter.js engine, attaches collision listeners for peg-hit
     * sounds and contact tracking, builds the initial board, and starts
     * the game loop.
     */
    init() {
        this.engine         = Matter.Engine.create();
        this.engine.gravity.y = 1.45; /* Slightly stronger gravity for satisfying drops */
        this.world          = this.engine.world;

        /* ── Collision: peg hit start (play sound + track contact) ──────── */
        Matter.Events.on(this.engine, 'collisionStart', (e) => {
            e.pairs.forEach((pair) => {
                const peg = this._getPegFromPair(pair);
                if (peg) {
                    const idx = parseInt(peg.label.split('-')[1]);
                    this.pegContactCounts.set(idx, (this.pegContactCounts.get(idx) || 0) + 1);
                    this.playTick();
                }
            });
        });

        /* ── Collision: peg hit end (decrement / clear contact count) ───── */
        Matter.Events.on(this.engine, 'collisionEnd', (e) => {
            e.pairs.forEach((pair) => {
                const peg = this._getPegFromPair(pair);
                if (peg) {
                    const idx = parseInt(peg.label.split('-')[1]);
                    const cnt = (this.pegContactCounts.get(idx) || 1) - 1;
                    if (cnt <= 0) this.pegContactCounts.delete(idx);
                    else          this.pegContactCounts.set(idx, cnt);
                }
            });
        });

        this.resetBoard();
        this.startGameLoop();
    },

    /* ══════════════════════════════════════════════════════════════════════
       BOARD LAYOUT
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Calculates all board geometry constants from canvas dimensions and
     * the selected row count. Returns a config object used by both
     * resetBoard() and render().
     *
     * @param {number} rows   - gameState.lines (8–16)
     * @param {number} width  - Canvas pixel width
     * @param {number} height - Canvas pixel height
     * @returns {{ spacingX, spacingY, pegRadius, ballRadius, scale, topOffset }}
     */
    getBoardConfig(rows, width, height) {
        /* Horizontal padding shrinks slightly as rows increase */
        const paddingX   = width * (0.045 - (rows - 8) * 0.003);
        const minRowWidth = width - paddingX * 2;

        /* Max number of pegs in the last row */
        const maxPegs = rows + 2;

        /* Horizontal spacing between peg centres */
        const spX = minRowWidth / (maxPegs - 1);

        /* Vertical spacing — 0.85 ratio produces a wide Plinko silhouette */
        const spY = spX * 0.85;

        /* Top-of-grid Y offset, nudged in per extra row */
        const topOffset = Math.max(68, 110 - (rows - 8) * 4.5);

        /* Total logical height including multiplier slots */
        const multH = 45;
        const totH  = topOffset + (rows - 1) * spY + multH + 40;

        /* Scale everything down if the board is taller than the available canvas */
        let finalSpX = spX, finalSpY = spY, finalScale = 1;
        const availH = height * 0.985;
        if (totH > availH) {
            finalScale  = availH / totH;
            finalSpX   *= finalScale;
            finalSpY   *= finalScale;
        }

        /* Peg radius and ball radius derived from horizontal spacing */
        const pegR  = finalSpX * 0.145;          /* Slightly larger pegs for clay look */
        const gap   = finalSpX - 2 * pegR;
        const ballR = (gap * 0.88) / 2;

        return {
            spacingX:   finalSpX,
            spacingY:   finalSpY,
            pegRadius:  pegR,
            ballRadius: ballR,
            scale:      finalSpX / 28,  /* Scalar for shadow/text sizes */
            topOffset
        };
    },

    /**
     * Clears all existing peg bodies and rebuilds the triangular peg grid
     * based on the current gameState.lines value.
     * Row i has (i + 3) pegs, forming an expanding triangle.
     */
    resetBoard() {
        if (!this.world || !UI.canvas) return;

        /* Clear physics world (keep static walls if any) */
        Matter.World.clear(this.world, false);
        this.pegBodies = [];
        this.pegContactCounts.clear();

        /* Remove any live balls */
        this.balls.forEach(b => Matter.World.remove(this.world, b.body));
        this.balls = [];

        const config = this.getBoardConfig(gameState.lines, UI.canvas.width, UI.canvas.height);

        /* Build peg grid row by row */
        for (let i = 0; i < gameState.lines; i++) {
            const rowCount  = i + 3;
            const rowWidth  = (rowCount - 1) * config.spacingX;
            const startX    = (UI.canvas.width - rowWidth) / 2;

            for (let j = 0; j < rowCount; j++) {
                const peg = Matter.Bodies.circle(
                    startX + j * config.spacingX,
                    config.topOffset + i * config.spacingY,
                    config.pegRadius,
                    {
                        isStatic:    true,
                        label:       `peg-🪙 ${this.pegBodies.length}`,
                        restitution: 0.85,  /* Bounciness */
                        friction:    0.05
                    }
                );
                this.pegBodies.push(peg);
            }
        }

        Matter.World.add(this.world, this.pegBodies);
    },

    /* ══════════════════════════════════════════════════════════════════════
       BALL MANAGEMENT
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Weighted random slot resolver.
     * Builds a probability distribution centred on the middle slot — outer
     * slots are exponentially less likely. This gives the house an edge
     * while still allowing rare high-multiplier landings.
     *
     * @param {number} lines - Current row count
     * @returns {number} Resolved target slot index
     */
    getPredeterminedSlot(lines) {
        const slots  = lines + 1;
        const middle = (slots - 1) / 2;

        /* Exponential weight decay from centre (base = 0.24) */
        let weights = [];
        let sum     = 0;
        for (let i = 0; i < slots; i++) {
            const w = Math.pow(0.24, Math.abs(i - middle));
            weights.push(w);
            sum += w;
        }

        /* Normalise to a proper probability distribution */
        weights = weights.map(x => x / sum);

        /* Sample with inverse CDF */
        const roll = Math.random();
        let acc    = 0;
        for (let i = 0; i < slots; i++) {
            acc += weights[i];
            if (roll <= acc) return i;
        }
        return Math.floor(middle);
    },

    /**
     * Spawns a new ball at the dropper hole above the board.
     * A small random X offset is applied to prevent identical paths.
     * The ball stores the pre-resolved targetSlot for the steering force
     * applied in render().
     *
     * @param {number} bet - Stake amount attached to this ball (for win calc)
     */
    dropBall(bet) {
        if (!this.world || !UI.canvas) return;

        const config     = this.getBoardConfig(gameState.lines, UI.canvas.width, UI.canvas.height);
        const targetSlot = this.getPredeterminedSlot(gameState.lines);

        /* Resume audio context if suspended (browser autoplay policy) */
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }

        /* Create the ball body */
        const ball = Matter.Bodies.circle(
            UI.canvas.width / 2 + (Math.random() - 0.5) * 3, /* slight random X */
            config.topOffset - 50,                            /* above the grid */
            config.ballRadius,
            {
                restitution:     0.35,
                friction:        0.02,
                frictionAir:     0.045,
                collisionFilter: { group: -1 } /* balls don't collide with each other */
            }
        );

        /* Small random initial velocity for natural variation */
        Matter.Body.setVelocity(ball, { x: (Math.random() - 0.5) * 0.4, y: 1 });

        this.balls.push({ body: ball, bet, targetSlot });
        Matter.World.add(this.world, ball);
    },

    /* ══════════════════════════════════════════════════════════════════════
       GAME LOOP & RENDERER
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Starts the requestAnimationFrame loop.
     * Each frame: steps the physics engine, then repaints the canvas.
     */
    startGameLoop() {
        const loop = () => {
            if (!this.engine || !UI.canvas || !UI.ctx) {
                requestAnimationFrame(loop);
                return;
            }
            Matter.Engine.update(this.engine, 1000 / 60); /* Fixed 60 Hz step */
            this.render();
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    },

    /**
     * Full canvas repaint — called every frame from startGameLoop().
     * Draw order (painter's algorithm):
     *   1. Clear canvas
     *   2. Pegs (with hit-glow on contact)
     *   3. Dropper hole (top centre)
     *   4. Multiplier slot ribbon (bottom)
     *   5. Active balls + steering force application
     */
    render() {
        const ctx    = UI.ctx;
        const canvas = UI.canvas;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const { width, height } = canvas;
        const config = this.getBoardConfig(gameState.lines, width, height);

        /* ── 1. Draw Pegs ─────────────────────────────────────────────── */
        this.pegBodies.forEach((body, index) => {
            const { x, y } = body.position;
            let r           = config.pegRadius;
            const contact   = this.pegContactCounts.has(index);

            if (contact) {
                /* Expand peg on contact + pink glow halo */
                r *= 1.25;
                ctx.beginPath();
                ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 64, 129, 0.25)';
                ctx.fill();
            } else {
                /* Clay drop shadow (vector, not shadowBlur — better performance) */
                ctx.beginPath();
                ctx.arc(x + 1 * config.scale, y + 2 * config.scale, r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(121, 110, 187, 0.14)';
                ctx.fill();
            }

            /* Peg body with radial gradient (clay sphere illusion) */
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
            if (contact) {
                grad.addColorStop(0,    '#ffffff');
                grad.addColorStop(0.35, '#ff99be');
                grad.addColorStop(1,    '#ff4081');
            } else {
                grad.addColorStop(0,    '#ffffff');
                grad.addColorStop(0.35, '#f4ebff');
                grad.addColorStop(1,    '#bea4e5');
            }
            ctx.fillStyle = grad;
            ctx.fill();

            /* Specular highlight dot */
            ctx.beginPath();
            ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.fill();
        });

        /* ── 2. Draw Dropper Hole ─────────────────────────────────────── */
        const holeY      = config.topOffset - 50;
        const holeRadius = config.ballRadius * 1.45;

        ctx.save();

        /* Outer ring */
        ctx.beginPath();
        ctx.arc(width / 2, holeY, holeRadius + 3.5 * config.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#ebdffd';
        ctx.fill();

        /* Dark inner well with radial gradient */
        ctx.beginPath();
        ctx.arc(width / 2, holeY, holeRadius, 0, Math.PI * 2);
        const hGrad = ctx.createRadialGradient(
            width / 2 - holeRadius * 0.2, holeY - holeRadius * 0.2, 0,
            width / 2, holeY, holeRadius
        );
        hGrad.addColorStop(0,    '#121226');
        hGrad.addColorStop(0.85, '#2a2b4d');
        hGrad.addColorStop(1,    '#ebdffd');
        ctx.fillStyle = hGrad;
        ctx.fill();

        ctx.restore();

        /* ── 3. Draw Multiplier Slots ─────────────────────────────────── */
        const mList = this.MULTIPLIERS[gameState.lines][gameState.riskLevel];

        /* Slot ribbon starts just below the last peg row */
        const sY  = config.topOffset + (gameState.lines - 1) * config.spacingY + 55 * config.scale;
        const sW  = config.spacingX * 0.94;
        const sH  = 30 * config.scale;
        const sX  = (width - (mList.length - 1) * config.spacingX) / 2;

        mList.forEach((m, idx) => {
            const x        = sX + idx * config.spacingX;
            const rx       = x - sW / 2;
            const colorObj = UI.getMultiplierColor(idx, mList.length);
            const active   = gameState.activeSlot === idx;
            const yOff     = active ? -12 * config.scale : 0; /* Pop-up on hit */

            ctx.save();

            if (active) {
                /* Glowing shadow when this slot is active */
                ctx.shadowBlur   = 18 * config.scale;
                ctx.shadowColor  = colorObj.bottom;
                ctx.shadowOffsetY = 6 * config.scale;
            } else {
                /* Vector clay shadow (avoids expensive shadowBlur each frame) */
                ctx.beginPath();
                const shOff = 3.5 * config.scale;
                if (ctx.roundRect) {
                    ctx.roundRect(rx, sY + yOff + shOff, sW, sH, 8 * config.scale);
                } else {
                    ctx.rect(rx, sY + yOff + shOff, sW, sH);
                }
                ctx.fillStyle = 'rgba(121, 110, 187, 0.12)';
                ctx.fill();
            }

            /* Slot pill with downward pointer nib */
            const cr = 8 * config.scale;
            ctx.beginPath();
            ctx.moveTo(rx + cr,           sY + yOff);
            ctx.lineTo(rx + sW - cr,      sY + yOff);
            ctx.quadraticCurveTo(rx + sW, sY + yOff, rx + sW, sY + yOff + cr);
            ctx.lineTo(rx + sW,           sY + yOff + sH - cr);
            ctx.quadraticCurveTo(rx + sW, sY + yOff + sH, rx + sW - cr, sY + yOff + sH);
            ctx.lineTo(x + 5 * config.scale, sY + yOff + sH);
            ctx.lineTo(x,                    sY + yOff + sH + 6 * config.scale);  /* nib point */
            ctx.lineTo(x - 5 * config.scale, sY + yOff + sH);
            ctx.lineTo(rx + cr,           sY + yOff + sH);
            ctx.quadraticCurveTo(rx, sY + yOff + sH, rx, sY + yOff + sH - cr);
            ctx.lineTo(rx,                sY + yOff + cr);
            ctx.quadraticCurveTo(rx, sY + yOff, rx + cr, sY + yOff);
            ctx.closePath();

            /* Linear gradient fill for depth */
            const dGrad = ctx.createLinearGradient(rx, sY + yOff, rx, sY + yOff + sH);
            dGrad.addColorStop(0,   colorObj.top);
            dGrad.addColorStop(0.4, colorObj.fill);
            dGrad.addColorStop(1,   colorObj.bottom);
            ctx.fillStyle = dGrad;
            ctx.fill();

            /* Stroke: white border on active, subtle on inactive */
            ctx.strokeStyle = active ? '#ffffff' : 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth   = active ? 2.5 * config.scale : 1 * config.scale;
            ctx.stroke();

            /* Inner highlight stripe (top edge) */
            ctx.beginPath();
            ctx.moveTo(rx + cr, sY + yOff + 2.5 * config.scale);
            ctx.lineTo(rx + sW - cr, sY + yOff + 2.5 * config.scale);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth   = 1.5 * config.scale;
            ctx.stroke();

            /* Multiplier label text */
            ctx.fillStyle  = colorObj.text;
            ctx.font       = `900 ${Math.max(9, 12 * config.scale)}px 'Outfit'`;
            ctx.textAlign  = 'center';
            ctx.fillText(`🪙 ${m}x`, x, sY + (sH / 2 + 5 * config.scale) + yOff);

            ctx.restore();
        });

        /* ── 4. Draw Balls + Apply Steering Force ─────────────────────── */
        const prevCount = this.balls.length;

        this.balls = this.balls.filter(({ body, bet, targetSlot }) => {
            const { x, y } = body.position;
            const tx       = sX + targetSlot * config.spacingX;

            /* Gradually steer the ball toward its predetermined slot.
               The pull factor grows as the ball descends (progress 0→1). */
            if (y > config.topOffset) {
                const dist        = tx - x;
                const progress    = Math.max(0, Math.min(1, (y - config.topOffset) / (sY - config.topOffset)));
                const pullFactor  = 0.0035 + progress * 0.009;
                Matter.Body.setVelocity(body, {
                    x: body.velocity.x + dist * pullFactor,
                    y: body.velocity.y
                });
            }

            /* Ball drop shadow */
            ctx.beginPath();
            ctx.arc(x + 1.5 * config.scale, y + 3 * config.scale, config.ballRadius, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(121, 110, 187, 0.18)';
            ctx.fill();

            /* Ball body — pink/red radial gradient */
            ctx.beginPath();
            ctx.arc(x, y, config.ballRadius, 0, Math.PI * 2);
            const bGrad = ctx.createRadialGradient(
                x - config.ballRadius * 0.35, y - config.ballRadius * 0.35, config.ballRadius * 0.1,
                x, y, config.ballRadius
            );
            bGrad.addColorStop(0,   '#ffeef1');
            bGrad.addColorStop(0.3, '#ff7096');
            bGrad.addColorStop(0.9, '#ff0a54');
            bGrad.addColorStop(1,   '#c9003b');
            ctx.fillStyle = bGrad;
            ctx.fill();

            /* Specular highlight on ball */
            ctx.beginPath();
            ctx.arc(x - config.ballRadius * 0.4, y - config.ballRadius * 0.4, config.ballRadius * 0.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.fill();

            /* ── Collision with multiplier floor ───────────────────────── */
            if (y > sY - 4) {
                /* Determine the actual physical slot the ball landed in */
                const actualSlot = Math.max(
                    0,
                    Math.min(mList.length - 1, Math.round((x - sX) / config.spacingX))
                );

                if (x < sX - sW / 2 || x > sX + (mList.length - 1) * config.spacingX + sW / 2) {
                    /* Ball fell outside the slot ribbon — count as miss */
                    Logic.handleWin(bet, 0);
                } else {
                    const multiplier = mList[actualSlot];
                    Logic.handleWin(bet, multiplier);

                    /* Highlight the landing slot briefly */
                    gameState.activeSlot = actualSlot;
                    setTimeout(() => { gameState.activeSlot = null; }, 260);
                }

                Matter.World.remove(this.world, body);
                return false; /* Remove from balls array */
            }

            return true; /* Keep ball in array */
        });

        /* If all balls just landed, refresh the UI (re-enable controls) */
        if (prevCount > 0 && this.balls.length === 0) {
            UI.updateUI();
        }
    },

    /* ══════════════════════════════════════════════════════════════════════
       AUDIO
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Plays a short sine-wave beep when a ball hits a peg.
     * Uses Web Audio API with a randomised pitch for variety.
     * Silent-fails gracefully if audio is unavailable.
     */
    playTick() {
        try {
            if (!this.audioCtx) {
                this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            const ctx = this.audioCtx;
            if (ctx.state === 'suspended') ctx.resume();

            const osc  = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(850 + Math.random() * 200, ctx.currentTime);
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.04);
        } catch (e) {
            /* Audio not available — silently swallow */
        }
    },

    /* ══════════════════════════════════════════════════════════════════════
       PRIVATE HELPERS
       ══════════════════════════════════════════════════════════════════════ */

    /**
     * Extracts the peg body from a collision pair (if either body is a peg).
     * @param {Matter.IPair} pair
     * @returns {Matter.Body|null}
     * @private
     */
    _getPegFromPair(pair) {
        if (pair.bodyA.label && pair.bodyA.label.startsWith('peg-')) return pair.bodyA;
        if (pair.bodyB.label && pair.bodyB.label.startsWith('peg-')) return pair.bodyB;
        return null;
    }
};
