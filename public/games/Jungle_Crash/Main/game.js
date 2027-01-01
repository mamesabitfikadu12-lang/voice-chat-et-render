import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Initialize Icons
lucide.createIcons();

// --- UI Elements ---
const loadingScreen = document.getElementById('loading-screen');
const loaderBarFill = document.getElementById('loader-bar-fill');
const loaderStatus = document.getElementById('loader-status');
const loaderPercentage = document.getElementById('loader-percentage');

const balanceEl = document.getElementById('balance');
const betAmountInput = document.getElementById('bet-amount');
const placeBetBtn = document.getElementById('place-bet-btn');
const multiplierDisplay = document.getElementById('multiplier-display');
const multiplierValueEl = document.getElementById('multiplier-value');
const cashoutPanel = document.getElementById('cashout-panel');
const cashoutBtn = document.getElementById('cashout-btn');
const cashoutAmountEl = document.getElementById('cashout-amount');
const overlay = document.getElementById('overlay');
const resultTitle = document.getElementById('result-title');
const resultMultiplier = document.getElementById('result-multiplier');
const winAmountEl = document.getElementById('win-amount');
const nextRoundBtn = document.getElementById('next-round-btn');
const howToModal = document.getElementById('how-to-play-modal');
const closeHowTo = document.getElementById('close-how-to');
const soundToggle = document.getElementById('sound-toggle');
const resetBalanceBtn = document.getElementById('reset-balance-btn');
const autoCashoutInput = document.getElementById('auto-cashout');
const autoCashoutEnabled = document.getElementById('auto-cashout-enabled');

// --- Constants & Config ---
const CONFIG = {
    RUN_SPEED: 20,
    JUNGLE_WIDTH: 50,
    TREE_COUNT: 120,
    CHARACTER_URL: 'https://threejs.org/examples/models/gltf/Soldier.glb',
    SKY_BLUE: 0x87ceeb,
    PATH_COLOR: 0x8b7355,
    GRASS_COLOR: 0x2d5a27,
    INITIAL_BALANCE: ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0)),
    HOUSE_EDGE: 0.03 // 3% house edge
};

// --- Game State ---
const STATE = {
    IDLE: 'IDLE',
    BETTING: 'BETTING',
    RUNNING: 'RUNNING',
    CRASHED: 'CRASHED'
};

let currentState = STATE.IDLE;
let balance = CONFIG.INITIAL_BALANCE;
let currentBet = 0;
let currentMultiplier = 1.0;
let crashPoint = 0;
let isSoundEnabled = true;
let lastTime = performance.now();
let playerModel = null;
let mixer = null;
let runAction = null;
let idleAction = null;
const trees = [];

// Dynamic RTP State
let sessionProfit = 0;
let totalWagered = 0;

// Provably Fair State
let serverSeed = Math.random().toString(36).substring(2, 15);

// --- Loading Logic ---
function updateLoader(percent, status) {
    if (loaderBarFill) loaderBarFill.style.width = percent + '%';
    if (loaderPercentage) loaderPercentage.innerText = Math.round(percent) + '%';
    if (status && loaderStatus) loaderStatus.innerText = status;
}

const loadingManager = new THREE.LoadingManager();
loadingManager.onProgress = (url, loaded, total) => {
    const p = (loaded / total) * 100;
    updateLoader(40 + p * 0.5, "Loading Assets...");
};
loadingManager.onLoad = () => {
    updateLoader(100, "Ready!");
    setTimeout(() => {
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => loadingScreen.remove(), 800);
        }
    }, 500);
};

// --- Three.js Setup ---
updateLoader(10, "Creating World...");
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.SKY_BLUE);
scene.fog = new THREE.FogExp2(CONFIG.SKY_BLUE, 0.01);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 6, 15);
camera.lookAt(0, 2, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('game-container').appendChild(renderer.domElement);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);
const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.2);
sunLight.position.set(30, 50, 20);
sunLight.castShadow = true;
scene.add(sunLight);

