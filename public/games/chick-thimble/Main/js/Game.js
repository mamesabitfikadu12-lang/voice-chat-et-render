
import { GameStatus, Mode, SoundType } from './types.js';
import { MULTIPLIERS, INITIAL_BALANCE, SHUFFLE_COUNT, SHUFFLE_DURATION, MIN_BET, MAX_BET, REFILL_AMOUNT } from './constants.js';
import { Egg } from './Egg.js';
import { SplashScreen } from './SplashScreen.js';
import { soundEngine } from './audio.js';

export class Game {
  constructor(root) {
    this.root = root;
    this.eggOrder = [0, 1, 2];
    this.isResultPhase = false;
    this.isMuted = false;
    this.scale = 1;
    this.movingIndices = [];
    this.eggs = [];
    this.splashScreen = null;

    // UI Refs
    this.gameUIRef = null;
    this.balanceText = null;
    this.betText = null;
    this.messageText = null;
    this.eggsContainer = null;
    this.modalContainer = null;

    this.REF_WIDTH = 375;
    this.REF_HEIGHT = 812;

    this.state = {
      status: GameStatus.IDLE,
      balance: INITIAL_BALANCE,
      bet: 20,
      mode: Mode.ONE_CHICKEN,
      winningIndices: [],
      selectedEggIndex: null,
      message: 'PLACE A BET',
    };

    this.init();
  }

  init() {
    this.renderBaseLayout();
    this.updateScale();
    window.addEventListener('resize', () => this.updateScale());

    this.splashScreen = new SplashScreen(this.root, () => this.handleSplashFinish());
  }

