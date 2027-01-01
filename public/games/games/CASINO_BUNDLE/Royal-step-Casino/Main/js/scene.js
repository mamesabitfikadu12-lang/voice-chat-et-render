/**
 * @fileoverview 3D scene management with Three.js
 * @module SceneManager
 */

/**
 * Manages 3D scene, animations, and WebGL rendering
 * @class
 */
export class SceneManager {
    /**
     * Create scene manager
     * @constructor
     */
    constructor() {
        /** @private @type {THREE.Scene|null} */
        this.scene = null;
        
        /** @private @type {THREE.PerspectiveCamera|null} */
        this.camera = null;
        
        /** @private @type {THREE.WebGLRenderer|null} */
        this.renderer = null;
        
        /** @private @type {THREE.Mesh|null} */
        this.character = null;
        
        /** @private @type {THREE.AnimationMixer|null} */
        this.mixer = null;
        
        /** @private @type {Object} */
        this.actions = {};
        
        /** @private @type {string} */
        this.currentAction = 'Idle';
        
        /** @private @type {THREE.Clock} */
        this.clock = new THREE.Clock();
        
        /** @private @type {Array<THREE.Mesh>} */
        this.stairs = [];
        
        /** @private @type {Array<THREE.Mesh>} */
        this.particles = [];
        
        /** @private @type {Array<THREE.Mesh>} */
        this.shards = [];
        
        /** @private @type {Array<Object>} */
        this.animations = [];
        
        /** @private @type {number} */
        this.lastExpressiveTime = 0;
        
        /** @private @type {boolean} */
        this.isExpressing = false;
        
        /** @private @type {number|null} */
        this.frameId = null;
        
        /** @private @type {boolean} */
        this.webglError = false;
        
        /** @private @type {Object} */
        this.easing = {
            outSine: (t) => Math.sin((t * Math.PI) / 2),
            inOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
            linear: (t) => t
        };
    }

    /**
     * Initialize WebGL scene
     * @returns {boolean} True if initialization successful
     */
    init() {
        try {
            const container = document.getElementById('canvasContainer');
            
            if (!this.isWebGLAvailable()) {
                this.webglError = true;
                this.showWebGLError();
                return false;
            }
            
            container.innerHTML = '';
            
            this.scene = new THREE.Scene();
            this.scene.background = new THREE.Color(0x000000);
            this.scene.fog = new THREE.Fog(0x000000, 5, 25);
            
            this.camera = new THREE.PerspectiveCamera(
                50,
                window.innerWidth / window.innerHeight,
                0.1,
                100
            );
            this.camera.position.set(6, 7, 8);
            this.camera.lookAt(0, 0, 0);
            
            const rendererOptions = {
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance'
            };
            
            this.renderer = new THREE.WebGLRenderer(rendererOptions);
            
            if (!this.renderer) {
                throw new Error('Failed to create WebGL renderer');
            }
            
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 0.85; // Slightly higher exposure for softer look
            
            this.setupEventListeners();
            container.appendChild(this.renderer.domElement);
            
            this.setupLighting();
            this.setupFloor();
            this.loadCharacter();
            
            this.spawnStair(0, 0, 0, 0, false);
            this.spawnStair(1, (Math.random() - 0.5) * 1, 0.75, -2, true);
            
            return true;
            
        } catch (error) {
            console.error('Scene initialization failed:', error);
            this.webglError = true;
            this.showWebGLError();
            return false;
        }
    }

    /**
     * Check WebGL availability
     * @private
     * @returns {boolean} True if WebGL is available
     */
    isWebGLAvailable() {
        try {
            const canvas = document.createElement('canvas');
            return !!(window.WebGLRenderingContext && 
                (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
        } catch (error) {
            return false;
        }
    }

    /**
     * Show WebGL error message
     * @private
     * @returns {void}
     */
    showWebGLError() {
        const errorElement = document.getElementById('webglError');
        if (errorElement) {
            errorElement.classList.remove('hidden');
        }
    }

    /**
     * Setup WebGL event listeners
     * @private
     * @returns {void}
     */
    setupEventListeners() {
        if (!this.renderer) return;
        
        this.renderer.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            this.webglError = true;
            this.showWebGLError();
        }, false);
        
        this.renderer.domElement.addEventListener('webglcontextrestored', () => {
            this.webglError = false;
            this.resetScene();
        }, false);
    }

