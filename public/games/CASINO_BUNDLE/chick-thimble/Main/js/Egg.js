
import { GameStatus } from './types.js';

const gsap = window.gsap;

export class Egg {
  constructor(parent, props) {
    this.eggRef = null;
    this.containerRef = null;
    this.topShellRef = null;
    this.fullEggRef = null;
    this.chickRef = null;
    this.resultTextRef = null;

    this.isWinner = props.isWinner;
    this.status = props.status;
    this.isSelected = props.isSelected;
    this.isResultPhase = props.isResultPhase;
    this.onClick = props.onClick;
    this.isCracked = false;

    this.container = document.createElement('div');
    this.container.className = "relative w-full aspect-[2/3] max-w-[130px] flex items-center justify-center";
    
    this.crackLinePath = this.generateCrackLine();
    this.render();
    parent.appendChild(this.container);
    this.update(props);
  }

  generateCrackLine() {
    let path = "";
    const startX = 300;
    const endX = 500;
    const yBase = 350;
    const segments = 12 + Math.floor(Math.random() * 6);
    const step = (endX - startX) / segments;

    for (let i = 1; i < segments; i++) {
      const x = startX + i * step + (Math.random() - 0.5) * 10;
      const y = yBase + (Math.random() - 0.5) * 45;
      path += `L ${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    path += `L ${endX} ${yBase}`;
    return path;
  }

  render() {
    this.container.innerHTML = `
      <div class="relative w-full h-full cursor-pointer flex items-center justify-center" style="transform-origin: bottom center">
        <svg viewBox="250 150 300 400" xmlns="http://www.w3.org/2000/svg" class="w-full h-full filter drop-shadow-[0_20px_25px_rgba(0,0,0,0.7)] overflow-visible">
          <defs>
            <radialGradient id="eggGoldGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="#fff8e1" />
              <stop offset="40%" stop-color="#fbbf24" />
              <stop offset="100%" stop-color="#92400e" />
            </radialGradient>
          </defs>
          
          <g id="egg-container" transform-origin="400px 450px">
            <path 
              d="M 300 350 A 100 140 0 0 0 500 350 A 100 120 0 0 0 300 350 Z" 
              fill="#451a03" 
              stroke="#271104"
              stroke-width="1"
            />

            <g id="chick-container" style="opacity: 0">
              <defs>
                <radialGradient id="chickBodyGrad" cx="45%" cy="40%" r="60%">
                  <stop offset="0%" stop-color="#fffde7" />
                  <stop offset="60%" stop-color="#fde047" />
                  <stop offset="100%" stop-color="#eab308" />
                </radialGradient>
                <radialGradient id="blushGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="#fecaca" stop-opacity="0.6" />
                  <stop offset="100%" stop-color="#fecaca" stop-opacity="0" />
                </radialGradient>
                <filter id="chickShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
                  <feOffset dx="0" dy="2" result="offsetblur" />
                  <feComponentTransfer>
                    <feFuncA type="linear" slope="0.5" />
                  </feComponentTransfer>
                  <feMerge>
                    <feMergeNode />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              
              <g id="chick-full-body" transform-origin="400px 320px" filter="url(#chickShadow)">
                <circle cx="400" cy="310" r="62" fill="url(#chickBodyGrad)" stroke="#a16207" stroke-width="1" />
                <path d="M 400 248 Q 400 230 415 235" fill="none" stroke="#eab308" stroke-width="4" stroke-linecap="round" />
                <path d="M 400 248 Q 395 225 385 235" fill="none" stroke="#eab308" stroke-width="3" stroke-linecap="round" />
                <path id="wing-left" d="M 345 310 Q 310 310 325 350 Q 345 340 345 310" fill="#facc15" stroke="#a16207" stroke-width="1" transform-origin="345px 310px" />
                <path id="wing-right" d="M 455 310 Q 490 310 475 350 Q 455 340 455 310" fill="#facc15" stroke="#a16207" stroke-width="1" transform-origin="455px 310px" />
                <circle cx="365" cy="315" r="12" fill="url(#blushGrad)" />
                <circle cx="435" cy="315" r="12" fill="url(#blushGrad)" />
                <g id="eyes">
                  <circle cx="378" cy="290" r="9" fill="#0f172a" />
                  <circle cx="375" cy="287" r="3" fill="white" />
                  <circle cx="422" cy="290" r="9" fill="#0f172a" />
                  <circle cx="419" cy="287" r="3" fill="white" />
                </g>
                <path d="M 390 305 L 410 305 L 400 325 Z" fill="#f97316" stroke="#c2410c" stroke-width="1" stroke-linejoin="round" />
                <path d="M 394 305 L 406 305 L 400 312 Z" fill="#fb923c" />
              </g>
            </g>

            <path id="bottom-shell" d="M 300 350 ${this.crackLinePath} A 100 120 0 0 1 300 350 Z" fill="url(#eggGoldGrad)" stroke="#8a6100" stroke-width="1.5" />
            <path id="top-shell" d="M 300 350 ${this.crackLinePath} A 100 140 0 0 0 300 350 Z" fill="url(#eggGoldGrad)" stroke="#8a6100" stroke-width="1.5" transform-origin="400px 350px" />
            <path id="full-egg" d="M 300 350 A 100 140 0 0 1 500 350 A 100 120 0 0 1 300 350 Z" fill="url(#eggGoldGrad)" stroke="#8a6100" stroke-width="1.5" />
          </g>
        </svg>
        <div id="result-text" style="opacity: 0" class="absolute top-[40%] text-red-500 font-black text-2xl drop-shadow-[0_2px_8px_rgba(0,0,0,1)] z-50 uppercase tracking-tighter">
          Miss!
        </div>
      </div>
    `;

    this.eggRef = this.container.querySelector('div');
    this.containerRef = this.container.querySelector('#egg-container');
    this.topShellRef = this.container.querySelector('#top-shell');
    this.fullEggRef = this.container.querySelector('#full-egg');
    this.chickRef = this.container.querySelector('#chick-container');
    this.resultTextRef = this.container.querySelector('#result-text');

    this.eggRef.addEventListener('click', () => this.onClick());
  }

  update(props) {
    this.isWinner = props.isWinner;
    this.status = props.status;
    this.isSelected = props.isSelected;
    this.isResultPhase = props.isResultPhase;

    const isRevealing = this.status === GameStatus.REVEALING;
    const isShuffling = this.status === GameStatus.SHUFFLING;
    const isPreReveal = this.status === GameStatus.PRE_SHUFFLE_REVEAL;
    const isIdle = this.status === GameStatus.IDLE;
    const shouldCrack = (isRevealing && this.isSelected) || this.isResultPhase;
    const shouldShowChicken = (this.isWinner && shouldCrack) || (this.isWinner && isPreReveal);

    // Reset logic when starting a new round or idle
    if (isIdle || isShuffling || isPreReveal) {
      this.isCracked = false;
      if (window.gsap) {
        window.gsap.killTweensOf([this.eggRef, this.containerRef, this.fullEggRef, this.topShellRef, this.chickRef, this.resultTextRef]);
      }
      
      if (!isPreReveal) {
        if (window.gsap) {
          window.gsap.set(this.eggRef, { y: 0, scale: 1, rotate: 0, x: 0 });
          window.gsap.set(this.containerRef, { x: 0, y: 0, rotate: 0 });
          window.gsap.set(this.fullEggRef, { opacity: 1, scale: 1 });
          window.gsap.set(this.topShellRef, { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 });
          window.gsap.set(this.chickRef, { y: 150, scale: 0.4, opacity: 0 });
          window.gsap.set(this.resultTextRef, { opacity: 0 });
        }
      } else {
        if (window.gsap) {
          window.gsap.set(this.fullEggRef, { scale: 1 });
          window.gsap.set(this.topShellRef, { x: 0, y: 0, rotate: 0, scale: 1 });
          window.gsap.set(this.resultTextRef, { opacity: 0 });
        }
      }
    }

    // Pre-reveal transparency
    if (isPreReveal) {
      if (window.gsap) {
        window.gsap.to([this.fullEggRef, this.topShellRef], { opacity: 0.3, duration: 0.4, ease: "power2.out" });
        if (this.isWinner) {
          window.gsap.to(this.chickRef, { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: "power2.out" });
        }
      }
    } else if (!shouldCrack && !this.isCracked) {
      if (window.gsap) {
        window.gsap.to([this.fullEggRef, this.topShellRef], { opacity: 1, duration: 0.3, ease: "power2.in" });
        if (!isPreReveal) {
          window.gsap.set(this.chickRef, { opacity: 0, y: 150 });
        }
      }
    }

    // Vibrate on selection
    if (isRevealing && this.isSelected && !this.isCracked) {
      if (window.gsap) {
        window.gsap.to(this.eggRef, {
          rotate: (i) => i % 2 === 0 ? 6 : -6,
          x: (i) => i % 2 === 0 ? 2 : -2,
          duration: 0.04,
          repeat: 15,
          yoyo: true,
          onComplete: () => window.gsap.set(this.eggRef, { rotate: 0, x: 0 })
        });
      }
    }

    // Hatching sequence
    if (shouldCrack && !this.isCracked) {
      this.isCracked = true;
      if (window.gsap) {
        const tl = window.gsap.timeline({ delay: 0.4 });
        
        tl.to(this.containerRef, {
          x: "+=3",
          y: "+=2",
          rotate: 1.5,
          duration: 0.05,
          repeat: 5,
          yoyo: true,
          ease: "none"
        }, 0);

        tl.to(this.fullEggRef, { opacity: 0, scale: 1.1, duration: 0.1 }, 0.3);
        
        tl.to(this.topShellRef, {
          opacity: 0,
          duration: 0.4,
          ease: "power2.out"
        }, 0.3);

        if (shouldShowChicken) {
          tl.set(this.chickRef, { y: 0, scale: 1, opacity: 1 }, 0);
          const wingLeft = this.chickRef.querySelector('#wing-left');
          const wingRight = this.chickRef.querySelector('#wing-right');
          if (wingLeft && wingRight) {
             window.gsap.to(wingLeft, { rotate: -35, repeat: -1, yoyo: true, duration: 0.25, transformOrigin: "right top", ease: "power1.inOut" });
             window.gsap.to(wingRight, { rotate: 35, repeat: -1, yoyo: true, duration: 0.25, transformOrigin: "left top", ease: "power1.inOut" });
          }
        }

        if (!this.isWinner && this.isSelected) {
          window.gsap.fromTo(this.resultTextRef,
            { opacity: 0, scale: 0.5, y: 10 },
            { opacity: 1, scale: 1, y: -20, duration: 0.4, ease: "back.out(1.8)", delay: 0.7 }
          );
        }
      }
    }
  }

  setPosition(x) {
    this.container.style.transform = `translateX(${x}px)`;
  }

  setZIndex(z) {
    this.container.style.zIndex = z.toString();
  }
}