  renderBaseLayout() {
    this.root.innerHTML = `
      <div id="game-app" class="fixed inset-0 flex items-center justify-center overflow-hidden bg-[#0b011e] touch-none">
        <div class="absolute inset-0 z-0 pointer-events-none">
          <div class="skyline-bg"></div>
          <div class="searchlight left-[10%] rotate-[-15deg]"></div>
          <div class="searchlight right-[10%] rotate-[15deg]"></div>
          <div class="city-silhouette"></div>
        </div>

        <div id="game-ui" class="relative z-10 w-full h-full flex items-center justify-center pointer-events-none" style="opacity: 0">
          <div id="game-container" class="relative transition-transform duration-300 ease-out pointer-events-auto" style="width: ${this.REF_WIDTH}px; height: ${this.REF_HEIGHT}px; display: flex; flex-direction: column; align-items: center; flex-shrink: 0; transform-origin: center center">
            
            <!-- Header -->
            <div class="w-full px-6 pt-12 flex flex-col items-center">
              <div class="flex items-center gap-3 mb-6">
                 <div class="relative">
                    <span class="text-4xl font-logo tracking-wide text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">Chick Thimble</span>
                 </div>
              </div>

              <div class="w-full flex items-center justify-between gap-3 px-1 mb-10">
                 <button id="help-btn" class="w-12 h-12 btn-orange-3d flex items-center justify-center active:translate-y-0.5">
                   <div id="help-icon"></div>
                 </button>
                 
                 <div class="flex-1 relative h-12 flex items-center justify-center">
                    <div class="absolute inset-0 status-trapezoid border-b-2 border-amber-200/50"></div>
                    <div class="relative z-10 flex items-center gap-3">
                       <span id="message-text" class="text-[#332200] font-black text-[11px] uppercase tracking-wider truncate">${this.state.message}</span>
                    </div>
                 </div>

                 <button id="mute-btn" class="w-12 h-12 btn-orange-3d flex items-center justify-center active:translate-y-0.5 transition-colors">
                   <div id="mute-icon"></div>
                 </button>
              </div>

              <button id="refill-btn" class="relative z-30 flex items-center bg-[#1d1d3b]/95 px-6 py-2 rounded-full border border-white/20 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-md active:scale-95 transition-transform">
                 <span class="text-amber-500 font-bold mr-2 text-xs">●</span>
                 <span id="balance-text" class="text-white font-black text-base tracking-widest">${this.state.balance}</span>
                 <div id="plus-icon" class="ml-3"></div>
              </button>
            </div>

            <!-- Game Area -->
            <div class="flex-1 w-full flex flex-col items-center justify-center px-4 relative mt-[-2rem]">
              <div class="relative w-full flex flex-col items-center">
                <div id="eggs-container" class="relative z-20 w-full h-44 mb-[-0.5rem]">
                  <!-- Eggs will be injected here -->
                </div>

                <div class="relative w-full pedestal-3d rounded-b-lg overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
                   <div class="w-full h-14 pedestal-top bg-[#1a1a3a]/80"></div>
                   <div class="absolute top-1/2 left-0 w-full flex justify-center gap-3 px-4 transform -translate-y-1/2">
                      <button id="mode-1-btn" class="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-blue-500 border-white text-white shadow-[0_0_20px_rgba(59,130,246,0.7)] scale-105">
                        <span class="text-sm drop-shadow-sm">🐣</span>
                        <span class="font-black text-[10px] uppercase tracking-tighter">1 Chick x${MULTIPLIERS.ONE_CHICK}</span>
                      </button>
                      <button id="mode-2-btn" class="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-[#15153a]/80 border-transparent text-green-400 opacity-60">
                        <div class="flex gap-0.5">
                          <span class="text-sm drop-shadow-sm">🐣</span>
                          <span class="text-sm drop-shadow-sm">🐣</span>
                        </div>
                        <span class="font-black text-[10px] uppercase tracking-tighter">2 chick x${MULTIPLIERS.TWO_CHICK}</span>
                      </button>
                   </div>
                </div>
              </div>
            </div>

            <!-- Controls -->
            <div class="w-full px-6 pb-20 pt-4 flex flex-col gap-6">
              <div class="flex items-center justify-between gap-5">
                 <div class="flex flex-col items-center gap-2">
                    <div id="bet-display" class="bet-display-box px-6 py-2 cursor-pointer active:scale-95 transition-transform">
                       <span id="bet-text" class="text-white font-black text-sm whitespace-nowrap">${this.state.bet} BDT</span>
                    </div>
                    
                    <div class="bet-recess-container">
                      <button id="bet-coin-btn" class="btn-bet-coin-3d btn-3d w-20 h-20 flex flex-col items-center justify-center gap-1 group">
                        <div class="relative w-12 h-10 flex items-center justify-center">
                           <svg viewBox="0 0 100 80" class="w-full h-full drop-shadow-md">
                              <g fill="#fff" stroke="#ff8c00" stroke-width="2">
                                 <ellipse cx="30" cy="55" rx="20" ry="8" opacity="0.9" />
                                 <ellipse cx="30" cy="45" rx="20" ry="8" opacity="0.95" />
                                 <ellipse cx="30" cy="35" rx="20" ry="8" />
                                 <ellipse cx="65" cy="65" rx="22" ry="9" opacity="0.8" />
                                 <ellipse cx="65" cy="55" rx="22" ry="9" opacity="0.85" />
                                 <ellipse cx="65" cy="45" rx="22" ry="9" opacity="0.9" />
                                 <ellipse cx="65" cy="35" rx="22" ry="9" opacity="0.95" />
                                 <ellipse cx="65" cy="25" rx="22" ry="9" />
                              </g>
                           </svg>
                        </div>
                      </button>
                    </div>
                 </div>

                 <div class="flex-1 flex flex-col gap-3">
                    <div class="flex items-center justify-center gap-3 bg-[#120626]/60 rounded-2xl p-2 border border-white/10 h-16 shadow-inner">
                        <button id="bet-half-btn" class="flex-1 h-full bg-[#1d1d3b] rounded-xl text-white font-black text-[15px] uppercase border border-white/10 active:bg-[#25254a] shadow-md transition-colors">
                          1/2
                        </button>
                        <button id="bet-double-btn" class="flex-1 h-full bg-[#1d1d3b] rounded-xl text-white font-black text-[15px] uppercase border border-white/10 active:bg-[#25254a] shadow-md transition-colors">
                          x2
                        </button>
                    </div>
                    
                    <div class="text-center">
                       <span class="text-[10px] text-white/40 uppercase font-black tracking-widest">Limits: ${MIN_BET}-🪙 ${MAX_BET}</span>
                    </div>
                 </div>

                 <button id="play-btn" class="btn-green-3d btn-3d w-24 h-24 flex items-center justify-center transition-all hover:brightness-110 shadow-[0_10px_30px_rgba(41,163,41,0.5)]">
                    <div class="w-0 h-0 border-t-[18px] border-t-transparent border-l-[30px] border-l-white border-b-[18px] border-b-transparent ml-2 shadow-sm"></div>
                 </button>
              </div>
            </div>
          </div>
        </div>

        <div id="modal-container" class="fixed inset-0 z-[150] pointer-events-none"></div>
      </div>
    `;

    this.gameUIRef = this.root.querySelector('#game-ui');
    this.balanceText = this.root.querySelector('#balance-text');
    this.betText = this.root.querySelector('#bet-text');
    this.messageText = this.root.querySelector('#message-text');
    this.eggsContainer = this.root.querySelector('#eggs-container');
    this.modalContainer = this.root.querySelector('#modal-container');

    // Icons
    this.injectIcon('#help-icon', 'HelpCircle');
    this.injectIcon('#mute-icon', 'Volume2');
    this.injectIcon('#plus-icon', 'PlusCircle');

    // Event Listeners
    this.root.querySelector('#help-btn')?.addEventListener('click', () => this.openHelpModal());
    this.root.querySelector('#mute-btn')?.addEventListener('click', () => this.toggleMute());
    this.root.querySelector('#refill-btn')?.addEventListener('click', () => this.openRefillModal());
    this.root.querySelector('#mode-1-btn')?.addEventListener('click', () => this.setMode(Mode.ONE_CHICKEN));
    this.root.querySelector('#mode-2-btn')?.addEventListener('click', () => this.setMode(Mode.TWO_CHICKENS));
    this.root.querySelector('#bet-display')?.addEventListener('click', () => this.openBetModal());
    this.root.querySelector('#bet-coin-btn')?.addEventListener('click', () => this.openBetModal());
    this.root.querySelector('#bet-half-btn')?.addEventListener('click', () => this.adjustBet('half'));
    this.root.querySelector('#bet-double-btn')?.addEventListener('click', () => this.adjustBet('double'));
    this.root.querySelector('#play-btn')?.addEventListener('click', () => this.handlePlay());

    this.initEggs();
  }

