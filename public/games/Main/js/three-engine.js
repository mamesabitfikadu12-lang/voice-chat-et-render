// ----------------------------------------------------
// THREE.JS 3D CANVAS BOARD & TEXTURE SYSTEM
// ----------------------------------------------------

const bgCanvas = document.getElementById('cosmic_canvas');
const bgCtx = bgCanvas.getContext('2d');
let bgWidth = (bgCanvas.width = window.innerWidth);
let bgHeight = (bgCanvas.height = window.innerHeight);

window.addEventListener('resize', () => {
  bgWidth = bgCanvas.width = window.innerWidth;
  bgHeight = bgCanvas.height = window.innerHeight;
});

const backgroundObjects = [];

// Static premium coins configuration initially matching screenshot positions
const layoutCoins = [
  { rx: 0.94, ry: 0.15, size: 65, opacity: 0.9, rotSpeed: 0.005, speedY: -0.05 },
  { rx: 0.05, ry: 0.22, size: 40, opacity: 0.6, rotSpeed: -0.01, speedY: -0.02 },
  { rx: 0.08, ry: 0.56, size: 45, opacity: 0.85, rotSpeed: 0.012, speedY: -0.04 },
  { rx: 0.94, ry: 0.64, size: 55, opacity: 0.9, rotSpeed: -0.008, speedY: -0.03 },
  { rx: 0.22, ry: 0.94, size: 68, opacity: 0.95, rotSpeed: 0.015, speedY: -0.06 }
];

layoutCoins.forEach((lc) => {
  backgroundObjects.push({
    x: lc.rx * bgWidth,
    y: lc.ry * bgHeight,
    size: lc.size,
    speedY: lc.speedY,
    angle: Math.random() * Math.PI,
    rotSpeed: lc.rotSpeed,
    scaleX: Math.cos(Math.random() * Math.PI),
    type: 'coin',
    opacity: lc.opacity
  });
});

// Ambient extra slow-moving coins
for (let i = 0; i < 4; i++) {
  backgroundObjects.push({
    x: Math.random() * bgWidth,
    y: Math.random() * bgHeight,
    size: 20 + Math.random() * 15,
    speedY: -(0.2 + Math.random() * 0.4),
    angle: Math.random() * Math.PI * 2,
    rotSpeed: 0.005 + Math.random() * 0.01,
    scaleX: Math.random(),
    type: 'coin',
    opacity: 0.4 + Math.random() * 0.3
  });
}

// Sparkly stars background particles
for (let i = 0; i < 35; i++) {
  backgroundObjects.push({
    x: Math.random() * bgWidth,
    y: Math.random() * bgHeight,
    size: 1 + Math.random() * 3,
    speedY: -(0.1 + Math.random() * 0.3),
    angle: Math.random() * Math.PI * 2,
    rotSpeed: 0.05 + Math.random() * 0.05,
    scaleX: 1,
    type: 'sparkle',
    opacity: 0.2 + Math.random() * 0.8
  });
}

