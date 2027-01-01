
export class SplashScreen {
  constructor(parent, onFinish) {
    this.onFinish = onFinish;
    this.progress = 0;
    this.isLoaded = false;
    this.mascotRef = null;
    this.logoRef = null;
    this.progressBarRef = null;
    this.startBtnRef = null;
    this.interval = null;

    this.container = document.createElement('div');
    this.container.id = 'splash-screen';
    this.container.className = 'fixed inset-0 z-[1000] bg-[#0b011e] flex flex-col items-center justify-center overflow-hidden';
    
    this.render();
    parent.appendChild(this.container);
    this.startLoading();
    this.initAnimations();
  }

  render() {
    this.container.innerHTML = `
      <div class="absolute inset-0 z-0">
        <div class="absolute inset-0 bg-gradient-to-b from-[#0d0121] via-[#2e0b5e] to-[#0b011e]"></div>
        <div class="absolute bottom-0 left-0 w-full h-1/2 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
      </div>

      <div class="relative z-10 flex flex-col items-center">
        <div id="splash-mascot" class="mb-8">
          <svg width="120" height="120" viewBox="0 0 200 200">
            <defs>
              <radialGradient id="splashEggGrad" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stop-color="#fff8e1" />
                <stop offset="40%" stop-color="#fbbf24" />
                <stop offset="100%" stop-color="#92400e" />
              </radialGradient>
            </defs>
            <path 
              d="M 50 120 A 50 70 0 0 1 150 120 A 50 60 0 0 1 50 120 Z" 
              fill="url(#splashEggGrad)"
              stroke="#8a6100"
              stroke-width="2"
            />
          </svg>
        </div>

        <h1 id="splash-logo" class="text-6xl font-logo text-white mb-2 drop-shadow-[0_0_20px_rgba(255,255,255,0.4)]">
          Chick Thimble
        </h1>
        
        <p class="text-amber-400 font-black tracking-[0.3em] text-[10px] uppercase mb-12">
          Master the golden hatch
        </p>

        <div id="loading-container" class="w-64">
          <div class="h-2 w-full bg-white/10 rounded-full overflow-hidden mb-3 p-[2px]">
            <div id="progress-bar" class="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-200" style="width: 0%"></div>
          </div>
          <div class="flex justify-between items-center px-1">
            <span class="text-white/40 text-[9px] font-bold uppercase tracking-widest">Loading Assets...</span>
            <span id="progress-text" class="text-amber-400 text-[10px] font-black">0%</span>
          </div>
        </div>
      </div>
    `;

    this.mascotRef = this.container.querySelector('#splash-mascot svg');
    this.logoRef = this.container.querySelector('#splash-logo');
    this.progressBarRef = this.container.querySelector('#progress-bar');
  }

  startLoading() {
    this.interval = setInterval(() => {
      this.progress += Math.random() * 15;
      if (this.progress >= 100) {
        this.progress = 100;
        clearInterval(this.interval);
        setTimeout(() => this.showStartButton(), 500);
      }
      this.updateProgress();
    }, 200);
  }

  updateProgress() {
    if (this.progressBarRef) {
      this.progressBarRef.style.width = `🪙 ${this.progress}%`;
    }
    const text = this.container.querySelector('#progress-text');
    if (text) {
      text.textContent = `🪙 ${Math.floor(this.progress)}%`;
    }
  }

  showStartButton() {
    this.isLoaded = true;
    const loadingContainer = this.container.querySelector('#loading-container');
    if (loadingContainer) {
      loadingContainer.remove();
    }

    const btn = document.createElement('button');
    btn.className = 'bg-gradient-to-b from-[#7cfc00] to-[#32cd32] px-12 py-4 rounded-2xl text-white font-black text-xl shadow-[0_8px_0_#228b22,0_15px_30px_rgba(50,205,50,0.4)] uppercase tracking-wider active:translate-y-1 transition-transform';
    btn.textContent = 'Start Game';
    btn.onclick = () => this.onFinish();
    
    const content = this.container.querySelector('.relative.z-10');
    if (content) {
      content.appendChild(btn);
      gsap.fromTo(btn,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }
      );
    }
  }

  initAnimations() {
    if (this.mascotRef) {
      gsap.to(this.mascotRef, {
        y: -20,
        rotate: 5,
        duration: 2,
        repeat: -1,
        yoyo: true,
        ease: "power1.inOut"
      });
    }

    if (this.logoRef) {
      gsap.fromTo(this.logoRef, 
        { opacity: 0, scale: 0.8 }, 
        { opacity: 1, scale: 1, duration: 1, ease: "back.out(1.7)" }
      );
    }
  }

  destroy() {
    clearInterval(this.interval);
    this.container.remove();
  }
}