// --- Environment ---
updateLoader(20, "Creating Environment...");
const groundGeo = new THREE.PlaneGeometry(CONFIG.JUNGLE_WIDTH, 1200);
const groundMat = new THREE.MeshStandardMaterial({ color: CONFIG.GRASS_COLOR });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const pathGeo = new THREE.PlaneGeometry(8, 1200);
const pathMat = new THREE.MeshStandardMaterial({ color: CONFIG.PATH_COLOR });
const path = new THREE.Mesh(pathGeo, pathMat);
path.rotation.x = -Math.PI / 2;
path.position.y = 0.02;
path.receiveShadow = true;
scene.add(path);

function createTree(z) {
    const tree = new THREE.Group();
    const trunkHeight = 8 + Math.random() * 4;
    const trunkGeo = new THREE.CylinderGeometry(0.4, 0.6, trunkHeight, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d3b2f });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let i = 0; i < 4; i++) {
        const foliageGeo = new THREE.SphereGeometry(3 - i * 0.5, 8, 8);
        const foliageMat = new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x1a4a1a : 0x2d5a27 });
        const foliage = new THREE.Mesh(foliageGeo, foliageMat);
        foliage.position.y = trunkHeight + i * 2;
        foliage.scale.set(1.8, 1, 1.8);
        foliage.castShadow = true;
        tree.add(foliage);
    }

    let x = (Math.random() - 0.5) * CONFIG.JUNGLE_WIDTH;
    while (Math.abs(x) < 7) x = (Math.random() - 0.5) * CONFIG.JUNGLE_WIDTH;
    tree.position.set(x, 0, z);
    scene.add(tree);
    trees.push(tree);
}

updateLoader(30, "Growing Jungle...");
for (let i = 0; i < CONFIG.TREE_COUNT; i++) createTree(-i * 10);

// --- Character ---
updateLoader(40, "Loading Character...");
const loader = new GLTFLoader(loadingManager);
loader.load(CONFIG.CHARACTER_URL, (gltf) => {
    playerModel = gltf.scene;
    playerModel.scale.set(2.2, 2.2, 2.2);
    playerModel.traverse(child => { 
        if (child.isMesh) {
            child.castShadow = true;
            if (child.material) {
                child.material = child.material.clone();
                child.material.color.set(0xff3333);
                child.material.metalness = 0.5;
                child.material.roughness = 0.2;
            }
        }
    });
    scene.add(playerModel);

    mixer = new THREE.AnimationMixer(playerModel);
    const runClip = THREE.AnimationClip.findByName(gltf.animations, 'Run');
    const idleClip = THREE.AnimationClip.findByName(gltf.animations, 'Idle');
    if (runClip) runAction = mixer.clipAction(runClip);
    if (idleClip) {
        idleAction = mixer.clipAction(idleClip);
        idleAction.play();
    }
});

// --- Casino Logic ---
function calculateCrashPoint() {
    let baseHouseEdge = CONFIG.HOUSE_EDGE;
    const currentRTP = totalWagered > 0 ? (totalWagered + sessionProfit) / totalWagered : 0.97;
    const deviation = currentRTP - 0.97;
    const dynamicEdge = Math.max(0.01, Math.min(0.10, baseHouseEdge + deviation * 0.5));
    const rtpAdjustment = 1 - dynamicEdge;
    const random = Math.random();
    const point = Math.max(1.0, rtpAdjustment / (1 - random));
    return Math.floor(point * 100) / 100;
}

function updateBalance(amount) {
    balance += amount;
    balanceEl.innerText = balance.toFixed(2);
    gsap.from(balanceEl, { scale: 1.2, duration: 0.2 });
}

placeBetBtn.addEventListener('click', () => {
    const bet = parseFloat(betAmountInput.value);
    if (isNaN(bet) || bet <= 0 || bet > balance) {
        alert("Invalid bet amount");
        return;
    }

    SFX.click();
    currentBet = bet;
    totalWagered += bet;
    updateBalance(-bet);
    startRound();
});