  injectIcon(selector, iconName) {
    const el = this.root.querySelector(selector);
    if (el) {
      let svg = '';
      if (iconName === 'HelpCircle') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
      if (iconName === 'Volume2') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
      if (iconName === 'VolumeX') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
      if (iconName === 'PlusCircle') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-green-400"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
      if (iconName === 'X') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-white"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
      if (iconName === 'Coins') svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-400"><circle cx="8" cy="8" r="6"/><path d="M18 8c0 3.3-2.7 6-6 6"/><path d="M16 14c0 3.3-2.7 6-6 6"/><path d="M14 20c0 3.3-2.7 6-6 6"/></svg>`;

      el.innerHTML = svg;
    }
  }

  initEggs() {
    if (this.eggsContainer) {
      this.eggsContainer.innerHTML = '';
      this.eggs = [];
      for (let i = 0; i < 3; i++) {
        const egg = new Egg(this.eggsContainer, {
          isWinner: false,
          status: this.state.status,
          isSelected: false,
          isResultPhase: false,
          onClick: () => this.handleEggClick(i)
        });
        
        // Initial positioning
        const posIndex = this.eggOrder.indexOf(i);
        const spotX = (posIndex - 1) * 110;
        gsap.set(egg.container, {
          position: 'absolute',
          left: '50%',
          marginLeft: '-65px',
          bottom: '0',
          width: '130px',
          x: spotX,
          y: 0,
          rotation: 0
        });
        
        this.eggs.push(egg);
      }
    }
  }