    /**
     * Setup scene lighting
     * @private
     * @returns {void}
     */
    setupLighting() {
        if (!this.scene) return;
        
        // Strong HemisphereLight for high-fill, low-contrast lighting
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.3);
        this.scene.add(hemiLight);
        
        // Soft main light for gentle shadows
        const mainLight = new THREE.DirectionalLight(0xffffff, 0.5);
        mainLight.position.set(10, 15, 10);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.left = -10;
        mainLight.shadow.camera.right = 10;
        mainLight.shadow.camera.top = 10;
        mainLight.shadow.camera.bottom = -10;
        this.scene.add(mainLight);
        
        // Richer violet fill light
        const fillLight = new THREE.DirectionalLight(0x7e22ce, 0.6);
        fillLight.position.set(-5, 5, -5);
        this.scene.add(fillLight);
        
        // Subtle rim light for depth
        const rimLight = new THREE.PointLight(0x6d28d9, 0.8, 25);
        rimLight.position.set(0, 5, -5);
        this.scene.add(rimLight);

        // Front fill light for reduced harshness
        const frontLight = new THREE.DirectionalLight(0xffffff, 0.2);
        frontLight.position.set(0, 5, 10);
        this.scene.add(frontLight);
    }

    /**
     * Setup floor plane
     * @private
     * @returns {void}
     */
    setupFloor() {
        if (!this.scene) return;
        
        const floorGeo = new THREE.PlaneGeometry(100, 100);
        const floorMat = new THREE.MeshStandardMaterial({ 
            color: 0x000000, 
            roughness: 0.9, 
            metalness: 0.05 
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -2;
        floor.receiveShadow = true;
        this.scene.add(floor);
    }

    /**
     * Load 3D character model
     * @private
     * @returns {void}
     */
    loadCharacter() {
        if (!this.scene) return;
        
        const loader = new THREE.GLTFLoader();
        const modelUrl = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/RobotExpressive/RobotExpressive.glb';
        
        loader.load(modelUrl, (gltf) => {
            this.character = gltf.scene;
            this.character.scale.set(0.3, 0.3, 0.3);
            this.character.position.set(0, 0, 0);
            this.character.rotation.y = Math.PI; // Face forward (away from camera)
            this.character.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    
                    // Rich, saturated material properties
                    if (child.material) {
                        child.material.roughness = 0.7; // More matte to reduce harsh highlights
                        child.material.metalness = 0.2; // Lower metalness for softer look
                        
                        // Deepen the base color to a richer, saturated violet
                        if (child.material.color) {
                            child.material.color.lerp(new THREE.Color(0x7e22ce), 0.3);
                        }

                        // Subtle emissive glow for depth and separation
                        if (child.material.emissive) {
                            child.material.emissive.setHex(0x6d28d9); 
                            child.material.emissiveIntensity = 0.1;
                        }
                    }
                }
            });
            
            this.scene.add(this.character);
            
            this.mixer = new THREE.AnimationMixer(this.character);
            gltf.animations.forEach((clip) => {
                this.actions[clip.name] = this.mixer.clipAction(clip);
            });
            
            this.fadeToAction('Idle', 0.5);
        }, undefined, (error) => {
            console.error('Error loading character:', error);
            // Fallback to a simple box if model fails to load
            const geo = new THREE.BoxGeometry(0.5, 1, 0.5);
            const mat = new THREE.MeshStandardMaterial({ color: 0xa855f7 });
            this.character = new THREE.Mesh(geo, mat);
            this.character.position.set(0, 0.5, 0);
            this.scene.add(this.character);
        });
    }

    /**
     * Fade between animations
     * @param {string} name - Action name
     * @param {number} duration - Fade duration
     * @returns {void}
     */
    fadeToAction(name, duration) {
        if (!this.actions[name] || this.currentAction === name) return;
        
        // Reset expressive state if moving to a core action
        const expressiveActions = ['Wave', 'ThumbsUp', 'Yes', 'No', 'Punch'];
        if (!expressiveActions.includes(name)) {
            this.isExpressing = false;
        }
        
        const previousAction = this.actions[this.currentAction];
        const activeAction = this.actions[name];
        
        if (previousAction) {
            previousAction.fadeOut(duration);
        }
        
        activeAction
            .reset()
            .setEffectiveTimeScale(1)
            .setEffectiveWeight(1)
            .fadeIn(duration)
            .play();
            
        this.currentAction = name;
    }

    /**
     * Start animation loop
     * @returns {void}
     */
    start() {
        if (this.frameId) return;
        this.animate();
    }

    /**
     * Stop animation loop
     * @returns {void}
     */
    stop() {
        if (this.frameId) {
            cancelAnimationFrame(this.frameId);
            this.frameId = null;
        }
    }

    /**
     * Main animation loop
     * @private
     * @returns {void}
     */
    animate() {
        if (this.webglError || !this.renderer || !this.scene || !this.camera) {
            return;
        }
        
        this.frameId = requestAnimationFrame(() => this.animate());
        const now = performance.now();
        const delta = this.clock.getDelta();
        
        if (this.mixer) {
            this.mixer.update(delta);
        }
        
        this.checkIdleAction();
        this.processAnimations(now);
        
        if (this.camera) {
            this.camera.lookAt(0, this.camera.position.y - 7, this.camera.position.z - 8);
        }
        
        this.updateParticles();
        this.updateShards();
        
        try {
            this.renderer.render(this.scene, this.camera);
        } catch (error) {
            console.error('Rendering error:', error);
            this.webglError = true;
        }
    }

    /**
     * Process active animations
     * @private
     * @param {number} currentTime - Current timestamp
     * @returns {void}
     */
    processAnimations(currentTime) {
        for (let i = this.animations.length - 1; i >= 0; i--) {
            const task = this.animations[i];
            if (currentTime >= task.startTime) {
                const elapsed = currentTime - task.startTime;
                const progress = Math.min(elapsed / task.duration, 1);
                const eased = task.easing(progress);
                
                task.onUpdate(eased);
                
                if (progress >= 1) {
                    if (task.onComplete) task.onComplete();
                    this.animations.splice(i, 1);
                }
            }
        }
    }

    /**
     * Update particle positions and lifetimes
     * @private
     * @returns {void}
     */
    updateParticles() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.position.add(particle.userData.velocity);
            particle.rotation.x += particle.userData.rotation.x * 0.1;
            particle.userData.velocity.y -= 0.01;
            particle.userData.life -= 0.02;
            particle.scale.setScalar(particle.userData.life);
            
            if (particle.userData.life <= 0) {
                this.scene.remove(particle);
                this.particles.splice(i, 1);
            }
        }
    }

    /**
     * Update shard positions and rotations
     * @private
     * @returns {void}
     */
    updateShards() {
        for (let i = this.shards.length - 1; i >= 0; i--) {
            const shard = this.shards[i];
            shard.position.add(shard.userData.velocity);
            shard.rotation.x += shard.userData.rotationVel.x * 0.1;
            shard.rotation.y += shard.userData.rotationVel.y * 0.1;
            shard.rotation.z += shard.userData.rotationVel.z * 0.1;
            shard.userData.velocity.y -= 0.02;
            shard.userData.life -= 0.016;
            
            if (shard.userData.life < 0.5) {
                shard.scale.multiplyScalar(0.95);
            }
            
            if (shard.userData.life <= 0) {
                this.scene.remove(shard);
                this.shards.splice(i, 1);
            }
        }
    }

    /**
     * Check if character should perform an expressive idle action
     * @private
     * @returns {void}
     */
    checkIdleAction() {
        if (this.currentAction === 'Idle' && !this.webglError) {
            // Ensure character is facing forward (away from camera) during idle
            if (this.character && !this.isExpressing) {
                const targetZ = this.character.position.z - 10;
                this.character.lookAt(this.character.position.x, this.character.position.y, targetZ);
            }

            if (!this.isExpressing) {
                const now = Date.now();
                if (this.lastExpressiveTime === 0) this.lastExpressiveTime = now;
                
                if (now - this.lastExpressiveTime > 5000) { // Every 5 seconds
                    this.playRandomExpressiveAction();
                    this.lastExpressiveTime = now;
                }
            }
        }
    }

    /**
     * Play a random expressive animation during idle
     * @private
     * @returns {void}
     */
    playRandomExpressiveAction() {
        const expressiveActions = ['Wave', 'Wave', 'ThumbsUp', 'Yes'];
        const randomAction = expressiveActions[Math.floor(Math.random() * expressiveActions.length)];
        
        if (this.actions[randomAction]) {
            this.isExpressing = true;
            
            // 1. Smoothly rotate to face the camera
            const startRotation = this.character.rotation.y;
            const targetRotation = 0; // Face camera
            
            this.addAnimation(0.5, this.easing.inOutQuad, (progress) => {
                if (!this.character) return;
                this.character.rotation.y = THREE.MathUtils.lerp(startRotation, targetRotation, progress);
            }, () => {
                // 2. Play the expressive action
                this.fadeToAction(randomAction, 0.2);
                
                const clip = this.actions[randomAction].getClip();
                const duration = clip.duration * 1000;
                
                setTimeout(() => {
                    if (this.currentAction === randomAction) {
                        this.fadeToAction('Idle', 0.5);
                        
                        // 3. Smoothly rotate back to face forward
                        const backStartRotation = this.character.rotation.y;
                        const backTargetRotation = Math.PI; // Face away
                        
                        this.addAnimation(0.5, this.easing.inOutQuad, (progress) => {
                            if (!this.character) return;
                            this.character.rotation.y = THREE.MathUtils.lerp(backStartRotation, backTargetRotation, progress);
                        }, () => {
                            this.isExpressing = false;
                        });
                    } else {
                        this.isExpressing = false;
                    }
                }, duration);
            });
        }
    }

    /**
     * Add animation task
     * @private
     * @param {number} duration - Duration in seconds
     * @param {Function} easing - Easing function
     * @param {Function} onUpdate - Update callback
     * @param {Function} [onComplete] - Completion callback
     * @param {number} [delay=0] - Delay in seconds
     * @returns {void}
     */
    addAnimation(duration, easing, onUpdate, onComplete, delay = 0) {
        const startTime = performance.now() + (delay * 1000);
        this.animations.push({
            id: Math.random(),
            startTime,
            duration: duration * 1000,
            easing,
            onUpdate,
            onComplete
        });
    }

    /**
     * Trigger jump animation
     * @param {number} nextIndex - Next step index
     * @param {boolean} isCrash - Whether jump results in crash
     * @param {Function} onComplete - Completion callback
     * @returns {void}
     */
    triggerJump(nextIndex, isCrash, onComplete) {
        if (!this.character || !this.camera || this.stairs.length === 0 || this.webglError) {
            onComplete();
            return;
        }
        
        const targetStair = this.stairs[this.stairs.length - 1];
        if (!targetStair) {
            onComplete();
            return;
        }
        
        const startPos = this.character.position.clone();
        const targetY = targetStair.position.y + 0.2; // Adjust for character height
        const targetPos = new THREE.Vector3(targetStair.position.x, targetY, targetStair.position.z);
        
        const jumpDuration = 0.7;
        const jumpHeight = 1.5;
        
        this.fadeToAction('Jump', 0.1);
        
        this.addAnimation(jumpDuration, this.easing.linear, (progress) => {
            if (!this.character || this.webglError) return;
            
            this.character.position.x = THREE.MathUtils.lerp(startPos.x, targetPos.x, progress);
            this.character.position.z = THREE.MathUtils.lerp(startPos.z, targetPos.z, progress);
            
            const currentBaseY = THREE.MathUtils.lerp(startPos.y, targetPos.y, progress);
            const arcY = Math.sin(progress * Math.PI) * jumpHeight;
            
            this.character.position.y = currentBaseY + arcY;
            
            // Rotate character to face forward
            this.character.lookAt(targetPos.x, this.character.position.y, targetPos.z);
        }, () => {
            if (isCrash) {
                this.handleCrashAnimation(targetStair, onComplete);
            } else {
                this.fadeToAction('Idle', 0.2);
                this.handleLandAnimation(nextIndex, onComplete);
            }
        });
        
        const camStart = this.camera.position.clone();
        const camTarget = new THREE.Vector3(targetPos.x + 6, targetPos.y + 7, targetPos.z + 8);
        
        this.addAnimation(0.8, this.easing.outSine, (progress) => {
            if (!this.camera || this.webglError) return;
            this.camera.position.lerpVectors(camStart, camTarget, progress);
        });
    }

    /**
     * Handle successful landing animation
     * @private
     * @param {number} index - Step index
     * @param {Function} onComplete - Completion callback
     * @returns {void}
     */
    handleLandAnimation(index, onComplete) {
        this.spawnParticles(this.character.position, 0x8b5cf6);
        
        const nextY = (index + 1) * 0.75;
        const nextZ = -(index + 1) * 2;
        const nextX = (Math.random() - 0.5) * 1.5;
        this.spawnStair(index + 1, nextX, nextY, nextZ);
        
        onComplete();
    }

    /**
     * Handle crash animation
     * @private
     * @param {THREE.Mesh} stair - Stair mesh
     * @param {Function} onComplete - Completion callback
     * @returns {void}
     */
    handleCrashAnimation(stair, onComplete) {
        this.createShards(stair.position);
        stair.visible = false;
        
        this.fadeToAction('Death', 0.1);
        this.spawnParticles(this.character.position, 0xffffff);
        const startY = this.character.position.y;
        
        this.addAnimation(1.5, (t) => t * t, (progress) => {
            if (!this.character || this.webglError) return;
            this.character.position.y = startY - (20 * progress);
            this.character.rotation.x += 0.1;
            this.character.rotation.z += 0.1;
        }, onComplete);
    }

    /**
     * Spawn stair mesh
     * @param {number} index - Stair index
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} z - Z position
     * @param {boolean} [animate=true] - Whether to animate appearance
     * @returns {void}
     */
    spawnStair(index, x, y, z, animate = true) {
        if (!this.scene || this.webglError) return;
        
        try {
            const height = 0.4;
            const geo = new THREE.BoxGeometry(2, height, 2);
            const mat = new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                roughness: 0.1,
                metalness: 0.2,
            });
            const mesh = new THREE.Mesh(geo, mat);
            
            mesh.position.set(x, y - (height / 2), z);
            mesh.receiveShadow = true;
            mesh.castShadow = true;
            
            // Violet edge trim
            const edgeGeo = new THREE.EdgesGeometry(geo);
            const edgeMat = new THREE.LineBasicMaterial({ 
                color: 0xa855f7,
                transparent: true,
                opacity: 0.8
            });
            const wireframe = new THREE.LineSegments(edgeGeo, edgeMat);
            mesh.add(wireframe);
            
            // Rim glow
            const rimGeo = new THREE.BoxGeometry(2.1, height + 0.1, 2.1);
            const rimMat = new THREE.MeshBasicMaterial({
                color: 0x22d3ee,
                transparent: true,
                opacity: 0.3,
                side: THREE.BackSide,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const rimMesh = new THREE.Mesh(rimGeo, rimMat);
            mesh.add(rimMesh);
            
            // Top inlay
            const inlayGeo = new THREE.PlaneGeometry(1.6, 1.6);
            const inlayMat = new THREE.MeshBasicMaterial({ 
                color: 0x000000, 
                transparent: true, 
                opacity: 0.1 
            });
            const inlay = new THREE.Mesh(inlayGeo, inlayMat);
            inlay.rotation.x = -Math.PI / 2;
            inlay.position.y = (height / 2) + 0.001;
            mesh.add(inlay);
            
            // Pillar
            const pillarHeight = 30;
            const pillarGeo = new THREE.BoxGeometry(1.6, pillarHeight, 1.6);
            const pillarMat = new THREE.MeshStandardMaterial({ 
                color: 0x000000,
                roughness: 0.9
            });
            const pillar = new THREE.Mesh(pillarGeo, pillarMat);
            pillar.position.y = -(pillarHeight / 2) - (height / 2);
            mesh.add(pillar);
            
            this.scene.add(mesh);
            this.stairs.push(mesh);
            
            if (animate) {
                mesh.scale.set(0.01, 0.01, 0.01);
                this.addAnimation(0.5, this.easing.outSine, (progress) => {
                    const scale = 0.01 + (0.99 * progress);
                    mesh.scale.set(scale, scale, scale);
                });
            } else {
                mesh.scale.set(1, 1, 1);
            }
            
            if (this.stairs.length > 10) {
                const old = this.stairs.shift();
                if (old) {
                    this.scene.remove(old);
                    this.disposeObject(old);
                }
            }
        } catch (error) {
            console.error('Error creating stair:', error);
        }
    }

    /**
     * Spawn particles at position
     * @private
     * @param {THREE.Vector3} position - Spawn position
     * @param {number} [color=0xf59e0b] - Particle color
     * @returns {void}
     */
    spawnParticles(position, color = 0xa855f7) {
        if (!this.scene || this.webglError) return;
        
        try {
            const geo = new THREE.TetrahedronGeometry(0.06);
            const mat = new THREE.MeshStandardMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: 1.0,
                metalness: 1,
                roughness: 0
            });
            
            for (let i = 0; i < 15; i++) {
                const particle = new THREE.Mesh(geo, mat);
                particle.position.copy(position);
                particle.position.y += 0.2;
                
                particle.userData = {
                    velocity: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.3,
                        Math.random() * 0.4 + 0.1,
                        (Math.random() - 0.5) * 0.3
                    ),
                    rotation: new THREE.Vector3(Math.random(), Math.random(), Math.random()),
                    life: 1.0
                };
                
                this.scene.add(particle);
                this.particles.push(particle);
            }
        } catch (error) {
            console.error('Error creating particles:', error);
        }
    }

    /**
     * Create shard meshes for crash effect
     * @private
     * @param {THREE.Vector3} position - Spawn position
     * @returns {void}
     */
    createShards(position) {
        if (!this.scene || this.webglError) return;
        
        try {
            const shardCount = 12;
            const geo = new THREE.CylinderGeometry(0.1, 0.5, 0.05, 3);
            const mat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                roughness: 0.05,
                metalness: 0.1,
                transparent: true,
                opacity: 0.9,
                flatShading: true
            });
            
            for (let i = 0; i < shardCount; i++) {
                const mesh = new THREE.Mesh(geo, mat);
                const offsetX = (Math.random() - 0.5) * 1.8;
                const offsetZ = (Math.random() - 0.5) * 1.8;
                
                mesh.position.set(position.x + offsetX, position.y, position.z + offsetZ);
                mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
                
                const scale = 0.5 + Math.random() * 0.8;
                mesh.scale.set(scale, scale, scale);
                
                mesh.userData = {
                    velocity: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.4,
                        Math.random() * 0.2 - 0.1,
                        (Math.random() - 0.5) * 0.4
                    ),
                    rotationVel: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.5,
                        (Math.random() - 0.5) * 0.5,
                        (Math.random() - 0.5) * 0.5
                    ),
                    life: 3.0
                };
                
                this.scene.add(mesh);
                this.shards.push(mesh);
            }
        } catch (error) {
            console.error('Error creating shards:', error);
        }
    }

    /**
     * Reset scene to initial state
     * @returns {void}
     */
    resetScene() {
        if (!this.scene || !this.character || !this.camera || this.webglError) return;
        
        try {
            this.animations = [];
            
            this.stairs.forEach(stair => this.disposeObject(stair));
            this.stairs = [];
            
            this.shards.forEach(shard => this.disposeObject(shard));
            this.shards = [];
            
            this.character.position.set(0, 0, 0);
            this.character.visible = true;
            this.character.rotation.set(0, Math.PI, 0); // Face forward (away from camera)
            this.fadeToAction('Idle', 0.5);
            
            const startCamPos = this.camera.position.clone();
            const targetCamPos = new THREE.Vector3(6, 7, 8);
            
            this.addAnimation(1.5, this.easing.inOutQuad, (progress) => {
                if (!this.camera || this.webglError) return;
                this.camera.position.lerpVectors(startCamPos, targetCamPos, progress);
                this.camera.lookAt(0, 0, 0);
            });
            
            this.spawnStair(0, 0, 0, 0, false);
            this.spawnStair(1, (Math.random() - 0.5) * 1, 0.75, -2, true);
        } catch (error) {
            console.error('Error resetting scene:', error);
        }
    }

    /**
     * Handle window resize
     * @returns {void}
     */
    onWindowResize() {
        if (!this.camera || !this.renderer || this.webglError) return;
        
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    /**
     * Dispose of Three.js object
     * @private
     * @param {THREE.Object3D} object - Object to dispose
     * @returns {void}
     */
    disposeObject(object) {
        try {
            if (!object) return;
            
            this.scene.remove(object);
            
            object.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(mat => mat.dispose());
                    } else {
                        child.material.dispose();
                    }
                }
            });
        } catch (error) {
            console.warn('Error disposing object:', error);
        }
    }

    /**
     * Cleanup resources
     * @returns {void}
     */
    dispose() {
        if (this.frameId) {
            cancelAnimationFrame(this.frameId);
        }
        
        if (this.renderer) {
            this.renderer.dispose();
        }
        
        if (this.mixer) {
            this.mixer.stopAllAction();
            this.mixer = null;
        }
        
        this.disposeObject(this.character);
        this.stairs.forEach(stair => this.disposeObject(stair));
        this.particles.forEach(particle => this.disposeObject(particle));
        this.shards.forEach(shard => this.disposeObject(shard));
    }
}