function startRound() {
    SFX.start();
    currentState = STATE.RUNNING;
    currentMultiplier = 1.0;
    lastTick = 10;
    crashPoint = calculateCrashPoint();
    
    gsap.to('#betting-panel', { y: 100, opacity: 0, duration: 0.5 });
    multiplierDisplay.style.display = 'block';
    cashoutPanel.style.display = 'block';
    
    if (idleAction) idleAction.stop();
    if (runAction) runAction.play();
    
    lastTime = performance.now();
}

cashoutBtn.addEventListener('click', () => {
    if (currentState !== STATE.RUNNING) return;
    
    SFX.cashout();
    const winAmount = currentBet * currentMultiplier;
    sessionProfit += (winAmount - currentBet);
    updateBalance(winAmount);
    
    currentState = STATE.IDLE;
    cashoutPanel.style.display = 'none';
    showResult("Cashed Out!", currentMultiplier, winAmount, true);
});

function showResult(title, multiplier, winAmount, isWin) {
    resultTitle.innerText = title;
    resultMultiplier.innerText = multiplier.toFixed(2) + 'x';
    winAmountEl.innerText = isWin ? '+🪙 ' + winAmount.toFixed(2) : '-🪙 ' + currentBet.toFixed(2);
    winAmountEl.className = isWin ? 'win-amount' : 'win-amount lose-text';
    
    overlay.style.display = 'flex';
    gsap.from(".result-card", { scale: 0.8, opacity: 0, duration: 0.5, ease: "back.out" });
}

nextRoundBtn.addEventListener('click', () => {
    SFX.click();
    overlay.style.display = 'none';
    resetGame();
});

function resetGame() {
    currentState = STATE.IDLE;
    currentMultiplier = 1.0;
    multiplierDisplay.style.display = 'none';
    cashoutPanel.style.display = 'none';
    gsap.to('#betting-panel', { y: 0, opacity: 1, duration: 0.5 });
    
    if (runAction) runAction.stop();
    if (idleAction) idleAction.play();
    
    if (playerModel) {
        playerModel.position.set(0, 0, 0);
        playerModel.rotation.set(0, 0, 0);
    }
    trees.forEach((tree, i) => tree.position.z = -i * 10);
    serverSeed = Math.random().toString(36).substring(2, 15);
}

// --- Audio ---
let audioCtx;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playSound(freq, type, duration, vol, ramp = true) {
    if (!isSoundEnabled) return;
    initAudio();
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
        if (ramp) {
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        }
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
        console.warn("Audio error:", e);
    }
}

function playNoise(duration, vol) {
    if (!isSoundEnabled) return;
    initAudio();
    try {
        const bufferSize = audioCtx.sampleRate * duration;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, audioCtx.currentTime);
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(vol, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start();
        noise.stop(audioCtx.currentTime + duration);
    } catch (e) {}
}

const SFX = {
    click: () => playSound(600, 'sine', 0.1, 0.3),
    start: () => {
        playSound(200, 'triangle', 0.3, 0.5);
        setTimeout(() => playSound(300, 'triangle', 0.3, 0.4), 100);
        setTimeout(() => playSound(400, 'triangle', 0.3, 0.3), 200);
    },
    cashout: () => {
        playSound(523.25, 'sine', 0.5, 0.6); // C5
        setTimeout(() => playSound(659.25, 'sine', 0.5, 0.5), 100); // E5
        setTimeout(() => playSound(783.99, 'sine', 0.5, 0.4), 200); // G5
        setTimeout(() => playSound(1046.50, 'sine', 0.8, 0.6), 300); // C6
    },
    crash: () => {
        playSound(60, 'sine', 1.0, 0.8);
        playSound(30, 'triangle', 1.0, 0.6);
        playNoise(1.5, 0.4);
    },
    tick: (freq) => playSound(freq, 'sine', 0.05, 0.1),
    wind: () => playNoise(0.2, 0.15)
};