  async swapThimbles(idx1, idx2, duration) {
    const egg1LogicalId = this.eggOrder[idx1];
    const egg2LogicalId = this.eggOrder[idx2];
    
    const egg1 = this.eggs[egg1LogicalId];
    const egg2 = this.eggs[egg2LogicalId];
    
    const spotX1 = (idx1 - 1) * 110;
    const spotX2 = (idx2 - 1) * 110;

    // Swap logical order
    [this.eggOrder[idx1], this.eggOrder[idx2]] = [this.eggOrder[idx2], this.eggOrder[idx1]];

    // Randomize which egg passes in front
    const egg1IsForeground = Math.random() > 0.5;
    
    const fgEgg = egg1IsForeground ? egg1 : egg2;
    const bgEgg = egg1IsForeground ? egg2 : egg1;
    
    const fgTargetX = egg1IsForeground ? spotX2 : spotX1;
    const bgTargetX = egg1IsForeground ? spotX1 : spotX2;

    // Z-index ensures the foreground egg visually overlaps the background one
    fgEgg.setZIndex(60);
    bgEgg.setZIndex(40);

    const tl = gsap.timeline();
    
    // --- FOREGROUND EGG ANIMATION ---
    // Move X horizontally over the full duration
    tl.to(fgEgg.container, {
      x: fgTargetX,
      duration: duration,
      ease: "power1.inOut",
      force3D: true
    }, 0);
    
    // Arc Y downwards and scale up, then reverse smoothly (yoyo)
    tl.to(fgEgg.container, {
      y: 35,          // Move closer (down)
      scale: 1.15,    // Get bigger
      duration: duration / 2,
      yoyo: true,
      repeat: 1,
      ease: "sine.inOut", 
      force3D: true
    }, 0);

    // --- BACKGROUND EGG ANIMATION ---
    // Move X horizontally over the full duration
    tl.to(bgEgg.container, {
      x: bgTargetX,
      duration: duration,
      ease: "power1.inOut",
      force3D: true
    }, 0);

    // Arc Y upwards and scale down, then reverse smoothly (yoyo)
    tl.to(bgEgg.container, {
      y: -35,         // Move further away (up)
      scale: 0.85,    // Get smaller
      duration: duration / 2,
      yoyo: true,
      repeat: 1,
      ease: "sine.inOut",
      force3D: true
    }, 0);

    return new Promise(resolve => {
      tl.eventCallback("onComplete", resolve);
    });
  }

  updateEggPositions(isShuffling = false, customDuration = null) {
    const duration = customDuration || (isShuffling ? SHUFFLE_DURATION / 1000 : 0.6);
    
    this.eggs.forEach((egg, logicalId) => {
      const posIndex = this.eggOrder.indexOf(logicalId);
      const spotX = (posIndex - 1) * 110;
      
      gsap.to(egg.container, {
        x: spotX,
        y: 0,
        scale: 1,
        rotation: 0,
        duration: duration,
        ease: isShuffling ? "power2.inOut" : "back.out(1.4)",
        force3D: true,
        overwrite: "auto"
      });
      egg.setZIndex(10);
    });
  }

  updateScale() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scaleX = vw / this.REF_WIDTH;
    const scaleY = vh / this.REF_HEIGHT;
    this.scale = Math.min(scaleX, scaleY);
    