// 2D Gold coin renderer
const renderGoldCoin = (c, x, y, r, scaleX, angle) => {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scaleX, 1);

  c.shadowBlur = 15;
  c.shadowColor = 'rgba(250, 204, 21, 0.4)';

  const grad = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, '#eab308');
  grad.addColorStop(1, '#a16207');

  c.fillStyle = grad;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = '#fef08a';
  c.lineWidth = r * 0.1;
  c.beginPath();
  c.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  c.stroke();

  c.fillStyle = '#713f12';
  c.font = `bold ${r * 0.9}px sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('🪙 ', 0, r * 0.05);

  const gleamGrad = c.createLinearGradient(-r, -r, r, r);
  gleamGrad.addColorStop(0, 'rgba(255,255,255,0.0)');
  gleamGrad.addColorStop(0.35, 'rgba(255,255,255,0.0)');
  gleamGrad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  gleamGrad.addColorStop(0.65, 'rgba(255,255,255,0.0)');
  gleamGrad.addColorStop(1, 'rgba(255,255,255,0.0)');
  c.fillStyle = gleamGrad;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  c.restore();
};

// 2D Sparkle renderer
const renderSparkle = (c, x, y, r, angle, opacity) => {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = opacity;

  const grad = c.createRadialGradient(0, 0, 0, 0, 0, r * 4);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.3, 'rgba(192, 132, 252, 0.4)');
  grad.addColorStop(1, 'rgba(192, 132, 252, 0)');

  c.fillStyle = grad;
  c.beginPath();
  c.arc(0, 0, r * 4, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = 'white';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-r * 3, 0); c.lineTo(r * 3, 0);
  c.moveTo(0, -r * 3); c.lineTo(0, r * 3);
  c.stroke();

  c.restore();
};

// Background rendering loop
const runBgLoop = () => {
  bgCtx.clearRect(0, 0, bgWidth, bgHeight);

  // Deep cosmos background gradient
  const bgGrad = bgCtx.createLinearGradient(0, 0, 0, bgHeight);
  bgGrad.addColorStop(0, '#0a0b16');
  bgGrad.addColorStop(0.5, '#0d0726');
  bgGrad.addColorStop(1, '#180738');
  bgCtx.fillStyle = bgGrad;
  bgCtx.fillRect(0, 0, bgWidth, bgHeight);

  for (let i = 0; i < backgroundObjects.length; i++) {
    const item = backgroundObjects[i];

    item.y += item.speedY;
    item.angle += item.rotSpeed;

    if (item.type === 'coin') {
      item.scaleX = Math.sin(item.angle);
    }

    if (item.y < -item.size * 2) {
      item.y = bgHeight + item.size * 2;
      item.x = Math.random() * bgWidth;
    }

    if (item.type === 'coin') {
      bgCtx.save();
      bgCtx.globalAlpha = item.opacity;
      renderGoldCoin(bgCtx, item.x, item.y, item.size / 2, item.scaleX, item.angle * 0.2);
      bgCtx.restore();
    } else {
      renderSparkle(bgCtx, item.x, item.y, item.size, item.angle, item.opacity);
    }
  }

  requestAnimationFrame(runBgLoop);
};

runBgLoop();

// Trigger explosion particles of shiny metallic coins upwards
window.triggerCoinExplosion = () => {
  const particlesCount = 35;
  const tempParticles = [];

  for (let i = 0; i < particlesCount; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.25;
    const force = 10 + Math.random() * 15;
    tempParticles.push({
      x: bgWidth / 2 + (Math.random() - 0.5) * 60,
      y: bgHeight - 120,
      size: 15 + Math.random() * 20,
      speedY: Math.sin(angle) * force,
      angle: Math.random() * Math.PI * 2,
      rotSpeed: 0.1 + Math.random() * 0.3,
      scaleX: Math.random(),
      type: 'coin',
      opacity: 0.95
    });
  }

  backgroundObjects.unshift(...tempParticles);

  setTimeout(() => {
    // Collect active exploded particles over time
    for (let i = backgroundObjects.length - 1; i >= 0; i--) {
      if (backgroundObjects[i].opacity > 0.8 && backgroundObjects[i].speedY < -4) {
        backgroundObjects.splice(i, 1);
      }
    }
  }, 2000);
};

// Rounded Filleted Cube Box Generator formula
function createRoundedBoxGeometry(width, height, depth, radius, segments) {
  const geometry = new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
  const positionAttribute = geometry.attributes.position;
  const normalAttribute = geometry.attributes.normal;
  
  const halfW = width / 2;
  const halfH = height / 2;
  const halfD = depth / 2;

  const tempPos = new THREE.Vector3();

  for (let i = 0; i < positionAttribute.count; i++) {
    tempPos.fromBufferAttribute(positionAttribute, i);

    const innerX = Math.min(Math.max(tempPos.x, -halfW + radius), halfW - radius);
    const innerY = Math.min(Math.max(tempPos.y, -halfH + radius), halfH - radius);
    const innerZ = Math.min(Math.max(tempPos.z, -halfD + radius), halfD - radius);

    const dx = tempPos.x - innerX;
    const dy = tempPos.y - innerY;
    const dz = tempPos.z - innerZ;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (dist > 0) {
      const newX = innerX + (dx / dist) * radius;
      const newY = innerY + (dy / dist) * radius;
      const newZ = innerZ + (dz / dist) * radius;
      positionAttribute.setXYZ(i, newX, newY, newZ);

      const normX = dx / dist;
      const normY = dy / dist;
      const normZ = dz / dist;
      normalAttribute.setXYZ(i, normX, normY, normZ);
    }
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// Render 2D Canvas animal dice face textures dynamically
const drawAnimalFaceTexture = (animalId, bodyColor, size = 256) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, size, size);

  // Volumetric 3D clay glosses Paint
  const volumeGrad = ctx.createRadialGradient(size * 0.32, size * 0.32, size * 0.1, size * 0.5, size * 0.5, size * 0.68);
  volumeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  volumeGrad.addColorStop(0.5, 'rgba(242, 246, 250, 0.55)');
  volumeGrad.addColorStop(1, 'rgba(210, 216, 228, 0.85)');
  ctx.fillStyle = volumeGrad;
  ctx.fillRect(0, 0, size, size);

  // High-fidelity golden outline fillet
  const goldGradRef = ctx.createLinearGradient(0, 0, size, size);
  goldGradRef.addColorStop(0, '#fef08a');
  goldGradRef.addColorStop(0.2, '#eab308');
  goldGradRef.addColorStop(0.45, '#ca8a04');
  goldGradRef.addColorStop(0.7, '#854d0e');
  goldGradRef.addColorStop(0.88, '#fef08a');
  goldGradRef.addColorStop(1, '#a16207');

  ctx.strokeStyle = goldGradRef;
  ctx.lineWidth = size * 0.06;
  ctx.strokeRect(size * 0.035, size * 0.035, size * 0.93, size * 0.93);

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
  ctx.lineWidth = size * 0.012;
  ctx.strokeRect(size * 0.055, size * 0.055, size * 0.89, size * 0.89);

  ctx.strokeStyle = 'rgba(115, 74, 5, 0.32)';
  ctx.lineWidth = size * 0.008;
  ctx.strokeRect(size * 0.065, size * 0.065, size * 0.87, size * 0.87);

  const innerRecess = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.44);
  innerRecess.addColorStop(0, 'rgba(255, 255, 255, 0)');
  innerRecess.addColorStop(0.75, 'rgba(0, 0, 0, 0.01)');
  innerRecess.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  ctx.fillStyle = innerRecess;
  ctx.fillRect(size * 0.07, size * 0.07, size * 0.86, size * 0.86);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(0.95, 0.95);

  const img = window.preloadedImages[animalId];
  if (img) {
    const imgSize = 185;
    ctx.drawImage(img, -imgSize/2, -imgSize/2, imgSize, imgSize);
  } else {
    const animalInfo = window.ANIMALS[animalId];
    const emoji = animalInfo ? animalInfo.label : '🛰️';
    ctx.font = '165px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillText(emoji, 0, 0);
  }

  ctx.restore();
  return canvas;
};

// Map of symbols to 6 cube faces: 0 (+X), 1 (-X), 2 (+Y), 3 (-Y), 4 (+Z, FRONT), 5 (-Z, BACK)
window.FACE_SYMBOL_MAP_6 = ['astronaut', 'earth', 'jupiter', 'alian', 'setalite', 'wild'];

// Exact 3D faces orientations Euler angles - All aligned perfectly upright to standard orientation
function getTargetEuler(animal) {
  const faceIdx = window.FACE_SYMBOL_MAP_6.indexOf(animal);
  if (faceIdx === 4) { // setalite (+Z) -> FRONT
    return new THREE.Euler(0, 0, 0);
  } else if (faceIdx === 5) { // wild (-Z) -> Turn 180 deg around Y
    return new THREE.Euler(0, Math.PI, 0);
  } else if (faceIdx === 0) { // astronaut (+X) -> Turn 90 deg right around Y
    return new THREE.Euler(0, -Math.PI / 2, 0);
  } else if (faceIdx === 1) { // earth (-X) -> Turn 90 deg left around Y
    return new THREE.Euler(0, Math.PI / 2, 0);
  } else if (faceIdx === 2) { // jupiter (+Y) -> Turn 90 deg down around X
    return new THREE.Euler(Math.PI / 2, 0, 0);
  } else if (faceIdx === 3) { // alian (-Y) -> Turn 90 deg up around X
    return new THREE.Euler(-Math.PI / 2, 0, 0);
  }
  return new THREE.Euler(0, 0, 0);
}

const container = document.getElementById('canvas_container');
window.renderer = null;
window.scene = null;
window.camera = null;
window.meshes = [];
const animalMaterials = {};

// Active slot dynamic timers and anim counters
window.spinStartTimes = Array(9).fill(0);
window.spinDurations = Array(9).fill(0);
const stopStartQuats = Array(9).fill(null);
window.stopTriggered = false;
let lastAudioTrigger = 0;

window.initThreeEngine = () => {
  const w = container.clientWidth;
  const h = container.clientHeight;

  window.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  window.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  window.renderer.setSize(w, h);
  container.appendChild(window.renderer.domElement);

  const aspect = w / h;
  const targetSize = 3.22;
  let camW, camH;
  if (aspect >= 1) {
    camH = targetSize;
    camW = targetSize * aspect;
  } else {
    newCamW = targetSize;
    newCamH = targetSize / aspect;
    camW = targetSize;
    camH = targetSize / aspect;
  }

  window.camera = new THREE.OrthographicCamera(
    -camW / 2, camW / 2,
    camH / 2, -camH / 2,
    0.1, 100
  );
  window.camera.position.set(0, 0, 5);
  window.camera.lookAt(0, 0, 0);

  window.scene = new THREE.Scene();

  const ambientLight = new THREE.AmbientLight(0xffffff, 1.25);
  window.scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
  dirLight.position.set(2.5, 4.0, 5.0);
  window.scene.add(dirLight);

  const fillLight = new THREE.PointLight(0x818cf8, 0.45, 10);
  fillLight.position.set(-3, -2, -3);
  window.scene.add(fillLight);

  // Bake white porcelain materials inside active runtime cache
  window.ANIMAL_ORDER.forEach((item) => {
    const tc = drawAnimalFaceTexture(item, '#ffffff', 256);
    const texture = new THREE.CanvasTexture(tc);
    texture.anisotropy = window.renderer.capabilities.getMaxAnisotropy();
    texture.colorSpace = THREE.SRGBColorSpace;

    animalMaterials[item] = new THREE.MeshBasicMaterial({
      map: texture
    });
  });

  const geometry = createRoundedBoxGeometry(0.96, 0.96, 0.96, 0.22, 12);
  const spacingX = 1.08;
  const spacingY = 1.08;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const initialAnimal = window.diceResults[idx];
      
      const faceMats = FACE_SYMBOL_MAP_6.map(sym => animalMaterials[sym]);
      const mesh = new THREE.Mesh(geometry, faceMats);
      const posX = (col - 1) * spacingX;
      const posY = -(row - 1) * spacingY;
      mesh.position.set(posX, posY, 0);

      const initialRot = getTargetEuler(initialAnimal);
      mesh.rotation.copy(initialRot);

      window.scene.add(mesh);
      window.meshes.push(mesh);
    }
  }

  const handleResize = () => {
    const rw = container.clientWidth;
    const rh = container.clientHeight;
    window.renderer.setSize(rw, rh);

    const newAspect = rw / rh;
    let newCamW, newCamH;
    if (newAspect >= 1) {
      newCamH = targetSize;
      newCamW = targetSize * newAspect;
    } else {
      newCamW = targetSize;
      newCamH = targetSize / newAspect;
    }
    window.camera.left = -newCamW / 2;
    window.camera.right = newCamW / 2;
    window.camera.top = newCamH / 2;
    window.camera.bottom = -newCamH / 2;
    window.camera.updateProjectionMatrix();
  };

  const resizeObserver = new ResizeObserver(() => handleResize());
  resizeObserver.observe(container);

  // Dynamic ticking simulation loop
  const tick = () => {
    const now = performance.now();
    let allCompleted = true;

    for (let i = 0; i < 9; i++) {
      const mesh = window.meshes[i];
      if (!mesh) continue;

      if (window.isSpinning) {
        mesh.scale.set(1, 1, 1); // Reset scale during dynamic spin

        const elapsed = now - window.spinStartTimes[i];
        const duration = window.spinDurations[i];

        const col = i % 3;
        const row = Math.floor(i / 3);
        const origX = (col - 1) * 1.08;
        const origY = -(row - 1) * 1.08;
        const shakeFreq = 0.025;

        if (elapsed < duration) {
          allCompleted = false;
          
          const speedX = 0.015 + (i % 3) * 0.004;
          const speedY = 0.019 + ((i + 1) % 3) * 0.005;
          const speedZ = 0.013 + ((i + 2) % 3) * 0.003;

          const angleX = elapsed * speedX;
          const angleY = elapsed * speedY;
          const angleZ = elapsed * speedZ;

          const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angleX);
          const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angleY);
          const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angleZ);

          const tumbleQuat = new THREE.Quaternion().copy(qX).multiply(qY).multiply(qZ);
          mesh.quaternion.copy(tumbleQuat);

          const bounceZ = Math.sin(elapsed * 0.018 + i) * 0.12;
          const wiggleX = Math.sin(elapsed * shakeFreq + i) * 0.04;
          const wiggleY = Math.cos(elapsed * (shakeFreq * 1.2) - i) * 0.04;
          mesh.position.set(origX + wiggleX, origY + wiggleY, bounceZ);

          if (now - lastAudioTrigger > 95) {
            window.AudioEngine.playTumble();
            lastAudioTrigger = now;
          }
        } else {
          const targetAnimal = window.diceResults[i];
          const targetRot = getTargetEuler(targetAnimal);
          const targetQuat = new THREE.Quaternion().setFromEuler(targetRot);

          if (!stopStartQuats[i]) {
            stopStartQuats[i] = mesh.quaternion.clone();
          }

          const stopEaseDuration = window.spinSpeedMode === 'instant' ? 120 : (window.spinSpeedMode === 'turbo' ? 320 : 600);
          const t = Math.min(1, (elapsed - duration) / stopEaseDuration);
          const easeT = 1 - Math.pow(1 - t, 3); //Decelerating ease

          mesh.quaternion.copy(stopStartQuats[i]).slerp(targetQuat, easeT);

          const lastSpinElapsed = duration;
          const endBounceZ = Math.sin(lastSpinElapsed * 0.018 + i) * 0.12;
          const endWiggleX = Math.sin(lastSpinElapsed * shakeFreq + i) * 0.04;
          const endWiggleY = Math.cos(lastSpinElapsed * (shakeFreq * 1.2) - i) * 0.04;

          const currentWiggleX = endWiggleX * (1 - easeT);
          const currentWiggleY = endWiggleY * (1 - easeT);
          const currentBounceZ = endBounceZ * (1 - easeT);

          mesh.position.set(origX + currentWiggleX, origY + currentWiggleY, currentBounceZ);

          if (t < 1) {
            allCompleted = false;
          } else {
            mesh.quaternion.copy(targetQuat);
            mesh.position.set(origX, origY, 0);
          }
        }
      } else {
        // Heartbeat animation for matching/winning cubes in real-time
        const col = i % 3;
        const row = Math.floor(i / 3);
        const origX = (col - 1) * 1.08;
        const origY = -(row - 1) * 1.08;

        if (window.winningMeshIndices && window.winningMeshIndices.includes(i)) {
          const cycleMs = 1200; // Double-bump heartbeat cycle duration
          const progress = (now % cycleMs) / cycleMs;

          let scaleX = 1;
          let scaleY = 1;
          let scaleZ = 1;
          let jumpOffsetY = 0;
          let jumpOffsetZ = 0;

          if (progress < 0.14) {
            // First main beat: stretchy upward leap
            const tNorm = progress / 0.14;
            const wave = Math.sin(tNorm * Math.PI);
            scaleY = 1 + wave * 0.28; 
            scaleX = 1 - wave * 0.09; 
            scaleZ = 1 - wave * 0.09;
            jumpOffsetY = wave * 0.38; 
            jumpOffsetZ = wave * 0.18; 
          } else if (progress < 0.22) {
            // First beat landing: squashing downwards flat
            const tNorm = (progress - 0.14) / 0.08;
            const wave = Math.sin(tNorm * Math.PI);
            scaleY = 1 - wave * 0.14; 
            scaleX = 1 + wave * 0.11; 
            scaleZ = 1 + wave * 0.11;
            jumpOffsetY = -wave * 0.07;
          } else if (progress < 0.34) {
            // Second smaller beat: soft rapid secondary leap
            const tNorm = (progress - 0.22) / 0.12;
            const wave = Math.sin(tNorm * Math.PI);
            scaleY = 1 + wave * 0.18;
            scaleX = 1 - wave * 0.06;
            scaleZ = 1 - wave * 0.06;
            jumpOffsetY = wave * 0.22;
            jumpOffsetZ = wave * 0.09;
          } else if (progress < 0.42) {
            // Second beat landing: soft settle squash
            const tNorm = (progress - 0.34) / 0.08;
            const wave = Math.sin(tNorm * Math.PI);
            scaleY = 1 - wave * 0.08;
            scaleX = 1 + wave * 0.06;
            scaleZ = 1 + wave * 0.06;
            jumpOffsetY = -wave * 0.04;
          }

          mesh.scale.set(scaleX, scaleY, scaleZ);
          mesh.position.set(origX, origY + jumpOffsetY, jumpOffsetZ);
        } else {
          // Normal static cubes
          mesh.scale.set(1, 1, 1);
          mesh.position.set(origX, origY, 0);
        }
      }
    }

    if (window.isSpinning && allCompleted && !window.stopTriggered) {
      window.stopTriggered = true;
      setTimeout(() => {
        window.isSpinning = false;
        window.evaluateGameRound();
      }, 120);
    }

    window.renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };

  tick();
};

// ----------------------------------------------------
// THUNDER STRIKE WINNING PATH ANIMATOR
// ----------------------------------------------------
let lightningInterval = null;

window.clearLightning = () => {
  if (lightningInterval) {
    clearInterval(lightningInterval);
    lightningInterval = null;
  }
  const svg = document.getElementById('lightning_svg');
  if (svg) {
    const defs = svg.querySelector('defs');
    svg.innerHTML = '';
    if (defs) svg.appendChild(defs);
  }
};

function generateLightningPath(x1, y1, x2, y2, segments = 6, displacement = 12) {
  let path = `M ${x1} ${y1}`;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.hypot(dx, dy);
  
  if (distance === 0) return path;

  const nx = -dy / distance;
  const ny = dx / distance;
  
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    
    const amp = displacement * Math.sin(Math.PI * t);
    const offset = (Math.random() - 0.5) * 2 * amp;
    
    const px = bx + nx * offset;
    const py = by + ny * offset;
    
    path += ` L ${px} ${py}`;
  }
  
  path += ` L ${x2} ${y2}`;
  return path;
}

function getMeshSVGCoords(mesh) {
  if (!mesh) return null;
  const tempV = new THREE.Vector3();
  mesh.getWorldPosition(tempV);
  tempV.project(window.camera);
  
  const canvasElement = window.renderer.domElement;
  const canvasRect = canvasElement.getBoundingClientRect();
  const svg = document.getElementById('lightning_svg');
  if (!svg) return null;
  const svgRect = svg.getBoundingClientRect();
  
  const cx = (tempV.x * 0.5 + 0.5) * canvasRect.width;
  const cy = (tempV.y * -0.5 + 0.5) * canvasRect.height;
  
  const svgX = canvasRect.left - svgRect.left + cx;
  const svgY = canvasRect.top - svgRect.top + cy;
  
  return { x: svgX, y: svgY };
}

window.drawThunderStrikes = (hits) => {
  window.clearLightning();
  const svg = document.getElementById('lightning_svg');
  if (!svg || hits.length === 0) return;

  const svgRect = svg.getBoundingClientRect();
  if (svgRect.width === 0 || svgRect.height === 0) return;

  lightningInterval = setInterval(() => {
    const defs = svg.querySelector('defs');
    svg.innerHTML = '';
    if (defs) svg.appendChild(defs);

    hits.forEach((hit) => {
      const points = hit.indices.map(idx => {
        const mesh = window.meshes[idx];
        return getMeshSVGCoords(mesh);
      }).filter(p => p !== null);

      if (points.length < 2) return;

      // Ensure points are sorted left-to-right (horizontal orientation alignment)
      points.sort((a, b) => a.x - b.x);

      for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i];
        const p2 = points[i + 1];

        const lightningPathD = generateLightningPath(p1.x, p1.y, p2.x, p2.y, 6, 12);

        const colors = ["#22d3ee", "#38bdf8", "#fde047", "#facc15"];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];

        // Glow Layer Path
        const outerPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        outerPath.setAttribute("d", lightningPathD);
        outerPath.setAttribute("stroke", randomColor);
        outerPath.setAttribute("stroke-width", "6");
        outerPath.setAttribute("stroke-linecap", "round");
        outerPath.setAttribute("stroke-linejoin", "round");
        outerPath.setAttribute("fill", "none");
        outerPath.setAttribute("filter", "url(#glow_lightning)");
        outerPath.setAttribute("opacity", (Math.random() * 0.5 + 0.5).toFixed(2));

        // Central white core path
        const innerPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        innerPath.setAttribute("d", lightningPathD);
        innerPath.setAttribute("stroke", "#ffffff");
        innerPath.setAttribute("stroke-width", "2");
        innerPath.setAttribute("stroke-linecap", "round");
        innerPath.setAttribute("stroke-linejoin", "round");
        innerPath.setAttribute("fill", "none");
        innerPath.setAttribute("opacity", "1");

        svg.appendChild(outerPath);
        svg.appendChild(innerPath);

        // Branch sparks
        if (Math.random() > 0.4) {
          const bCount = Math.floor(Math.random() * 2) + 1;
          for (let b = 0; b < bCount; b++) {
            const t = Math.random() * 0.6 + 0.2;
            const bx = p1.x + (p2.x - p1.x) * t;
            const by = p1.y + (p2.y - p1.y) * t;
            const angle = Math.random() * Math.PI * 2;
            const len = Math.random() * 25 + 10;
            const endX = bx + Math.cos(angle) * len;
            const endY = by + Math.sin(angle) * len;

            const branchD = generateLightningPath(bx, by, endX, endY, 4, 6);
            const branchPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            branchPath.setAttribute("d", branchD);
            branchPath.setAttribute("stroke", randomColor);
            branchPath.setAttribute("stroke-width", "1.5");
            branchPath.setAttribute("stroke-linecap", "round");
            branchPath.setAttribute("stroke-linejoin", "round");
            branchPath.setAttribute("fill", "none");
            branchPath.setAttribute("opacity", "0.85");
            svg.appendChild(branchPath);
          }
        }
      }
    });
  }, 50);
};

// Reset 3D dice orientation to match initial template rendering state
window.resetThreeDiceToInitial = () => {
  stopStartQuats.fill(null);
  for (let i = 0; i < 9; i++) {
    const mesh = window.meshes[i];
    if (mesh) {
      const initialAnimal = window.INITIAL_DICE[i];
      const initialRot = getTargetEuler(initialAnimal);
      mesh.rotation.copy(initialRot);
      mesh.position.set(((i % 3) - 1) * 1.08, -(Math.floor(i / 3) - 1) * 1.08, 0);
    }
  }
};