let lastTick = 0;
function animate(time) {
    requestAnimationFrame(animate);
    const delta = (time - lastTime) / 1000;
    lastTime = time;

    if (mixer) mixer.update(delta);

    if (currentState === STATE.RUNNING || (currentState === STATE.IDLE && runAction?.isRunning())) {
        const moveZ = CONFIG.RUN_SPEED * delta;
        trees.forEach(tree => {
            tree.position.z += moveZ;
            if (tree.position.z > 30) {
                tree.position.z -= CONFIG.TREE_COUNT * 10;
                let x = (Math.random() - 0.5) * CONFIG.JUNGLE_WIDTH;
                while (Math.abs(x) < 7) x = (Math.random() - 0.5) * CONFIG.JUNGLE_WIDTH;
                tree.position.x = x;
            }
        });

        if (currentState === STATE.RUNNING) {
            const growthRate = 0.05 * Math.pow(currentMultiplier, 1.25);
            currentMultiplier += delta * growthRate;
            multiplierValueEl.innerText = currentMultiplier.toFixed(2) + 'x';
            cashoutAmountEl.innerText = '🪙 ' + (currentBet * currentMultiplier).toFixed(2);

            const currentTick = Math.floor(currentMultiplier * 10);
            if (currentTick > lastTick) {
                SFX.tick(400 + (currentMultiplier * 20));
                if (currentTick % 2 === 0) SFX.wind();
                lastTick = currentTick;
            }

            const autoEnabled = autoCashoutEnabled.checked;
            const autoCashoutValue = parseFloat(autoCashoutInput.value);
            if (autoEnabled && !isNaN(autoCashoutValue) && currentMultiplier >= autoCashoutValue) {
                cashoutBtn.click();
            }

            if (currentMultiplier >= crashPoint) {
                crash();
            }
        }

        const px = playerModel?.position.x || 0;
        const py = playerModel?.position.y || 0;
        const pz = playerModel?.position.z || 0;
        const targetCamPos = new THREE.Vector3(px, py + 6, pz + 15);
        camera.position.lerp(targetCamPos, 0.05);
        camera.lookAt(px, py + 2, pz - 5);
    }

    if (currentState === STATE.CRASHED) {
        if (playerModel && playerModel.rotation.x > -Math.PI / 2) {
            playerModel.rotation.x -= delta * 2;
            playerModel.position.y -= delta * 1.5;
            playerModel.position.z -= delta * 1; 
            if (playerModel.position.y < 0.2) playerModel.position.y = 0.2;
        }
    }

    renderer.render(scene, camera);
}

function crash() {
    if (currentState === STATE.RUNNING) {
        sessionProfit -= currentBet;
    }
    currentState = STATE.CRASHED;
    if (runAction) runAction.stop();
    multiplierValueEl.style.color = 'var(--neon-red)';
    cashoutPanel.style.display = 'none';
    SFX.crash();
    setTimeout(() => {
        if (overlay.style.display !== 'flex') {
            showResult("Out of breath!", crashPoint, 0, false);
        }
    }, 1000);
}

document.getElementById('rules-btn').addEventListener('click', () => howToModal.style.display = 'block');
closeHowTo.addEventListener('click', () => howToModal.style.display = 'none');

soundToggle.addEventListener('click', () => {
    isSoundEnabled = !isSoundEnabled;
    soundToggle.innerHTML = `<i data-lucide="${isSoundEnabled ? 'volume-2' : 'volume-x'}" size="20"></i>`;
    lucide.createIcons();
});

resetBalanceBtn.addEventListener('click', () => {
    SFX.click();
    if (currentState !== STATE.IDLE) return;
    balance = CONFIG.INITIAL_BALANCE;
    balanceEl.innerText = balance.toFixed(2);
    gsap.from(balanceEl, { scale: 1.5, duration: 0.3, ease: "back.out" });
});

document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        SFX.click();
        const action = btn.getAttribute('data-action');
        let currentVal = parseFloat(betAmountInput.value) || 0;
        switch(action) {
            case 'min': currentVal = 1; break;
            case 'half': currentVal = Math.max(1, Math.floor(currentVal / 2)); break;
            case 'double': currentVal = Math.min(balance, currentVal * 2); break;
            case 'max': currentVal = balance; break;
        }
        betAmountInput.value = Math.floor(currentVal);
    });
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
