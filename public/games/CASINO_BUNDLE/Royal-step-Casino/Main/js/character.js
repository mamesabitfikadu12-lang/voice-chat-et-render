/**
 * @fileoverview 3D Character animation for the splash screen
 * @module Character
 */

export class Character {
    /**
     * @param {string} containerId - The ID of the container element
     */
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) return;
        
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.character = null;
        this.mixer = null;
        this.clock = new THREE.Clock();
        this.actions = {};
        this.isRunning = true;
        
        this.init();
    }

    /**
     * Initialize Three.js scene for the splash screen character
     */
    init() {
        // Use a small timeout to ensure layout is complete
        setTimeout(() => {
            if (!this.container) return;
            
            // Scene setup
            this.scene = new THREE.Scene();
            
            const width = this.container.clientWidth || 300;
            const height = this.container.clientHeight || 300;
            
            this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
            this.camera.position.set(0, 0.8, 6); // Adjusted for 0.4 scale
            this.camera.lookAt(0, 0.5, 0); // Looking at a slightly higher point
            
            this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            this.renderer.setSize(width, height);
            this.renderer.setPixelRatio(window.devicePixelRatio);
            this.renderer.outputEncoding = THREE.sRGBEncoding;
            this.container.appendChild(this.renderer.domElement);
            
            // Lighting
            const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
            this.scene.add(ambientLight);
            
            const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
            directionalLight.position.set(5, 5, 5);
            this.scene.add(directionalLight);
            
            const violetLight = new THREE.PointLight(0x8b5cf6, 1, 10);
            violetLight.position.set(-2, 2, 2);
            this.scene.add(violetLight);

            // Load Character
            this.loadModel();
            
            // Start animation loop
            this.animate();
            
            // Handle resize
            window.addEventListener('resize', () => this.onResize());
        }, 50);
    }

    /**
     * Load the GLTF model
     */
    loadModel() {
        const loader = new THREE.GLTFLoader();
        const modelUrl = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/RobotExpressive/RobotExpressive.glb';
        
        loader.load(modelUrl, (gltf) => {
            this.character = gltf.scene;
            this.character.scale.set(0.4, 0.4, 0.4); // Scaled to 0.4 as requested
            this.character.position.set(0, -1.0, 0); // Adjusted position for larger scale
            this.character.rotation.y = 0; // Face the camera
            
            // Apply materials similar to game scene
            this.character.traverse((child) => {
                if (child.isMesh && child.material) {
                    child.material.roughness = 0.6;
                    child.material.metalness = 0.3;
                    
                    if (child.material.color) {
                        child.material.color.lerp(new THREE.Color(0x8b5cf6), 0.1);
                    }
                }
            });
            
            this.scene.add(this.character);
            
            // Setup animations
        this.mixer = new THREE.AnimationMixer(this.character);
        gltf.animations.forEach((clip) => {
            this.actions[clip.name] = this.mixer.clipAction(clip);
        });
        
        // Initialize sequence state
        this.sequenceState = 0;
        this.sequenceTimer = 0;
        this.basePosition = new THREE.Vector3(0, -1.0, 0);
        this.currentPosition = this.basePosition.clone();
        
        this.startSequence();
        
    }, undefined, (error) => {
        console.error('Error loading splash character:', error);
    });
}

    /**
     * Start the animation sequence
     */
    startSequence() {
        this.playAction('Wave');
    }

    /**
     * Play a specific animation action with crossfade
     */
    playAction(name) {
        if (!this.actions[name]) return;
        
        // Stop all other actions
        Object.values(this.actions).forEach(action => {
            if (action !== this.actions[name]) {
                action.fadeOut(0.5);
            }
        });
        
        const action = this.actions[name];
        action.reset().fadeIn(0.5).play();
    }

    /**
     * Animation loop
     */
    animate() {
        if (!this.isRunning) return;
        requestAnimationFrame(() => this.animate());
        
        const delta = this.clock.getDelta();
        if (this.mixer) {
            this.mixer.update(delta);
        }
    
        if (this.character && this.mixer) {
            this.updateSequence(delta);
            
            // Gentle floating/swaying effect combined with sequence position
            const time = performance.now() * 0.001;
            this.character.position.x = this.currentPosition.x;
            this.character.position.y = this.currentPosition.y + Math.sin(time) * 0.05;
            this.character.position.z = this.currentPosition.z;
            
            // If not walking, add some idle rotation
            if (this.sequenceState === 0 || this.sequenceState === 1 || this.sequenceState === 5 || this.sequenceState === 6) {
                this.character.rotation.y = Math.sin(time * 0.5) * 0.1;
            }
        }
        
        this.renderer.render(this.scene, this.camera);
    }

    /**
     * Update the animation sequence logic
     */
    updateSequence(delta) {
        this.sequenceTimer += delta;
        
        switch (this.sequenceState) {
            case 0: // Wave
                if (this.sequenceTimer > 3) {
                    this.sequenceState = 1;
                    this.sequenceTimer = 0;
                    this.playAction('Idle');
                }
                break;
                
            case 1: // Look around (Idle)
                if (this.sequenceTimer > 2) {
                    this.sequenceState = 2;
                    this.sequenceTimer = 0;
                    this.playAction('Walking');
                    this.character.rotation.y = -Math.PI / 2; // Face left
                }
                break;
                
            case 2: // Walk Left
                this.currentPosition.x -= delta * 0.8;
                if (this.currentPosition.x <= -1.2) {
                    this.sequenceState = 3;
                    this.sequenceTimer = 0;
                    this.character.rotation.y = Math.PI / 2; // Face right
                }
                break;
                
            case 3: // Walk Right
                this.currentPosition.x += delta * 0.8;
                if (this.currentPosition.x >= 1.2) {
                    this.sequenceState = 4;
                    this.sequenceTimer = 0;
                    this.character.rotation.y = -Math.PI / 2; // Face left
                }
                break;
                
            case 4: // Walk Center
                this.currentPosition.x -= delta * 0.8;
                if (this.currentPosition.x <= 0) {
                    this.currentPosition.x = 0;
                    this.sequenceState = 5;
                    this.sequenceTimer = 0;
                    this.playAction('Wave');
                    this.character.rotation.y = 0; // Face camera
                }
                break;
                
            case 5: // Wave again
                if (this.sequenceTimer > 3) {
                    this.sequenceState = 6;
                    this.sequenceTimer = 0;
                    this.playAction('Idle');
                }
                break;
                
            case 6: // Look around again
                if (this.sequenceTimer > 2) {
                    this.sequenceState = 0;
                    this.sequenceTimer = 0;
                    this.playAction('Wave');
                }
                break;
        }
    }

    /**
     * Handle container resize
     */
    onResize() {
        if (!this.container || !this.camera || !this.renderer) return;
        
        const width = this.container.clientWidth || 300;
        const height = this.container.clientHeight || 300;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    /**
     * Stop animation and cleanup
     */
    stop() {
        this.isRunning = false;
        if (this.renderer) {
            this.renderer.dispose();
            if (this.renderer.domElement && this.renderer.domElement.parentNode) {
                this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
            }
        }
        
        // Cleanup scene
        if (this.scene) {
            this.scene.traverse((object) => {
                if (object.isMesh) {
                    if (object.geometry) object.geometry.dispose();
                    if (object.material) {
                        if (Array.isArray(object.material)) {
                            object.material.forEach(mat => mat.dispose());
                        } else {
                            object.material.dispose();
                        }
                    }
                }
            });
        }
        
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.character = null;
        this.mixer = null;
    }
}