    const container = this.root.querySelector('#game-container');
    if (container) {
      container.style.transform = `scale(${this.scale})`;
    }
  }

  playSound(type) {
    if (this.isMuted) return;
    switch (type) {
      case SoundType.CLICK: soundEngine.playClick(); break;
      case SoundType.SHUFFLE: soundEngine.playShuffle(); break;
      case SoundType.CRACK: soundEngine.playCrack(); break;
      case SoundType.WIN: soundEngine.playWin(); break;
      case SoundType.MISS: soundEngine.playMiss(); break;
    }
  }

  handleSplashFinish() {
    this.playSound(SoundType.CLICK);
    const splashEl = document.getElementById('splash-screen');
    
    const tl = gsap.timeline({
      onComplete: () => {
        if (this.splashScreen) {
          this.splashScreen.destroy();
          this.splashScreen = null;
        }
        gsap.set(this.gameUIRef, { opacity: 1, y: 0, pointerEvents: 'auto' });
      }
    });

    if (splashEl) {
      tl.to(splashEl, {
        opacity: 0,
        scale: 1.05,
        duration: 0.6,
        ease: "power2.inOut"
      });
    }

    if (this.gameUIRef) {
      tl.fromTo(this.gameUIRef, 
        { opacity: 0, y: 30 },
        { 
          opacity: 1, 
          y: 0,
          duration: 0.8, 
          ease: "power3.out",
          force3D: true,
          pointerEvents: 'auto'
        }, 
        "-=0.4"
      );
    }
  }

  setMode(mode) {
    if (this.state.status !== GameStatus.IDLE) return;
    this.playSound(SoundType.CLICK);
    this.state.mode = mode;
    this.updateUI();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.playSound(SoundType.CLICK);
    this.injectIcon('#mute-icon', this.isMuted ? 'VolumeX' : 'Volume2');
    const btn = this.root.querySelector('#mute-btn');
    if (btn) {
      btn.className = `w-12 h-12 ${this.isMuted ? 'btn-silver-3d' : 'btn-orange-3d'} flex items-center justify-center active:translate-y-0.5 transition-colors`;
    }
  }

  adjustBet(type) {
    if (this.state.status !== GameStatus.IDLE) return;
    this.playSound(SoundType.CLICK);
    let newBet = type === 'half' ? Math.floor(this.state.bet / 2) : this.state.bet * 2;
    newBet = Math.max(MIN_BET, Math.min(newBet, MAX_BET));
    newBet = Math.min(newBet, Math.max(this.state.balance, MIN_BET));
    this.state.bet = newBet;
    this.updateUI();
  }

  handlePlay() {
    if (this.state.balance < this.state.bet) {
      this.playSound(SoundType.CLICK);
      this.openRefillModal();
      this.state.message = 'LOW BALANCE!';
      this.updateUI();
      return;
    }
    this.playSound(SoundType.CLICK);
    
    const winning = this.generateWinningIndices(this.state.mode);
    
    this.state.balance -= this.state.bet;
    this.state.status = GameStatus.PRE_SHUFFLE_REVEAL;
    this.state.selectedEggIndex = null;
    this.state.winningIndices = winning;
    this.state.message = 'WATCH CAREFULLY!';
    this.isResultPhase = false;

    this.updateUI();
    this.updateEggs();

    setTimeout(() => this.playSound(SoundType.SHUFFLE), 100);

    setTimeout(() => {
      this.shuffle();
    }, 1500);
  }

  generateWinningIndices(mode) {
    const indices = [0, 1, 2];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return mode === Mode.ONE_CHICKEN ? [indices[0]] : [indices[0], indices[1]];
  }

  async shuffle() {
    this.isResultPhase = false;
    this.state.status = GameStatus.SHUFFLING;
    this.state.message = 'SHUFFLING...';
    this.updateUI();
    this.updateEggs();
    
    for (let i = 0; i < SHUFFLE_COUNT; i++) {
      const idx1 = Math.floor(Math.random() * 3);
      let idx2 = Math.floor(Math.random() * 3);
      while (idx1 === idx2) idx2 = Math.floor(Math.random() * 3);

      this.playSound(SoundType.SHUFFLE);
      
      const currentDuration = SHUFFLE_DURATION * (0.8 + Math.random() * 0.4);
      await this.swapThimbles(idx1, idx2, currentDuration / 1000);
    }

    this.state.status = GameStatus.WAITING_FOR_SELECTION;
    this.state.message = 'CHOOSE AN EGG!';
    this.updateUI();
    this.updateEggs();
  }

  handleEggClick(logicalId) {
    if (this.state.status !== GameStatus.WAITING_FOR_SELECTION) return;

    this.playSound(SoundType.CLICK);
    const isWin = this.state.winningIndices.includes(logicalId);
    const multiplier = this.state.mode === Mode.ONE_CHICKEN ? MULTIPLIERS.ONE_CHICK : MULTIPLIERS.TWO_CHICK;
    const winAmount = isWin ? Math.floor(this.state.bet * multiplier) : 0;

    this.state.status = GameStatus.REVEALING;
    this.state.selectedEggIndex = logicalId;
    this.state.message = 'REVEALING...';
    this.updateUI();
    this.updateEggs();

    setTimeout(() => this.playSound(SoundType.CRACK), 600);

    setTimeout(() => {
      if (isWin) {
        this.playSound(SoundType.WIN);
      } else {
        this.playSound(SoundType.MISS);
      }
      
      this.state.balance += winAmount;
      this.state.message = isWin ? `WIN: ${winAmount} BDT` : 'TRY AGAIN!';
      this.updateUI();
      this.updateEggs();

      setTimeout(() => {
        this.isResultPhase = true;
        this.playSound(SoundType.CRACK);
        this.updateEggs();
      }, 800);

      setTimeout(() => {
        this.state.status = GameStatus.IDLE;
        this.state.message = 'PLACE A BET';
        this.state.selectedEggIndex = null;
        this.isResultPhase = false;
        this.updateUI();
        this.updateEggs();
      }, 3500);

    }, 1800); 
  }

  updateUI() {
    if (this.balanceText) this.balanceText.textContent = this.state.balance.toString();
    if (this.betText) this.betText.textContent = `🪙 ${this.state.bet} BDT`;
    if (this.messageText) this.messageText.textContent = this.state.message;

    const mode1Btn = this.root.querySelector('#mode-1-btn');
    const mode2Btn = this.root.querySelector('#mode-2-btn');
    if (mode1Btn && mode2Btn) {
      if (this.state.mode === Mode.ONE_CHICKEN) {
        mode1Btn.className = 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-blue-500 border-white text-white shadow-[0_0_20px_rgba(59,130,246,0.7)] scale-105';
        mode2Btn.className = 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-[#15153a]/80 border-transparent text-green-400 opacity-60';
      } else {
        mode1Btn.className = 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-[#15153a]/80 border-transparent text-blue-400 opacity-60';
        mode2Btn.className = 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-all bg-green-500 border-white text-white shadow-[0_0_20px_rgba(34,197,94,0.7)] scale-105';
      }
    }

    const playBtn = this.root.querySelector('#play-btn');
    if (playBtn) {
      if (this.state.status === GameStatus.IDLE) {
        playBtn.classList.remove('grayscale', 'opacity-50', 'pointer-events-none');
        playBtn.classList.add('hover:brightness-110', 'shadow-[0_10px_30px_rgba(41,163,41,0.5)]');
      } else {
        playBtn.classList.add('grayscale', 'opacity-50', 'pointer-events-none');
        playBtn.classList.remove('hover:brightness-110', 'shadow-[0_10px_30px_rgba(41,163,41,0.5)]');
      }
    }
  }

  updateEggs() {
    this.eggs.forEach((egg, i) => {
      egg.update({
        isWinner: this.state.winningIndices.includes(i),
        status: this.state.status,
        isSelected: this.state.selectedEggIndex === i,
        isResultPhase: this.isResultPhase
      });
    });
  }

  // Modals
  openHelpModal() {
    this.playSound(SoundType.CLICK);
    if (this.modalContainer) {
      this.modalContainer.classList.remove('pointer-events-none');
      this.modalContainer.innerHTML = `
        <div class="fixed inset-0 flex items-center justify-center p-6 bg-black/85 backdrop-blur-md">
          <div id="help-modal" class="bg-[#1d1d3b] w-full max-sm:w-[90%] max-w-sm rounded-[2.5rem] border border-white/20 p-8 shadow-2xl relative">
            <button id="close-help-btn" class="absolute top-6 right-6 p-2 text-white/40 hover:text-white transition-colors">
              <div id="close-icon-help"></div>
            </button>
            <h2 class="text-3xl font-logo text-amber-400 mb-8 text-center">How to Play</h2>
            <div class="space-y-6 text-white/80 text-sm leading-relaxed">
              <div class="flex gap-4 items-start">
                <div class="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0 font-black text-lg border border-amber-500/30">1</div>
                <p class="pt-1">Set your bet and pick a mode: 1 Chick (Harder, x2.91) or 2 Chicks (Easier, x1.45).</p>
              </div>
              <div class="flex gap-4 items-start">
                <div class="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0 font-black text-lg border border-amber-500/30">2</div>
                <p class="pt-1">The eggs will shuffle rapidly. Keep your eyes glued to the winner!</p>
              </div>
              <div class="flex gap-4 items-start">
                <div class="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0 font-black text-lg border border-amber-500/30">3</div>
                <p class="pt-1">Tap an egg to hatch it. If a chick is inside, you win the prize!</p>
              </div>
            </div>
            <button id="help-go-btn" class="w-full mt-10 py-5 btn-green-3d text-white font-black uppercase tracking-widest text-sm btn-3d">Let's Go!</button>
          </div>
        </div>
      `;
      this.injectIcon('#close-icon-help', 'X');
      
      const modal = this.root.querySelector('#help-modal');
      gsap.fromTo(modal, { opacity: 0, scale: 0.9, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "power3.out" });

      this.root.querySelector('#close-help-btn')?.addEventListener('click', () => this.closeModal('#help-modal'));
      this.root.querySelector('#help-go-btn')?.addEventListener('click', () => this.closeModal('#help-modal'));
    }
  }

  openRefillModal() {
    this.playSound(SoundType.CLICK);
    if (this.modalContainer) {
      this.modalContainer.classList.remove('pointer-events-none');
      this.modalContainer.innerHTML = `
        <div class="fixed inset-0 flex items-center justify-center p-6 bg-black/85 backdrop-blur-md">
          <div id="refill-modal" class="bg-[#1d1d3b] w-full max-w-[300px] rounded-[2rem] border border-white/20 p-6 shadow-2xl text-center">
            <div class="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-amber-500/20">
              <div id="coins-icon"></div>
            </div>
            <h2 class="text-xl font-black text-white mb-2 uppercase tracking-tighter">Refill Balance</h2>
            <p class="text-white/60 mb-6 text-[11px] px-2 leading-relaxed">Running low on BDT? Get a free refill to keep the game going!</p>
            <div class="bg-black/30 rounded-2xl p-4 mb-6 border border-white/5 shadow-inner">
              <span class="block text-white font-black text-3xl tracking-tighter">+🪙 ${REFILL_AMOUNT} BDT</span>
            </div>
            <div class="flex flex-col gap-3">
              <button id="confirm-refill-btn" class="w-full py-4 btn-green-3d text-white font-black uppercase tracking-widest text-xs btn-3d">Confirm Refill</button>
              <button id="cancel-refill-btn" class="w-full py-1 text-white/30 font-bold uppercase tracking-widest text-[10px] hover:text-white/60 transition-colors">Nevermind</button>
            </div>
          </div>
        </div>
      `;
      this.injectIcon('#coins-icon', 'Coins');
      
      const modal = this.root.querySelector('#refill-modal');
      gsap.fromTo(modal, { opacity: 0, scale: 0.9, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "power3.out" });

      this.root.querySelector('#confirm-refill-btn')?.addEventListener('click', () => {
        this.playSound(SoundType.WIN);
        this.state.balance += REFILL_AMOUNT;
        this.state.message = 'BALANCE REFILLED!';
        this.updateUI();
        this.closeModal('#refill-modal');
      });
      this.root.querySelector('#cancel-refill-btn')?.addEventListener('click', () => this.closeModal('#refill-modal'));
    }
  }

  openBetModal() {
    if (this.state.status !== GameStatus.IDLE) return;
    this.playSound(SoundType.CLICK);
    if (this.modalContainer) {
      this.modalContainer.classList.remove('pointer-events-none');
      const presets = [20, 100, 300, 800, 3000, 10000];
      this.modalContainer.innerHTML = `
        <div class="fixed inset-0 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
          <div id="bet-modal" class="modal-purple-3d w-full max-w-sm rounded-3xl p-6 relative flex flex-col gap-6">
            <button id="close-bet-btn" class="absolute -top-3 -right-3 w-10 h-10 bg-[#e91e63] rounded-xl border-4 border-[#1e0a45] flex items-center justify-center text-white shadow-lg active:scale-90 transition-transform">
              <div id="close-icon-bet"></div>
            </button>
            <div class="relative w-full h-14 bg-[#1e0a45] rounded-xl flex items-center px-4">
               <input id="bet-input" type="number" value="${this.state.bet}" class="bg-transparent w-full h-full text-white font-black text-xl outline-none" />
               <button id="clear-bet-btn" class="bg-[#8bc34a] w-8 h-8 rounded-lg flex items-center justify-center active:scale-90 transition-transform">
                  <div id="clear-icon"></div>
               </button>
            </div>
            <div class="grid grid-cols-2 gap-x-4 gap-y-4">
              ${presets.map(val => `<button class="preset-btn btn-magenta-3d py-4 text-white font-black text-lg btn-3d" data-val="${val}">${val}</button>`).join('')}
            </div>
            <button id="confirm-bet-btn" class="btn-green-large-3d w-full py-5 text-white font-black text-xl shadow-lg btn-3d">Place a bet</button>
          </div>
        </div>
      `;
      this.injectIcon('#close-icon-bet', 'X');
      this.injectIcon('#clear-icon', 'X');
      
      const modal = this.root.querySelector('#bet-modal');
      gsap.fromTo(modal, { opacity: 0, scale: 0.8, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "back.out(1.2)" });

      this.root.querySelector('#close-bet-btn')?.addEventListener('click', () => this.closeModal('#bet-modal'));
      this.root.querySelector('#clear-bet-btn')?.addEventListener('click', () => {
        const input = this.root.querySelector('#bet-input');
        if (input) input.value = '';
      });
      this.root.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const val = e.currentTarget.dataset.val;
          const input = this.root.querySelector('#bet-input');
          if (input && val) input.value = val;
          this.playSound(SoundType.CLICK);
        });
      });
      this.root.querySelector('#confirm-bet-btn')?.addEventListener('click', () => {
        const input = this.root.querySelector('#bet-input');
        if (input) {
          let numericBet = parseInt(input.value) || MIN_BET;
          numericBet = Math.max(MIN_BET, Math.min(numericBet, MAX_BET));
          numericBet = Math.min(numericBet, this.state.balance);
          this.state.bet = numericBet;
          this.updateUI();
        }
        this.closeModal('#bet-modal');
      });
    }
  }

  closeModal(selector) {
    this.playSound(SoundType.CLICK);
    const modal = this.root.querySelector(selector);
    if (modal) {
      gsap.to(modal, { 
        opacity: 0, 
        scale: 0.8, 
        y: 30, 
        duration: 0.25, 
        ease: "power2.in",
        onComplete: () => {
          if (this.modalContainer) {
            this.modalContainer.innerHTML = '';
            this.modalContainer.classList.add('pointer-events-none');
          }
        }
      });
    }
  }
}
