import { CONFIG } from './constants.js';

/**
 * Generates an SVG path string for a teardrop-shaped balloon.
 * Uses cubic Bezier curves to create a smooth, organic shape that responds to volume and wobble.
 * 
 * @param {number} r - Base radius of the balloon
 * @param {number} wobbleOffset - Horizontal offset to simulate wobble/stretch
 * @returns {string} SVG path data
 */
export function drawBalloonPath(r, wobbleOffset) {
    const c = 0.55228; // Standard constant for approximating circles with Beziers
    const rx = r + wobbleOffset; 
    const ry = r * 1.2; // Slightly taller than wide for a natural balloon look
    const bottomRy = r * 1.5; // More pronounced bottom taper

    // Construct the teardrop shape using four Bezier quadrants
    let d = `M 0,${-ry} `;
    
    // Top-right quadrant
    d += `C ${rx * c},${-ry} ${rx},${-ry * c} ${rx},0 `;
    
    // Bottom-right quadrant (tapering towards the knot)
    d += `C ${rx},${bottomRy * 0.6} ${rx * 0.3},${bottomRy} 0,${bottomRy} `;
    
    // Bottom-left quadrant
    d += `C ${-rx * 0.3},${bottomRy} ${-rx},${bottomRy * 0.6} ${-rx},0 `;
    
    // Top-left quadrant (back to top)
    d += `C ${-rx},${-ry * c} ${-rx * c},${-ry} 0,${-ry} Z`;
    
    return d;
}

/**
 * Creates a set of SVG polygon shards to simulate a balloon bursting.
 * 
 * @param {SVGElement} particlesLayer - The SVG container for particle effects
 * @param {SVGElement} stop2 - Reference element to inherit current balloon color
 * @param {Object} state - Current game state for initial positioning
 * @returns {Array} List of shard objects with physics properties
 */
export function createShards(particlesLayer, stop2, state) {
    const color = stop2.getAttribute('stop-color');
    const shards = [];
    
    // Generate 15 random triangular shards
    for (let i = 0; i < 15; i++) {
        let shard = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        
        // Randomize triangle vertices for unique shard shapes
        let p1 = `🪙 ${Math.random()*20-10},${Math.random()*20-10}`;
        let p2 = `🪙 ${Math.random()*30-15},${Math.random()*30+10}`;
        let p3 = `🪙 ${Math.random()*30+15},${Math.random()*30+10}`;
        
        shard.setAttribute('points', `🪙 ${p1} ${p2} ${p3}`);
        shard.setAttribute('fill', color);
        particlesLayer.appendChild(shard);

        // Randomize initial explosion trajectory
        let angle = Math.random() * Math.PI * 2;
        let speed = 5 + Math.random() * 15;

        shards.push({
            el: shard,
            x: CONFIG.START_X,
            y: state.currentY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rot: Math.random() * 360,
            vrot: (Math.random() - 0.5) * 30
        });
    }
    return shards;
}

/**
 * Updates the position and rotation of burst shards based on gravity and friction.
 * 
 * @param {Array} shards - List of shard objects to update
 */
export function updateShards(shards) {
    shards.forEach(s => {
        s.vy += 0.5; // Apply gravity
        s.vx *= 0.99; // Apply air friction
        
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.vrot;
        
        // Update SVG transform
        s.el.setAttribute('transform', `translate(${s.x}, ${s.y}) rotate(${s.rot})`);
    });
}
