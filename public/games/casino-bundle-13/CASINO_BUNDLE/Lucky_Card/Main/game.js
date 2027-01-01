(function() {
    // ---------- CONSTANTS ----------
    const SUITS = ['spades', 'clubs', 'diamonds', 'hearts'];
    const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
    const SUIT_COLORS = { spades:'black', clubs:'black', diamonds:'red', hearts:'red' };
    const SUIT_SYMBOLS = { spades:'♠', clubs:'♣', diamonds:'♦', hearts:'♥' };
    const PAYOUT_ODDS = { color:2, suit:4 };
    const MIN_BET = 1, MAX_BET = 30;
    
    // ---------- STATE ----------
    let balance = 100;
    let bet = 1;
    let gameState = 'betting';
    let drawnCard = null;
    let lastPrediction = null;
    let statusMessage = "SELECT TO PLAY";
    let winAmount = null;
    let isMuted = false;
    let isTransitioning = false;
    
    // sound cache - using local files
    const sounds = {};
    const soundUrls = {
        click: 'sounds/click.mp3',
        cardReveal: 'sounds/card-reveal.mp3',
        win: 'sounds/win.mp3',
        lose: 'sounds/lose.mp3'
    };

    // DOM elements
    const container = document.getElementById('game-container');
    const splash = document.getElementById('splash');
    const splashLoader = document.getElementById('splash-loader');
    const splashEnter = document.getElementById('splash-enter');
    const progressBar = document.getElementById('progress-bar');
    const progressPercent = document.getElementById('progress-percent');
    const enterBtn = document.getElementById('enter-game-btn');
    const balanceSpan = document.getElementById('balance-display');
    const statusSpan = document.getElementById('status-message');
    const betSpan = document.getElementById('bet-amount');
    const muteBtn = document.getElementById('mute-btn');
    const muteIcon = document.getElementById('mute-icon');
    const refillBtn = document.getElementById('refill-btn');
    const rulesBtn = document.getElementById('rules-btn');
    const betSettingsBtn = document.getElementById('bet-settings-btn');
    const playBtn = document.getElementById('play-btn');
    const cardFlip = document.getElementById('card-flip');
    const cardFront = document.getElementById('card-front');
    const winBanner = document.getElementById('win-banner');
    const winAmountSpan = document.getElementById('win-amount');
    const multiplierColor = document.getElementById('multiplier-color');
    const multiplierSuit = document.getElementById('multiplier-suit');
    const coinContainer = document.getElementById('coin-container');

    // prediction buttons
    const predictBlack = document.getElementById('predict-black');
    const predictRed = document.getElementById('predict-red');
    const predictSpades = document.getElementById('predict-spades');
    const predictClubs = document.getElementById('predict-clubs');
    const predictHearts = document.getElementById('predict-hearts');
    const predictDiamonds = document.getElementById('predict-diamonds');
    const allPredictBtns = [predictBlack, predictRed, predictSpades, predictClubs, predictHearts, predictDiamonds];

    // modals
    const betSettingsModal = document.getElementById('bet-settings-modal');
    const betSettingsBackdrop = document.getElementById('bet-settings-backdrop');
    const closeBetSettings = document.getElementById('close-bet-settings');
    const betInput = document.getElementById('bet-input');
    const clearBetInput = document.getElementById('clear-bet-input');
    const confirmBet = document.getElementById('confirm-bet');
    const quickBetContainer = document.getElementById('quick-bet-container');
    
    const rulesModal = document.getElementById('rules-modal');
    const rulesBackdrop = document.getElementById('rules-backdrop');
    const closeRules = document.getElementById('close-rules');
    const rulesUnderstood = document.getElementById('rules-understood');
    
    const refillModal = document.getElementById('refill-modal');
    const refillBackdrop = document.getElementById('refill-backdrop');
    const closeRefill = document.getElementById('close-refill');
    const refillOptions = document.querySelectorAll('.refill-option');
    const refill1000 = document.getElementById('refill-1000');

    // ---------- HELPER FUNCTIONS ----------
    function formatCurrency(amount) { return amount + ' Coins'; }
    function generateDeck() { let deck=[]; for(let s of SUITS) for(let r of RANKS) deck.push({suit:s, rank:r, color:SUIT_COLORS[s]}); return deck; }
    function drawRandomCard() { let deck = generateDeck(); return deck[Math.floor(Math.random()*deck.length)]; }

    function playSound(key) {
        if (isMuted) return;
        let audio = sounds[key];
        if (audio) {
            // Reset the audio to start and play
            audio.currentTime = 0;
            audio.play().catch(error => {
                console.log('Sound play failed:', error);
            });
        }
    }

    // preload sounds with error handling
    function preloadSounds() {
        for (let [key, url] of Object.entries(soundUrls)) {
            let a = new Audio();
            
            // Add error handling
            a.addEventListener('error', (e) => {
                console.log(`Failed to load sound: ${key} from ${url}`);
                // Create a fallback silent audio
                sounds[key] = { play: () => {} };
            });
            
            // Add load success handler
            a.addEventListener('canplaythrough', () => {
                console.log(`Sound loaded: ${key}`);
            });
            
            a.src = url;
            a.load();
            a.volume = 0.6;
            sounds[key] = a;
        }
    }

    // update UI
    function updateUI() {
        balanceSpan.innerText = formatCurrency(balance);
        betSpan.innerText = bet;
        statusSpan.innerText = statusMessage;
        if (winAmount !== null && gameState === 'result') {
            winAmountSpan.innerText = '+ ' + formatCurrency(winAmount);
            winBanner.classList.remove('win-banner-hidden');
        } else {
            winBanner.classList.add('win-banner-hidden');
        }

        // prediction rings
        allPredictBtns.forEach(btn => btn.classList.remove('ring-4', 'ring-yellow-400', 'ring-offset-2', 'ring-offset-[#1a0a05]', 'z-10'));
        if (lastPrediction) {
            let val = lastPrediction.value;
            if (val === 'black') predictBlack.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
            else if (val === 'red') predictRed.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
            else if (val === 'spades') predictSpades.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
            else if (val === 'clubs') predictClubs.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
            else if (val === 'hearts') predictHearts.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
            else if (val === 'diamonds') predictDiamonds.classList.add('ring-4','ring-yellow-400','ring-offset-2','ring-offset-[#1a0a05]','z-10');
        }

        // multiplier highlight
        if (lastPrediction) {
            if (lastPrediction.type === 'color') {
                multiplierColor.classList.add('opacity-100','scale-105','brightness-125');
                multiplierColor.classList.remove('opacity-30','opacity-80');
                multiplierSuit.classList.add('opacity-30');
                multiplierSuit.classList.remove('opacity-100','scale-105','brightness-125');
            } else {
                multiplierSuit.classList.add('opacity-100','scale-105','brightness-125');
                multiplierSuit.classList.remove('opacity-30','opacity-80');
                multiplierColor.classList.add('opacity-30');
                multiplierColor.classList.remove('opacity-100','scale-105','brightness-125');
            }
        } else {
            multiplierColor.classList.remove('opacity-100','scale-105','brightness-125','opacity-30');
            multiplierSuit.classList.remove('opacity-100','scale-105','brightness-125','opacity-30');
            multiplierColor.classList.add('opacity-80');
            multiplierSuit.classList.add('opacity-80');
        }

        // play button enable/disable
        if (gameState !== 'betting' || !lastPrediction) {
            playBtn.disabled = true;
            playBtn.classList.add('bg-gray-800','grayscale','cursor-not-allowed','opacity-70');
            playBtn.classList.remove('bg-gradient-to-b','from-[#55efc4]','via-[#4cd137]','to-[#1b5e20]');
        } else {
            playBtn.disabled = false;
            playBtn.classList.remove('bg-gray-800','grayscale','cursor-not-allowed','opacity-70');
            playBtn.classList.add('bg-gradient-to-b','from-[#55efc4]','via-[#4cd137]','to-[#1b5e20]');
        }

        // bet settings button enable
        betSettingsBtn.disabled = gameState !== 'betting';
    }

    // card update
    function updateCard(card) {
        if (!card) {
            cardFlip.classList.remove('revealed');
            return;
        }
        let colorClass = card.color === 'red' ? 'text-[#a32219]' : 'text-[#1a1a1a]';
        let suitSymbol = SUIT_SYMBOLS[card.suit];
        cardFront.innerHTML = `
            <div class="absolute inset-0 opacity-[0.05] pointer-events-none overflow-hidden select-none">
                <div class="absolute top-2 left-2 text-2xl">❧</div>
                <div class="absolute top-2 right-2 text-2xl rotate-90">❧</div>
                <div class="absolute bottom-2 left-2 text-2xl -rotate-90">❧</div>
                <div class="absolute bottom-2 right-2 text-2xl rotate-180">❧</div>
                <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[180px] font-black opacity-20">${suitSymbol}</div>
            </div>
            <div class="flex flex-col items-center leading-none select-none self-start ${colorClass}">
                <span class="text-4xl font-black cinzel tracking-tighter drop-shadow-sm">${card.rank}</span>
                <span class="text-3xl mt-0.5 drop-shadow-sm">${suitSymbol}</span>
            </div>
            <div class="flex-1 flex items-center justify-center select-none relative">
                <span class="text-[140px] drop-shadow-[0_8px_16px_rgba(0,0,0,0.15)] z-10 ${colorClass}">${suitSymbol}</span>
                <div class="absolute w-32 h-32 blur-[60px] opacity-20 rounded-full ${card.color === 'red' ? 'bg-red-500' : 'bg-gray-900'}"></div>
            </div>
            <div class="flex flex-col items-center leading-none rotate-180 select-none self-end ${colorClass}">
                <span class="text-4xl font-black cinzel tracking-tighter drop-shadow-sm">${card.rank}</span>
                <span class="text-3xl mt-0.5 drop-shadow-sm">${suitSymbol}</span>
            </div>
            <div class="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/handmade-paper.png')] opacity-30 pointer-events-none rounded-xl"></div>
            <div class="absolute inset-0 bg-gradient-to-tr from-black/5 via-transparent to-black/5 pointer-events-none rounded-xl"></div>
        `;
        cardFlip.classList.add('revealed');
    }

    // reset after result
    function handleReset() {
        gameState = 'betting';
        drawnCard = null;
        winAmount = null;
        isTransitioning = false;
        cardFlip.classList.remove('revealed');
        if (lastPrediction) statusMessage = `Predicted: ${lastPrediction.value.toUpperCase()}`;
        else statusMessage = "SELECT TO PLAY";
        updateUI();
    }

    // spawn coins
    function spawnCoins() {
        for (let i=0; i<30; i++) {
            let coin = document.createElement('div');
            coin.className = 'coin';
            coin.style.left = Math.random() * 100 + '%';
            let duration = 1.5 + Math.random() * 2;
            coin.style.animation = `coin-fall ${duration}s linear forwards`;
            coinContainer.appendChild(coin);
            setTimeout(() => { if(coin.parentNode) coin.remove(); }, duration * 1000);
        }
    }

    // modals show/hide
    function showModal(modal) {
        modal.classList.remove('modal-hidden');
        modal.querySelector('.modal-backdrop-hidden')?.classList.remove('modal-backdrop-hidden');
    }
    function hideModal(modal) {
        modal.classList.add('modal-hidden');
        modal.querySelector('.absolute.inset-0')?.classList.add('modal-backdrop-hidden');
    }

    // ---------- SCALING FUNCTION ----------
    function handleResize() {
        // Get viewport dimensions
        let viewportWidth = window.innerWidth;
        let viewportHeight = window.innerHeight;
        
        // Use visualViewport for more accurate dimensions on mobile
        if (window.visualViewport) {
            viewportWidth = window.visualViewport.width;
            viewportHeight = window.visualViewport.height;
        }
        
        // Base game dimensions
        const baseWidth = 400;
        const baseHeight = 800;
        
        // Calculate scale to fit while maintaining aspect ratio
        let scaleX = viewportWidth / baseWidth;
        let scaleY = viewportHeight / baseHeight;
        
        // Use the smaller scale to ensure entire game fits
        let scale = Math.min(scaleX, scaleY);
        
        // Add a small safety margin (95% of max scale)
        scale = scale * 0.95;
        
        // Apply the scale
        if (container) {
            container.style.transform = `scale(${scale})`;
        }
    }

    // Set up resize listeners
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleResize);
        window.visualViewport.addEventListener('scroll', handleResize);
    } else {
        window.addEventListener('resize', handleResize);
    }
    
    // Call on load and orientation change
    window.addEventListener('load', handleResize);
    window.addEventListener('orientationchange', function() {
        setTimeout(handleResize, 100);
    });
    
    // Call immediately
    handleResize();

    // ---------- EVENT LISTENERS ----------
    // prediction clicks
    predictBlack.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'color', value:'black' };
        statusMessage = 'Predicted: BLACK';
        updateUI();
    });
    predictRed.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'color', value:'red' };
        statusMessage = 'Predicted: RED';
        updateUI();
    });
    predictSpades.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'suit', value:'spades' };
        statusMessage = 'Predicted: ♠';
        updateUI();
    });
    predictClubs.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'suit', value:'clubs' };
        statusMessage = 'Predicted: ♣';
        updateUI();
    });
    predictHearts.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'suit', value:'hearts' };
        statusMessage = 'Predicted: ♥';
        updateUI();
    });
    predictDiamonds.addEventListener('click', ()=>{
        if (gameState !== 'betting') return;
        playSound('click');
        lastPrediction = { type:'suit', value:'diamonds' };
        statusMessage = 'Predicted: ♦';
        updateUI();
    });

    // play
    playBtn.addEventListener('click', ()=>{
        if (gameState !== 'betting' || !lastPrediction || isTransitioning) return;
        if (balance < bet) {
            statusMessage = "Insufficient Balance!";
            playSound('click');
            showModal(refillModal);
            updateUI();
            return;
        }
        playSound('click');
        isTransitioning = true;
        gameState = 'revealing';
        balance -= bet;
        statusMessage = "Good luck!";
        updateUI();

        setTimeout(()=>{
            playSound('cardReveal');
            let card = drawRandomCard();
            drawnCard = card;
            updateCard(card);

            let won = false;
            if (lastPrediction.type === 'color') won = (card.color === lastPrediction.value);
            else won = (card.suit === lastPrediction.value);
            let odds = lastPrediction.type === 'color' ? PAYOUT_ODDS.color : PAYOUT_ODDS.suit;
            let payout = won ? bet * odds : 0;

            setTimeout(()=>{
                gameState = 'result';
                if (won) {
                    playSound('win');
                    balance += payout;
                    winAmount = payout;
                    statusMessage = `You have won: ${formatCurrency(payout)}`;
                    spawnCoins();
                } else {
                    playSound('lose');
                    winAmount = null;
                    statusMessage = "Better luck next time";
                }
                updateUI();

                setTimeout(()=>{
                    handleReset();
                }, 2200);
            }, 800);
        }, 100);
    });

    // mute
    muteBtn.addEventListener('click', ()=>{
        isMuted = !isMuted;
        if (isMuted) {
            muteIcon.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />';
            muteBtn.classList.add('grayscale','opacity-80');
        } else {
            muteIcon.innerHTML = '<path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>';
            muteBtn.classList.remove('grayscale','opacity-80');
        }
    });

    // bet settings
    betSettingsBtn.addEventListener('click', ()=>{
        playSound('click');
        betInput.value = bet;
        showModal(betSettingsModal);
    });
    closeBetSettings.addEventListener('click', ()=>{
        playSound('click');
        hideModal(betSettingsModal);
    });
    betSettingsBackdrop.addEventListener('click', ()=>{
        playSound('click');
        hideModal(betSettingsModal);
    });
    clearBetInput.addEventListener('click', ()=>{ betInput.value = ''; });
    confirmBet.addEventListener('click', ()=>{
        let val = parseInt(betInput.value);
        if (!isNaN(val) && val > 0) {
            bet = Math.min(val, balance);
        }
        playSound('click');
        hideModal(betSettingsModal);
        updateUI();
    });
    
    // quick bet buttons
    [1,2,3,5,10,25].forEach(v=>{
        let btn = document.createElement('button');
        btn.innerText = v;
        btn.className = `h-12 rounded-xl border-[2px] border-[#f3e5ab]/30 shadow-lg flex items-center justify-center cinzel text-lg font-black transition-all active:scale-95 bg-gradient-to-b from-[#3498db] to-[#2980b9] text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]`;
        btn.addEventListener('click', ()=>{
            bet = v;
            betInput.value = v;
            playSound('click');
            updateUI();
        });
        quickBetContainer.appendChild(btn);
    });

    // rules modal
    rulesBtn.addEventListener('click', ()=>{
        playSound('click');
        showModal(rulesModal);
    });
    closeRules.addEventListener('click', ()=>{
        playSound('click');
        hideModal(rulesModal);
    });
    rulesBackdrop.addEventListener('click', ()=>{
        playSound('click');
        hideModal(rulesModal);
    });
    rulesUnderstood.addEventListener('click', ()=>{
        playSound('click');
        hideModal(rulesModal);
    });

    // refill modal
    refillBtn.addEventListener('click', ()=>{
        playSound('click');
        showModal(refillModal);
    });
    closeRefill.addEventListener('click', ()=>{
        playSound('click');
        hideModal(refillModal);
    });
    refillBackdrop.addEventListener('click', ()=>{
        playSound('click');
        hideModal(refillModal);
    });
    function handleRefill(amount) {
        playSound('win');
        balance += amount;
        statusMessage = `Refilled: ${formatCurrency(amount)}`;
        spawnCoins();
        updateUI();
        hideModal(refillModal);
    }
    refillOptions.forEach(btn => {
        btn.addEventListener('click', (e)=>{
            let amount = parseInt(e.currentTarget.dataset.amount);
            handleRefill(amount);
        });
    });
    refill1000.addEventListener('click', ()=> handleRefill(1000));

    // splash screen & progress
    let progress = 0;
    let interval = setInterval(()=>{
        progress += Math.random() * 15;
        if (progress >= 100) {
            progress = 100;
            clearInterval(interval);
            setTimeout(()=>{
                splashLoader.classList.add('hidden');
                splashEnter.classList.remove('hidden');
                splashEnter.style.display = 'flex';
            }, 500);
        }
        progressBar.style.width = progress + '%';
        progressPercent.innerText = Math.round(progress) + '%';
    }, 150);

    enterBtn.addEventListener('click', ()=>{
        playSound('click');
        splash.classList.add('splash-exit');
        setTimeout(()=>{ splash.style.display = 'none'; }, 800);
    });

    // init sounds
    preloadSounds();

    // initial UI
    updateUI();
})();
