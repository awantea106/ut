/**
 * Dramatis Ular Tangga - Standalone Bot Edition v2.5-refined
 * All logic runs locally in the browser to avoid server resource limits.
 */
console.log("🎮 Game Logic v2.5-refined Loaded Successfully!");

function safeSetText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
    else console.warn(`Element #${id} not found for update.`);
}

function restartGame() {
    console.log("🔄 Resetting game and clearing all asynchronous processes...");
    isAnimating = false;
    clearAllTimers();
    stopSound('spider');
    stopSound('scorpion');
    document.body.style.filter = 'none';

    const loader = document.getElementById('game-transition-loader');
    if (loader) loader.style.display = 'flex';

    setTimeout(() => {
        // 1. Fully reset player stats but preserve names
        const p1Name = gameState.player1.name;
        const p2Name = gameState.player2.name;

        gameState.player1 = { name: p1Name, position: 0, items: { antidote: 0, auto_dice: 0, snake_gift: 0, double_dice: 0, teleport: 0, magnet: 0 }, auto_dice_active: false, double_dice_active: false, snake_gift_active: false, shield_charges: 0, stuck_spider: false, scorpion_penalty: 0 };
        gameState.player2 = { name: p2Name, position: 0, items: { antidote: 0, auto_dice: 0, snake_gift: 0, double_dice: 0, teleport: 0, magnet: 0 }, auto_dice_active: false, double_dice_active: false, snake_gift_active: false, shield_charges: 0, stuck_spider: false, scorpion_penalty: 0 };

        gameState.currentTurn = 1;
        gameState.gameOver = false;

        // 2. ALWAYS randomize board regardless of mode
        generateBoard(gameState.difficulty);

        // 3. Clear UI states
        const gameOverModal = document.getElementById('gameOverModal');
        if (gameOverModal) gameOverModal.style.display = 'none';

        const pBag = document.getElementById('player-bag');
        if (pBag) pBag.querySelectorAll('.item-slot').forEach(s => s.classList.remove('active', 'has-item'));

        // 4. Forced UI refresh
        renderBoard();
        updatePieces();
        updateCustomCounts();
        updateHeaderUI();

        // RESTORE CUSTOM MODE UI
        if (gameState.difficulty === 'custom') {
            const osb = document.getElementById('openSettingsBtn');
            if (osb) osb.style.setProperty('display', 'flex', 'important');
            // Keep customizer closed until user clicks Settings button
            const cm = document.getElementById('customizerModal');
            if (cm) cm.style.display = 'none';
        } else {
            // Hide settings button completely for non-custom modes
            const osb = document.getElementById('openSettingsBtn');
            if (osb) osb.style.setProperty('display', 'none', 'important');
            // Ensure customizer modal is closed
            const cm = document.getElementById('customizerModal');
            if (cm) cm.style.display = 'none';
        }

        if (loader) loader.style.display = 'none';

        // Re-enable roll button
        // Re-enable roll button visually and functionally
        const rollBtn = document.getElementById('rollBtn');
        if (rollBtn) {
            rollBtn.disabled = false;
            rollBtn.style.opacity = '1';
            rollBtn.style.cursor = 'pointer';
            rollBtn.style.pointerEvents = 'auto'; // Release lock
        }
        
        // Trigger turn notification and dice glow for the first turn!
        updateAnimationState(false);

        // Re-enable bag buttons
        document.querySelectorAll('.slot-use-btn').forEach(btn => {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.style.pointerEvents = 'auto';
        });

        showToast("Game Direset! ✨", 'success');
    }, 1000);
}

function updateScoreUI() {
    safeSetText('header-wins', gameState.wins);
    safeSetText('header-losses', gameState.losses);
    safeSetText('modal-wins', gameState.wins);
    safeSetText('modal-losses', gameState.losses);
}

function updateHeaderUI() {
    // 1. Update Mode Label
    let modeText = "Mudah";
    if (gameState.difficulty === 'hard') modeText = "Menantang";
    else if (gameState.difficulty === 'custom') modeText = "Kostum";
    safeSetText('header-mode-label', modeText);

    // Update utility button avatar
    const avatarBtn = document.querySelector('.utility-btn[title="Karakter"]');
    if (avatarBtn) {
        avatarBtn.textContent = gameState.selectedEmoji;
    }
    
    // 2. Update Names
    safeSetText('header-p1-name', gameState.player1.name || "P1");
    
    let p2DisplayName = gameState.player2.name;
    if (gameMode === 'bot' && !p2DisplayName) p2DisplayName = "Bot";
    if (!p2DisplayName) p2DisplayName = (gameMode === 'online') ? "Lawan..." : "P2";

    safeSetText('header-p2-name', p2DisplayName);

    // 3. Update Positions
    safeSetText('header-p1-pos', gameState.player1.position);
    safeSetText('header-p2-pos', gameState.player2.position);

    // 4. Update Scores
    updateScoreUI();
}

function getWeightedRandomItem() {
    const weights = [
        { type: 'magnet', w: 35 },
        { type: 'antidote', w: 35 },
        { type: 'auto_dice', w: 30 },
        { type: 'teleport', w: 20 },
        { type: 'snake_gift', w: 20 },
        { type: 'double_dice', w: 10 }
    ];
    const total = 150;
    let r = Math.floor(Math.random() * total);
    let cumulative = 0;
    for (const item of weights) {
        cumulative += item.w;
        if (r < cumulative) return item.type;
    }
    return 'antidote'; // Fallback
}


// --- GLOBALS & STATE ---
let gameState = {
    player1: { name: 'Player 1', position: 0, items: { antidote: 0, auto_dice: 0, snake_gift: 0, double_dice: 0, teleport: 0, magnet: 0 }, auto_dice_active: false, double_dice_active: false, shield_charges: 0, stuck_spider: false, scorpion_penalty: 0 },
    player2: { name: 'Computer 🤖', position: 0, items: { antidote: 0, auto_dice: 0, snake_gift: 0, double_dice: 0, teleport: 0, magnet: 0 }, auto_dice_active: false, double_dice_active: false, shield_charges: 0, stuck_spider: false, scorpion_penalty: 0 },
    currentTurn: 1,
    gameOver: false,
    snakes: {},
    ladders: {},
    gifts: {},
    traps: {},
    selectedEmoji: '🦊', // Default emoji
    difficulty: 'easy', // easy or hard
    wins: 0,
    losses: 0,
    lastHelipad: 1, // Default start
    helipads: [1, 37, 51, 83, 99] // Strategic landing zones
};

let myPlayerNumber = 1; // 1 = host/player1, 2 = guest/player2 in multiplayer

// === MULTIPLAYER GLOBALS ===
let gameMode = 'bot';       // 'bot' | 'local' | 'online'
let isHost = false;
let broadcastCh = null;     // BroadcastChannel for local multi-tab play
let rtcPeer = null;         // RTCPeerConnection for online P2P
let rtcDataCh = null;       // RTCDataChannel for online P2P
let onlineRoomCode = null;  // Active room code
let signalingPoller = null; // Interval that polls /room/signal/<code>
// --- PERFORMANCE & STABILITY SAFETY ---
let timerPool = [];
function safeTimeout(fn, ms) {
    const id = setTimeout(() => {
        // Remove from pool when executed
        timerPool = timerPool.filter(t => t !== id);
        fn();
    }, ms);
    timerPool.push(id);
    return id;
}
function clearAllTimers() {
    console.log(`🧹 Clearing ${timerPool.length} active timers...`);
    timerPool.forEach(id => clearTimeout(id));
    timerPool = [];
    // Reset animation state
    animRefCount = 0;
    updateAnimationState(false);
}

let isAnimating = false; // Legacy bit, still checked by some logic
let animRefCount = 0;

function updateAnimationState(isStarting) {
    if (isStarting) animRefCount++;
    else animRefCount = Math.max(0, animRefCount - 1);

    isAnimating = animRefCount > 0;
    const shield = document.getElementById('ui-shield');
    const rollBtn = document.getElementById('rollBtn');
    const isPlayerTurn = !gameState.gameOver && (
        gameMode === 'bot'
            ? gameState.currentTurn === 1
            : gameState.currentTurn === myPlayerNumber
    );

    if (shield) shield.style.display = isAnimating ? 'block' : 'none';

    // Core Roll Button Logic: Only active if NOT animating AND it's player turn
    if (rollBtn) {
        rollBtn.disabled = isAnimating || !isPlayerTurn;
        rollBtn.style.opacity = (isAnimating || !isPlayerTurn) ? '0.5' : '1';
        rollBtn.style.cursor = (isAnimating || !isPlayerTurn) ? 'not-allowed' : 'pointer';
    }

    // Bag buttons follow animation state only (can use items on your turn only)
    document.querySelectorAll('.slot-use-btn').forEach(btn => {
        const disabled = isAnimating || !isPlayerTurn;
        btn.style.opacity = disabled ? '0.5' : '1';
        btn.style.pointerEvents = disabled ? 'none' : 'auto';
    });
}
let soundEnabled = true;

// WebView Detection
const isWebView = (() => {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes('wv') || ua.includes('webview') || (ua.includes('android') && !ua.includes('chrome'));
})();

if (isWebView) console.log('WebView detected - applying compatibility fixes');

// --- AUDIO SYSTEM ---
const audioFiles = {
    bgMusic: 'static/audio/bg-music.mp3',
    diceRoll: 'static/audio/dice-roll.wav',
    move: 'static/audio/move.wav',
    ladder: 'static/audio/ladder.wav',
    snakeStrike: 'static/audio/snake-strike.wav',
    snake: 'static/audio/snake.wav',
    scorpion: 'static/audio/scorpion.mp3',
    spider: 'static/audio/spider.mp3',
    win: 'static/audio/win.mp3',
    lose: 'static/audio/lose.wav',
    hore: 'static/audio/hore.wav',
    aduh: 'static/audio/aduh.wav',
    gift: 'static/audio/gift.mp3',
    thankYou: 'static/audio/thank-you.wav',
    teleport: 'static/audio/thunder.mp3', // Guntur/Thunder sound for teleport
    heli: 'static/audio/heli.mp3'
};
const audioElements = {};
Object.keys(audioFiles).forEach(key => {
    audioElements[key] = new Audio(audioFiles[key]);
    audioElements[key].preload = 'auto';
    audioElements[key].load(); // Explicit load
});

// Sound Context Helper for Mobile/WebView
let hasUnlockedAudio = false;
function initAudio() {
    if (hasUnlockedAudio) return;
    hasUnlockedAudio = true;

    console.log("🔊 Unlocking audio context...");
    Object.keys(audioElements).forEach(key => {
        const el = audioElements[key];
        el.play().then(() => {
            el.pause();
            el.currentTime = 0;
        }).catch(e => {
            // Silently fail, just trying to unlock
        });
    });

    // Auto-start background music with loop
    if (audioElements.bgMusic) {
        audioElements.bgMusic.loop = true;
        audioElements.bgMusic.volume = 0.2; // Significantly lowered for subtle background feel
        console.log("🎵 Attempting to play background music (MP3)...");
        audioElements.bgMusic.play().then(() => {
            console.log("✅ Background music playing successfully!");
        }).catch(e => {
            console.warn("⚠️ Background music blocked by browser - will retry on Start Game");
        });
    }
}

// Global unlock on first interaction
window.addEventListener('mousedown', initAudio, { once: true });
window.addEventListener('touchstart', initAudio, { once: true });
window.addEventListener('click', initAudio, { once: true });


let lastSoundTimestamps = {}; // Sound spam guard

function playSound(name) {
    if (!soundEnabled || !audioElements[name]) return;

    const now = Date.now();
    const threshold = name === 'move' ? 100 : 500; // Fast for steps, slow for traps

    if (lastSoundTimestamps[name] && (now - lastSoundTimestamps[name] < threshold)) {
        return;
    }

    lastSoundTimestamps[name] = now;
    audioElements[name].currentTime = 0;
    audioElements[name].play().catch(e => {
        // Silently handle browser auto-play blocks
    });
}

function rampVolume(name, target, duration) {
    const el = audioElements[name];
    if (!el) return;
    const start = el.volume;
    const startTime = Date.now();

    const ticker = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        el.volume = start + (target - start) * progress;
        if (progress >= 1) clearInterval(ticker);
    }, 100);
    
    // Simpan ticker di pool timer agar dibersihkan saat reset game
    timerPool.push(ticker);
}

function stopSound(name) {
    if (audioElements[name]) {
        audioElements[name].pause();
        audioElements[name].currentTime = 0;
    }
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const btn = document.getElementById('soundToggle');
    btn.textContent = soundEnabled ? '🔊' : '🔇';
}

// --- BOARD GENERATION ---
function generateBoard(difficulty = 'easy') {
    const snakes = {};
    const ladders = {};
    const connections = {};
    const startPoints = new Set();

    function causesCycle(start, target) {
        let curr = target;
        let visited = new Set([start]);
        while (connections[curr]) {
            curr = connections[curr];
            if (visited.has(curr)) return true;
            visited.add(curr);
        }
        return false;
    }

    // Snakes - more in hard mode
    const numSnakes = difficulty === 'hard'
        ? Math.floor(Math.random() * 6) + 15  // 15-20 for hard
        : Math.floor(Math.random() * 3) + 8;  // 8-10 for easy

    for (let i = 0; i < numSnakes; i++) {
        let attempts = 0;
        while (attempts < 50) {
            let head = Math.floor(Math.random() * 79) + 20; // 20-98
            let tail = Math.floor(Math.random() * (head - 12)) + 2;
            if (!startPoints.has(head) && !causesCycle(head, tail)) {
                snakes[head] = tail;
                connections[head] = tail;
                startPoints.add(head);
                break;
            }
            attempts++;
        }
    }

    // Ladders - more in hard mode
    const numLadders = difficulty === 'hard'
        ? Math.floor(Math.random() * 4) + 12  // 12-15 for hard
        : Math.floor(Math.random() * 3) + 8;  // 8-10 for easy

    for (let i = 0; i < numLadders; i++) {
        let attempts = 0;
        while (attempts < 50) {
            let bottom = Math.floor(Math.random() * 84) + 2; // 2-85
            let top = Math.floor(Math.random() * (99 - (bottom + 10))) + (bottom + 10);
            if (!startPoints.has(bottom) && !causesCycle(bottom, top)) {
                ladders[bottom] = top;
                connections[bottom] = top;
                startPoints.add(bottom);
                break;
            }
            attempts++;
        }
    }

    // Gifts - dramatically more as requested
    const gifts = {};
    let giftsPlaced = 0;
    // Easy: 25, Hard: Balanced density (max ~45)
    const maxGifts = (difficulty === 'hard') ? 45 : (difficulty === 'easy' ? 25 : 15);

    let attempts = 0;
    while (giftsPlaced < maxGifts && attempts < 200) {
        let pos = Math.floor(Math.random() * 98) + 2; // 2-99
        if (!snakes[pos] && !ladders[pos] && !gifts[pos]) {
            gifts[pos] = true;
            giftsPlaced++;
        }
        attempts++;
    }

    // Traps - double in hard mode
    const traps = {};
    const trapTypes = ['spider', 'scorpion', 'cliff'];
    const trapIcons = ['🌿', '🌳'];
    const maxTraps = difficulty === 'hard' ? 15 : 10;
    let trapsPlaced = 0;
    let trapAttempts = 0;

    while (trapsPlaced < maxTraps && trapAttempts < 100) {
        let pos = Math.floor(Math.random() * 91) + 5; // 5-95
        if (!snakes[pos] && !ladders[pos] && !gifts[pos] && !traps[pos]) {
            traps[pos] = {
                type: trapsPlaced < (maxTraps / 2) ? trapTypes[Math.floor(Math.random() * 3)] : 'none',
                icon: trapIcons[Math.floor(Math.random() * 2)]
            };
            trapsPlaced++;
        }
        trapAttempts++;
    }

    gameState.snakes = snakes;
    gameState.ladders = ladders;
    gameState.gifts = gifts;
    gameState.traps = traps;

    validateAndFixLoops(); // Ensure initial generation is loop-free
}

// --- UI RENDERING ---
function renderBoard() {
    const board = document.getElementById('board');
    board.innerHTML = '';
    const natureClasses = ['grass', 'grass', 'dirt', 'sand', 'path', 'path'];

    for (let i = 100; i >= 1; i--) {
        const row = Math.floor((100 - i) / 10);
        const col = (100 - i) % 10;
        const cellNumber = row % 2 === 0 ? i : (100 - (row * 10) - (9 - col));

        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.id = `cell-${cellNumber}`;
        cell.style.overflow = 'visible';
        cell.style.zIndex = '1';

        if (cellNumber !== 1 && cellNumber !== 100) {
            cell.classList.add(natureClasses[Math.floor(Math.random() * natureClasses.length)]);
        }

        const numSpan = document.createElement('span');
        numSpan.className = 'cell-number';
        numSpan.textContent = cellNumber;
        cell.appendChild(numSpan);

        if (cellNumber === 100) {
            cell.classList.add('finish');
            cell.innerHTML += '<div class="trophy-icon">🏆</div>';
        } else if (cellNumber === 1) {
            cell.classList.add('start');
            cell.innerHTML += '<div class="start-label"><span>MULAI</span><div class="start-icon">🚀</div></div>';
        } else if (gameState.snakes[cellNumber]) {
            cell.classList.add('snake');
            cell.innerHTML += '<div class="icon">🐍</div>';
        } else if (gameState.ladders[cellNumber]) {
            cell.classList.add('ladder');
            cell.innerHTML += '<div class="icon">🪜</div>';
        } else if (gameState.gifts[cellNumber]) {
            cell.classList.add('gift');
            cell.innerHTML += '<div class="gift-emoji">🎁</div>';
            cell.onclick = () => showNatureInfo(cellNumber, 'gift');
        } else if (gameState.traps[cellNumber]) {
            cell.classList.add('trap-cell');
            const trapDiv = document.createElement('div');
            trapDiv.className = 'trap-icon';
            const trapData = gameState.traps[cellNumber];
            trapDiv.textContent = trapData.icon;
            cell.appendChild(trapDiv);
            cell.onclick = () => showNatureInfo(cellNumber, trapData.type);
        } else {
            // Nature cells info
            const classes = Array.from(cell.classList);
            if (classes.some(c => ['grass', 'dirt', 'sand', 'path'].includes(c))) {
                cell.onclick = () => showNatureInfo(cellNumber, 'none');
            }
        }

        if (gameState.snakes[cellNumber]) {
            cell.onclick = () => showPathPreview(cellNumber, gameState.snakes[cellNumber], 'snake');
        } else if (gameState.ladders[cellNumber]) {
            cell.onclick = () => showPathPreview(cellNumber, gameState.ladders[cellNumber], 'ladder');
        }

        board.appendChild(cell);
    }
    updatePieces();
}



const safeToggleClass = (id, className, state) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle(className, state);
};

function updatePieces() {


    document.querySelectorAll('.player-piece').forEach(p => p.remove());
    
    let p1Emoji = gameState.player1.emoji || '🦊';
    let p2Emoji = gameState.player2.emoji || '🤖';

    if (isHost || gameMode === 'local' || gameMode === 'bot') {
        p1Emoji = gameState.selectedEmoji || '🦊';
        gameState.player1.emoji = p1Emoji;
    } else if (gameMode === 'online') {
        // Online mode: Strictly isolate self from opponent
        if (myPlayerNumber === 2) {
            p2Emoji = gameState.selectedEmoji || '🤖';
            gameState.player2.emoji = p2Emoji;
            // p1Emoji remains gameState.player1.emoji (received from host)
        } else {
            p1Emoji = gameState.selectedEmoji || '🦊';
            gameState.player1.emoji = p1Emoji;
            // p2Emoji remains gameState.player2.emoji (received from guest)
        }
    }

    if (gameState.player1.position > 0) addPiece(gameState.player1.position, 'player1', p1Emoji);
    if (gameState.player2.position > 0) addPiece(gameState.player2.position, 'player2', p2Emoji);

    // Update Linear Header Positions
    safeSetText('header-p1-pos', gameState.player1.position);
    safeSetText('header-p2-pos', gameState.player2.position);

    // Keep internal card highlights if elements exist (invisible but logic preserved)
    const p1Card = document.getElementById('player1-card');
    if (p1Card) p1Card.classList.toggle('active', gameState.currentTurn === 1);
    const p2Card = document.getElementById('player2-card');
    if (p2Card) p2Card.classList.toggle('active', gameState.currentTurn === 2);

    const myP = gameState['player' + myPlayerNumber];

    // Update Items
    safeSetText('antidote-count', myP.items.antidote);
    safeSetText('autodice-count', myP.items.auto_dice);

    // Shield display: Percentage when active
    let shieldBadge = myP.items.snake_gift;
    if (myP.shield_charges === 1) shieldBadge = "50%";
    else if (myP.shield_charges === 2) shieldBadge = "100%";
    safeSetText('snake-count', shieldBadge);

    safeSetText('doubledice-count', myP.items.double_dice);
    safeSetText('teleport-count', myP.items.teleport);
    safeSetText('magnet-count', myP.items.magnet);

    // Toggle HAS-ITEM class
    safeToggleClass('antidote-slot', 'has-item', myP.items.antidote > 0);
    safeToggleClass('autodice-slot', 'has-item', myP.items.auto_dice > 0);
    safeToggleClass('snake-slot', 'has-item', myP.items.snake_gift > 0 || myP.shield_charges > 0);
    safeToggleClass('double-dice-slot', 'has-item', myP.items.double_dice > 0);
    safeToggleClass('teleport-slot', 'has-item', myP.items.teleport > 0);
    safeToggleClass('magnet-slot', 'has-item', myP.items.magnet > 0);

    safeToggleClass('autodice-slot', 'active', myP.auto_dice_active);
    safeToggleClass('double-dice-slot', 'active', myP.double_dice_active);
    safeToggleClass('snake-slot', 'active', myP.snake_gift_active);
}

function updateMagnetUI() {
    const myP = gameState['player' + myPlayerNumber];
    safeSetText('magnet-count', myP.items.magnet);
    safeToggleClass('magnet-slot', 'has-item', myP.items.magnet > 0);
}

// Returns 1 (no flip) or -1 (flip) based on board row direction.
// Most emoji on Android/Windows face LEFT by default, so:
//   Even rows (pos 1-10, 21-30...) path goes RIGHT  → flip (-1) to face right
//   Odd rows  (pos 11-20, 31-40...) path goes LEFT  → no flip (1), keep default left
function getAvatarDirection(pos, moveDir = 1) {
    if (pos < 1 || pos > 100) return 1;
    // Fix 1: Guest player arah benar
    // Fix 2: Saat naik tangga dari genap ke ganjil tidak terbalik
    const rowFromBottom = Math.floor((pos - 1) / 10);
    return rowFromBottom % 2 === 0 ? 1 : -1;
}

function addPiece(pos, pClass, emoji) {
    const cell = document.getElementById(`cell-${pos}`);
    if (!cell) return;
    
    // COLLISION LOGIC: Check for existing pieces in this cell
    const existingPieces = cell.querySelectorAll('.player-piece');
    const hasCollision = existingPieces.length > 0;

    const piece = document.createElement('div');
    piece.className = `player-piece ${pClass}`;

    // Apply offset if collision using CSS classes (preserves center transform)
    if (hasCollision) {
        existingPieces[0].classList.remove('collision-left', 'collision-right');
        existingPieces[0].classList.add('collision-left');
        piece.classList.add('collision-right');
    }

    // High-end Pedestal/Base
    const pedestal = document.createElement('div');
    pedestal.className = 'piece-base';
    piece.appendChild(pedestal);

    // Character Container (Isolate from floating badges)
    const charSpan = document.createElement('span');
    charSpan.className = 'emoji-char';
    charSpan.style.display = 'inline-block';
    charSpan.style.transition = 'none';
    charSpan.style.webkitTransform = 'none';
    charSpan.style.mozTransform = 'none';
    charSpan.style.msTransform = 'none';
    
    const _avatarDir = getAvatarDirection(pos);
    
    // PAKAI CARA PALING KUAT
    charSpan.setAttribute('style', `
        display: inline-block;
        transition: none;
        transform: scaleX(${_avatarDir}) !important;
        -webkit-transform: scaleX(${_avatarDir}) !important;
        -moz-transform: scaleX(${_avatarDir}) !important;
    `);
    
    charSpan.textContent = emoji;
    piece.appendChild(charSpan);

    // PERSISTENT TRAP VISUALS
    const player = (pClass === 'player1') ? gameState.player1 : gameState.player2;
    if (player.stuck_spider) piece.classList.add('spider-trapped');
    if (player.scorpion_penalty > 0) piece.classList.add('scorpion-poisoned');

    // FLOATING ACTIVE STATUS
    if (player.auto_dice_active && player.items.auto_dice > 0) {
        const autoBadge = document.createElement('div');
        autoBadge.className = 'active-item-float auto-status';
        autoBadge.innerHTML = `🎲✨<span>${player.items.auto_dice}</span>`;
        piece.appendChild(autoBadge);
        piece.classList.add('piece-glow-active');
    }
    if (player.double_dice_active) {
        const doubleIcon = document.createElement('div');
        doubleIcon.className = 'active-item-float double-status';
        doubleIcon.textContent = '🚀';
        piece.appendChild(doubleIcon);
        piece.classList.add('piece-glow-active');
    }
    if (player.snake_gift_active && player.shield_charges > 0) {
        const shieldBadge = document.createElement('div');
        shieldBadge.className = 'active-item-float shield-status';
        shieldBadge.innerHTML = `🛡️<span>${player.shield_charges === 2 ? '100%' : '50%'}</span>`;
        piece.appendChild(shieldBadge);
        piece.classList.add('piece-glow-active');
    }

    // Centering Logic
    const isOverlapping = gameState.player1.position === gameState.player2.position;
    if (isOverlapping) {
        piece.style.transform = `translate(-50%, -50%) translateX(${pClass === 'player1' ? -7 : 7}px)`;
    } else {
        piece.style.transform = 'translate(-50%, -50%)';
    }
    
    // Pastikan avatar selalu di atas semua elemen lain
    piece.style.zIndex = '50';
    piece.style.overflow = 'visible';
    
    // Tambahkan clip margin agar tidak terpotong tepi cell
    piece.style.margin = '-10px';
    piece.style.padding = '10px';

    cell.appendChild(piece);
}

// --- GAME LOGIC ---
function startGame() {
    console.log("🎮 startGame() - Force-triggering background music...");
    // Ensure bot mode state is clean when called directly
    if (gameMode !== 'bot') { gameMode = 'bot'; }
    isHost = true;
    myPlayerNumber = 1;
    // Force music start on actual game start
    if (audioElements.bgMusic) {
        audioElements.bgMusic.loop = true;
        audioElements.bgMusic.volume = 0.2;
        audioElements.bgMusic.play().then(() => {
            console.log("✅ Background music start confirmed at startGame()");
        }).catch(e => {
            console.error("❌ Background music still blocked at startGame():", e);
        });
    }

    const name = document.getElementById('playerName').value.trim() || 'Player 1';
    gameState.player1.name = name;
    localStorage.setItem('ut_chan_player_name', name);

    // Sync Names to Header
    updateHeaderUI();

    // Get selected difficulty
    const difficultyRadio = document.querySelector('input[name="difficulty"]:checked');
    gameState.difficulty = difficultyRadio ? difficultyRadio.value : 'easy';

    // Clear UI and update Header
    updateHeaderUI();

    // Always start clean: hide settings btn and close modal
    const osbBtn = document.getElementById('openSettingsBtn');
    if (osbBtn) osbBtn.style.setProperty('display', 'none', 'important');
    const custModal = document.getElementById('customizerModal');
    if (custModal) custModal.style.display = 'none';

    if (gameState.difficulty === 'custom') {
        console.log("🛠️ Starting Custom Mode...");
        document.getElementById('lobby-card').style.display = 'none';
        
        // Show Settings button ONLY in Custom mode
        if (osbBtn) osbBtn.style.setProperty('display', 'flex', 'important');
        
        // Open customizer modal for setup
        if (custModal) custModal.style.display = 'flex';

        // Initialize an empty board first
        gameState.snakes = {};
        gameState.ladders = {};
        gameState.traps = {};
        gameState.gifts = {};
        renderBoard();
        updateCustomCounts();
        renderMiniEmojiGrid();

        // Final transition to game area but with controls visible
        document.getElementById('game-area').style.display = 'flex';
        document.getElementById('rollBtn').disabled = false;
        updateAnimationState(false); // Trigger turn notification!
        return;
    }

    // Hide Settings button for non-custom modes (Easy / Challenge)
    const osbHide = document.getElementById('openSettingsBtn');
    if (osbHide) osbHide.style.setProperty('display', 'none', 'important');

    document.getElementById('lobby-card').style.display = 'none';
    const transitionLoader = document.getElementById('game-transition-loader');
    const transitionCanvas = document.getElementById('transition-particles');
    
    transitionLoader.style.opacity = '1';
    transitionLoader.style.display = 'flex';
    transitionLoader.classList.remove('fade-out'); // Reset just in case

    // --- Particle Animation for Transition Loader ---
    let animFrame = null;
    if (transitionCanvas) {
        const ctx = transitionCanvas.getContext('2d');
        const resize = () => { transitionCanvas.width = window.innerWidth; transitionCanvas.height = window.innerHeight; };
        resize();
        
        const PARTICLE_COUNT = 20;
        const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
            x: Math.random() * transitionCanvas.width,
            y: Math.random() * transitionCanvas.height,
            r: Math.random() * 2 + 1,
            vx: (Math.random() - 0.5) * 0.4,
            vy: (Math.random() - 0.5) * 0.4,
            alpha: Math.random() * 0.7 + 0.3,
            hue: Math.random() > 0.5 ? 45 : 30 // Golden to Orange hues
        }));

        const drawParticles = () => {
            ctx.clearRect(0, 0, transitionCanvas.width, transitionCanvas.height);
            particles.forEach(p => {
                p.x += p.vx; p.y += p.vy;
                if (p.x < 0) p.x = transitionCanvas.width;
                if (p.x > transitionCanvas.width) p.x = 0;
                if (p.y < 0) p.y = transitionCanvas.height;
                if (p.y > transitionCanvas.height) p.y = 0;
                
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = `hsla(${p.hue}, 100%, 60%, ${p.alpha})`;
                ctx.fill();
                
                const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
                g.addColorStop(0, `hsla(${p.hue}, 100%, 60%, ${p.alpha * 0.3})`);
                g.addColorStop(1, 'transparent');
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
                ctx.fillStyle = g;
                ctx.fill();
            });
            animFrame = requestAnimationFrame(drawParticles);
        };
        drawParticles();
    }

    setTimeout(() => {
        generateBoard(gameState.difficulty); // Pass difficulty to board generation
        renderBoard();
        
        // Smooth cinematic fade-out
        transitionLoader.style.transition = 'opacity 0.8s ease';
        transitionLoader.style.opacity = '0';
        
        setTimeout(() => {
            if (animFrame) {
                cancelAnimationFrame(animFrame);
                animFrame = null;
            }
            transitionCanvas.remove();
            transitionLoader.style.display = 'none';
            document.getElementById('game-area').style.display = 'flex';
            const rb = document.getElementById('rollBtn');
            if (rb) rb.disabled = false;
            showToast(`Selamat datang, ${name}!`, 'success');
            updateAnimationState(false); // Trigger turn notification!
            
            // Stop background polling when game starts
            stopBackgroundPolling();
        }, 800);
        
    }, 1800);
}

async function rollDice(forcedValue = null) {
    if (isAnimating || gameState.gameOver) return;
    // Bot mode: only player 1 rolls manually
    if (gameMode === 'bot' && gameState.currentTurn !== 1 && forcedValue === null) return;
    
    // Multiplayer Check
    if (gameMode !== 'bot' && gameState.currentTurn !== myPlayerNumber && forcedValue === null) {
        showToast('Bukan giliranmu! ⏳', 'warning');
        return;
    }

    const rb = document.getElementById('rollBtn');
    if (rb) rb.disabled = true;

    // Determine value: 1. Forced (Golden Dice), 2. Random
    const diceValue = forcedValue !== null ? forcedValue : (Math.floor(Math.random() * 6) + 1);

    if (gameMode !== 'bot') {
        // Broadcast roll to opponent
        _sendMultiplayerMsg({ type: 'DICE_ROLL', playerNum: myPlayerNumber, value: diceValue });
        if (!isHost) {
            // Guest: animate dice locally then wait for GAME_STATE from host
            const dice3d = document.getElementById('dice-3d');
            if (dice3d) dice3d.style.animation = 'diceSpin 0.5s linear infinite';
            playSound('diceRoll');
            setTimeout(() => {
                if (dice3d) dice3d.style.animation = 'none';
                setDiceFace(diceValue);
                showToast(`Kamu melempar ${diceValue}! ⏳`);
            }, 700);
            return;
        }
    }

    await processMove(gameState.currentTurn, diceValue);
}

async function processMove(playerNum, diceValue) {
    updateAnimationState(true);

    // Safety Watchdog: Force unlock after 25s if stuck (Increased for dramatic chains)
    const watchdog = safeTimeout(() => {
        if (animRefCount > 0) {
            console.warn("⚠️ Watchdog: Movement taking extremely long, clearing ref count...");
            animRefCount = 0;
            updateAnimationState(false);
        }
    }, 25000);

    try {
        // STOP TRAP SOUNDS FROM PREVIOUS TURN
        stopSound('spider');
        stopSound('scorpion');
        const playerKey = `player${playerNum}`;
        const player = gameState[playerKey];

        // Dice Animation
        const dice3d = document.getElementById('dice-3d');
        dice3d.style.animation = 'diceSpin 0.5s linear infinite';
        playSound('diceRoll');

        await new Promise(r => setTimeout(r, 700)); // Wait for spin + 200ms stabilization
        dice3d.style.animation = 'none';
        setDiceFace(diceValue);
        await new Promise(r => setTimeout(r, 300)); // Brief pause on the face

        let moveValue = diceValue;
        let originalDice = diceValue;
        let message = `${player.name} melempar ${diceValue}!`;

        // Items
        if (player.double_dice_active) {
            moveValue *= 2;
            player.double_dice_active = false;
            // Consume the item when actually used
            if (player.items.double_dice > 0) {
                player.items.double_dice--;
            }
            message = `🚀 DOUBLE! ${message}`;
        }

        // Traps
        if (player.scorpion_penalty > 0) {
            moveValue = Math.max(1, moveValue - player.scorpion_penalty);
            message += ` [KALAJENGKING -${player.scorpion_penalty}]`;
            player.scorpion_penalty = 0;
        }
        if (player.stuck_spider) {
            if (originalDice === 6) {
                player.stuck_spider = false;
                message += " [BEBAS LABA-LABA! 💨]";
            } else {
                moveValue = 0;
                message = `${player.name} kena Jaring! 🕸️ Harus nilai 6 agar bebas.`;
                showToast("Harus lempar 6 untuk bebas! 🕸️", 'warning');
                playSound('spider'); // Recurring sound while stuck
                const pElem = document.querySelector(`.player-piece.player${playerNum}`);
                if (pElem) {
                    pElem.classList.add('spider-trapped');
                    setTimeout(() => pElem.classList.remove('spider-trapped'), 1500);
                }
            }
        }

        showToast(message);

        const fromPos = player.position;
        let targetPos = fromPos + moveValue;
        if (targetPos > 100) targetPos = 100 - (targetPos - 100);

        // --- STEP BY STEP JUMPING (SMOOTH RESTORED) ---
        if (moveValue !== 0) {
            let currentStep = fromPos;
            const direction = targetPos > fromPos ? 1 : -1;

            while (currentStep !== targetPos) {
                if (!isAnimating) return; // KILL SWITCH for reset
                currentStep += direction;
                player.position = currentStep;
                
                // Unique hover effect when stepping on cell
                const currentCell = document.getElementById(`cell-${currentStep}`);
                if (currentCell) {
                    currentCell.style.transition = 'all 0.2s ease';
                    currentCell.style.transform = 'scale(1.08)';
                    currentCell.style.boxShadow = '0 8px 25px rgba(0,0,0,0.2)';
                    setTimeout(() => {
                        currentCell.style.transform = '';
                        currentCell.style.boxShadow = '';
                    }, 200);
                }
                
                updatePieces();

                const pElem = document.querySelector(`.player-piece.player${playerNum}`);
                    const _stepDir = getAvatarDirection(currentStep, direction);
                    if (pElem) {
                        const _charEl = pElem.querySelector('.emoji-char');
                        if (_charEl) {
                            _charEl.setAttribute('style', `
                                display: inline-block;
                                transition: none;
                                transform: scaleX(${_stepDir}) !important;
                                -webkit-transform: scaleX(${_stepDir}) !important;
                            `);
                        }
                        
                        // Soft smooth hop animation
                        pElem.style.transition = 'transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1)';
                        pElem.style.transform = `translate(-50%, -60%) scaleX(${_stepDir})`;
                        setTimeout(() => {
                            pElem.style.transform = `translate(-50%, -45%) scaleX(${_stepDir})`;
                        }, 150);
                    }

                // SYNC BROADCAST: For live movement feel
                if (isHost && (gameMode === 'online' || gameMode === 'local')) {
                    _sendMultiplayerMsg({
                        type: 'MOVE_STEP',
                        playerNum,
                        position: currentStep,
                        direction: _stepDir
                    });
                }

                playSound('move');
                await new Promise(r => setTimeout(r, 300));
            }
        }

        if (!isAnimating) return; // KILL SWITCH for reset

        // Chain Resolution
        const { finalPos, chain } = resolveInteractions(playerKey, targetPos);

        // Process Chain (Snakes/Ladders/Traps)
        for (const item of chain) {
            if (!isAnimating) return; // KILL SWITCH for reset

            const pElem = document.querySelector(`.player-piece.player${playerNum}`);
            const emoji = playerNum === 1 ? (gameState.player1.emoji || '🦊') : (gameState.player2.emoji || '🤖');

            if (!pElem) return; // Null Guard

            // Reset piece for animation (remove CSS transitions temporarily)
            pElem.style.transition = 'none';
            document.getElementById('board').appendChild(pElem);
            const startCenter = getCellCenter(item.from || item.pos, playerNum);
            if (startCenter) {
                pElem.style.left = startCenter.x + 'px';
                pElem.style.top = startCenter.y + 'px';
            }
            pElem.style.zIndex = '2000';

            // SYNC BROADCAST: Trigger special animation on guest
            if (isHost && (gameMode === 'online' || gameMode === 'local')) {
                _sendMultiplayerMsg({
                    type: 'TRIGGER_ANIM',
                    playerNum,
                    item: item
                });
            }

            if (item.type === 'snake') {
                showToast("Kena ular! 🐍", 'error');
                const board = document.getElementById('board');
                board.classList.add('shake-effect'); // Localized shake
                setTimeout(() => board && board.classList.remove('shake-effect'), 500);

                await new Promise(r => animateSnakeChain(item.from, item.to, pElem, playerNum, emoji, r));
                if (!isAnimating) return;
                player.position = item.to;
                updatePieces();
            } else if (item.type === 'ladder') {
                showToast("Naik tangga! 🪜", 'success');
                await new Promise(r => animateLadderChain(item.from, item.to, pElem, playerNum, emoji, r));
                if (!isAnimating) return;
                player.position = item.to;
                updatePieces();
            } else if (item.type === 'rescue') {
                showToast("DIAMANKAN TALI! 🧪🚁", 'success');
                await new Promise(r => animateRescueRope(item.from, item.to, item.originalTarget, pElem, playerNum, emoji, r));
                if (!isAnimating) return;
                player.position = item.to;
                updatePieces();
            } else if (item.type === 'trap') {
                if (item.trapType === 'spider') {
                    showToast("LABA-LABA! 🕸️", 'error');
                    pElem.classList.add('spider-trapped');
                    playSound('spider');
                    await new Promise(r => setTimeout(r, 2000));
                    if (isAnimating && pElem) pElem.classList.remove('spider-trapped');
                } else if (item.trapType === 'scorpion') {
                    showToast(`KALAJENGKING! 🦂 -${item.penalty} di dadu!`, 'error');
                    pElem.classList.add('scorpion-poisoned');
                    playSound('scorpion');
                    await new Promise(r => setTimeout(r, 2000));
                    if (isAnimating && pElem) pElem.classList.remove('scorpion-poisoned');
                } else {
                    const board = document.getElementById('board');
                    board.classList.add('shake-effect');
                    setTimeout(() => board && board.classList.remove('shake-effect'), 500);
                    playSound('trap');
                    await new Promise(r => setTimeout(r, 600));
                }
            } else if (item.type === 'cliff') {
                showToast("TEBING! 🏔️ Mundur!", 'error');
                pElem.style.transition = 'all 0.5s ease-in';
                await new Promise(r => animateSnakeChain(item.from, item.to, pElem, playerNum, emoji, r));
                if (!isAnimating) return;
                player.position = item.to;
                updatePieces();
            } else if (item.type === 'gift') {
                createGiftBurst(item.pos);
                const cell = document.getElementById(`cell-${item.pos}`);
                const gift = cell ? cell.querySelector('.gift-emoji') : null;
                if (gift) gift.remove();
                await new Promise(r => setTimeout(r, 600));
                if (!isAnimating) return;
                updatePieces(); // Instantly update the bag UI before showing popup
                showDiscovery(item.itemType, item.amt, item.pos);
                await new Promise(r => setTimeout(r, 1000));
            }
            if (!isAnimating) return;
            await new Promise(r => setTimeout(r, 100));
        }

        player.position = finalPos;
        updatePieces();

        if (finalPos === 100) {
            gameState.gameOver = true;
            showGameOver(playerNum);
            return;
        }

        // Next Turn
        if (originalDice !== 6) {
            gameState.currentTurn = playerNum === 1 ? 2 : 1;
            // Only consume Auto Dice if it wasn't a bonus turn
            if (player.auto_dice_active && player.items.auto_dice > 0) {
                player.items.auto_dice--;
                if (player.items.auto_dice === 0) {
                    player.auto_dice_active = false;
                    const diceWrapper = document.querySelector('.dice-wrapper');
                    diceWrapper.classList.remove('golden-dice-active');
                    if (playerNum === myPlayerNumber) {
                        showToast("Dadu Emas habis! ⏹️", "warning");
                    }
                }
            }
        } else {
            showToast("BONUS LEMPARAN! 🎲 Dadu Emas tidak terpakai");
            // Keep auto_dice_active true, DO NOT decrement items.auto_dice
        }

    } finally {
        clearTimeout(watchdog);
        updateAnimationState(false);
        updatePieces();
        // Multiplayer: host syncs state to guest after every move
        if ((gameMode === 'local' || gameMode === 'online') && isHost) {
            setTimeout(() => _syncStateToGuest(), 150);
        }
    }

    if (!gameState.gameOver) {
        if (gameState.currentTurn === 2 && gameMode === 'bot') {
            safeTimeout(executeBotMove, 1500);
        } else if (gameState.currentTurn === myPlayerNumber) {
            // It's my turn — check auto dice
            const _myP = gameState['player' + myPlayerNumber];
            if (_myP.auto_dice_active && _myP.items.auto_dice > 0) {
                showToast('DADU EMAS AI AKTIF... 🎲✨');
                safeTimeout(() => {
                    const best = calculateBestGoldenMove(myPlayerNumber);
                    showToast(`AI Memilih Angka: ${best} ✨`);
                    rollDice(best);
                }, 1500);
            } else {
                const rb = document.getElementById('rollBtn');
                if (rb) {
                    rb.disabled = false;
                    rb.style.opacity = '1';
                    rb.style.cursor = 'pointer';
                }
            }
        }
        // Multiplayer: if it's opponent's turn, roll button stays disabled
    }
}

function resolveInteractions(playerKey, pos) {
    let curr = pos;
    let chain = [];
    let player = gameState[playerKey];
    let iterations = 0;
    let fallOrigin = null; // Mark start of a consecutive fall

    while (iterations < 10) {
        if (gameState.gifts[curr]) {
            const type = getWeightedRandomItem();
            const amt = type === 'auto_dice' ? 5 : 1;
            player.items[type] += amt;

            // Push gift to chain for sequential visual trigger
            chain.push({ type: 'gift', pos: curr, itemType: type, amt: amt });

            delete gameState.gifts[curr];

            // Update Customizer UI counts if active
            updateCustomCounts();
        }

        if (gameState.snakes[curr]) {
            const to = gameState.snakes[curr];
            if (fallOrigin === null) fallOrigin = curr;

            // 1. Check for Shield (durability system)
            if (player.snake_gift_active && player.shield_charges > 0) {
                player.shield_charges--;
                if (player.shield_charges <= 0) player.snake_gift_active = false;
                showToast(`PERISAI MENAHAN ULAR! 🛡️ (${player.shield_charges === 0 ? 'Habis' : 'Sisa 50%'})`, 'success');
                updatePieces();
                fallOrigin = null; // Shield breaks fall chain
                break; // Stay at the head
            }

            // 2. SOS Accumulation Logic
            if (player.items.antidote > 0) {
                // If there's another snake immediately at the tail, and no ladder in between
                if (gameState.snakes[to]) {
                    chain.push({ type: 'snake', from: curr, to: to });
                    curr = to;
                    continue; // Keep falling! Batched.
                } else {
                    // FINAL BOTTOM REACHED
                    const ladderAtTail = gameState.ladders[to];
                    const totalFallDist = fallOrigin - to;
                    const recoveryViaLadder = ladderAtTail ? (ladderAtTail - to) : 0;

                    // Aturan Aktivasi SOS:
                    // 1. SOS hanya bekerja jika total jarak jatuh minimal 10 kotak
                    // 2. SOS tidak berlaku jika ada tangga yang memulihkan > 50% jarak jatuh
                    const skipSOS = (totalFallDist < 10) || (ladderAtTail && (recoveryViaLadder > (totalFallDist * 0.5)));

                    if (skipSOS) {
                        if (totalFallDist >= 10) {
                            showToast("TANGGA CUKUP MEMBANTU, SOS DISIMPAN! 🎒🪜", 'info');
                        }
                        // Just fall normally, then ladder will trigger in next loop
                    } else {
                        player.items.antidote--;

                        // Push the final segment of the fall
                        chain.push({ type: 'snake', from: curr, to: to });

                        // RESCUE FROM THE BOTTOM using ACCUMULATED distance
                        const crashSite = to;
                        let safePos = findSafePosition(fallOrigin, crashSite);

                        showToast("🆘 SOS! DITARIK HELIKOPTER! 🚁✨", 'info');
                        chain.push({ type: 'rescue', from: crashSite, to: safePos, originalTarget: to });

                        curr = safePos;
                        fallOrigin = null; // Reset
                        continue;
                    }
                }
            }

            // Standard fall if no SOS
            chain.push({ type: 'snake', from: curr, to: to });
            curr = to;
            fallOrigin = null; // Normal fall breaks chain
        } else if (gameState.ladders[curr]) {
            const to = gameState.ladders[curr];
            chain.push({ type: 'ladder', from: curr, to: to });
            curr = to;
            fallOrigin = null; // Ladder breaks fall chain
        } else if (gameState.traps[curr]) {
            const trap = gameState.traps[curr];
            fallOrigin = null; // Traps break fall chain
            // Check for Shield (Omni-Protection)
            if (player.snake_gift_active && player.shield_charges > 0) {
                player.shield_charges--;
                if (player.shield_charges <= 0) player.snake_gift_active = false;
                showToast(`PERISAI MENAHAN ${trap.type.toUpperCase()}! 🛡️ (${player.shield_charges === 0 ? 'Habis' : 'Sisa 50%'})`, 'success');
                updatePieces();
                break; // Nullify trap
            }

            if (trap.type === 'spider') {
                player.stuck_spider = true;
                chain.push({ type: 'trap', trapType: 'spider', pos: curr }); break;
            } else if (trap.type === 'scorpion') {
                const penalty = Math.floor(Math.random() * 2) + 1;
                player.scorpion_penalty = penalty;
                chain.push({ type: 'trap', trapType: 'scorpion', pos: curr, penalty: penalty }); break;
            } else if (trap.type === 'cliff') {
                const slip = Math.floor(Math.random() * 4) + 3;
                const to = Math.max(1, curr - slip);
                chain.push({ type: 'trap', trapType: 'cliff', from: curr, to: to });
                curr = to; continue;
            } else break;
        } else {
            break;
        }
        iterations++;
    }
    return { finalPos: curr, chain };
}

async function executeBotMove() {
    if (isAnimating || gameState.gameOver || gameState.currentTurn !== 2) return;

    const bot = gameState.player2;
    const p1 = gameState.player1;
    const isHard = gameState.difficulty === 'hard';
    const aiChance = isHard ? 1.0 : 0.35;

    // 1. AUTO DICE (Always ON if available)
    if (bot.items.auto_dice > 0 && !bot.auto_dice_active) {
        bot.auto_dice_active = true;
    }

    // 2. TELEPORT IQ: Use if P1 is > 15 steps ahead
    if (bot.items.teleport > 0 && (p1.position - bot.position) > 15) {
        if (Math.random() < aiChance) {
            useTeleport(2);
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    // 3. MAGNET IQ: Use if at least 2 gifts are within 15 steps
    const nearbyGifts = Object.keys(gameState.gifts).filter(pos => Math.abs(Number(pos) - bot.position) <= 15);
    if (bot.items.magnet > 0 && nearbyGifts.length >= 2) {
        if (Math.random() < aiChance) {
            await useMagnet(2);
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    // 4. SHIELD IQ: Refresh if charges 0
    if (bot.items.snake_gift > 0 && !bot.snake_gift_active && bot.shield_charges === 0) {
        if (Math.random() < aiChance) {
            bot.items.snake_gift--;
            bot.shield_charges = 2;
            bot.snake_gift_active = true;
            triggerItemEffect(bot.position, 'item');
            showToast("Bot mengaktifkan PERISAI! 🛡️✨", 'warning');
            updatePieces();
        }
    }

    // 5. DOUBLE DICE IQ: Use for sprint or catchup
    const nearFinish = bot.position > 80;
    const farBehind = (p1.position - bot.position) > 20;
    if (bot.items.double_dice > 0 && !bot.double_dice_active && (nearFinish || farBehind)) {
        if (Math.random() < aiChance) {
            bot.items.double_dice--;
            bot.double_dice_active = true;
            triggerItemEffect(bot.position, 'item');
            showToast("Bot pakai DOUBLE DICE! 🚀", 'warning');
            updatePieces();
        }
    }

    const diceValue = Math.floor(Math.random() * 6) + 1;
    await processMove(2, diceValue);
}

// --- HELPERS ---
function setDiceFace(val) {
    const dice = document.getElementById('dice-3d');
    const rotations = {
        1: 'rotateX(0deg) rotateY(0deg)',
        2: 'rotateX(0deg) rotateY(90deg)',
        3: 'rotateX(-90deg) rotateY(0deg)',
        4: 'rotateX(90deg) rotateY(0deg)',
        5: 'rotateX(0deg) rotateY(-90deg)',
        6: 'rotateX(180deg) rotateY(0deg)'
    };
    dice.style.transform = rotations[val];
}

function showToast(msg, type = 'info') {
    const tracker = document.getElementById('progress-message');
    if (!tracker) return;

    // Remove animation class if present
    tracker.classList.remove('new-message');

    // Update message
    tracker.textContent = msg;

    // Add animation class
    setTimeout(() => tracker.classList.add('new-message'), 10);
}

function showDiscovery(type, amt, cellNum) {
    const existing = document.querySelector('.discovery-tooltip');
    if (existing) existing.remove();

    const cell = document.getElementById(`cell-${cellNum}`);
    if (!cell) return;

    const iconMap = { antidote: '🆘', auto_dice: '🎲✨', snake_gift: '🛡️', double_dice: '🎲🎲', teleport: '🌌', magnet: '🧲' };
    const nameMap = { antidote: 'SOS', auto_dice: 'Dadu Emas', snake_gift: 'Perisai', double_dice: 'Double Dice', teleport: 'Teleport', magnet: 'Magnet Kado' }; // Clean names

    const box = document.createElement('div');
    // Reuse balloon styles but add specific class for maybe different styling if needed
    box.className = 'nature-info-box balloon-tooltip discovery-tooltip';

    box.innerHTML = `
        <div class="tooltip-content">
            <h3>${iconMap[type] || '🎁'} ITEM DITEMUKAN!</h3>
            <p>Kamu dapat ${amt} ${nameMap[type] || type}!</p>
        </div>
        <div class="tooltip-arrow"></div>
    `;

    // Append to BOARD for correct positioning
    const board = document.getElementById('board');
    board.appendChild(box);

    // Simplified Positioning relative to board (Same as Nature Info)
    const cellWidth = cell.offsetWidth;
    const cellHeight = cell.offsetHeight;
    const boxRectWidth = 250; // Approximated or let it render first. Better to use fixed width style or measure.
    // For smoothness, we'll assume similar width or let css handle it.
    // Let's render it first visually then calculate? Node is appended.

    // We can just use the same logic as showNatureInfo roughly
    // Or reuse showNatureInfo logic? No, this is distinct.

    // Position Calculation
    let top = cell.offsetTop - box.offsetHeight - 15; // Initial guess
    // We need to wait for render to get height?
    // Actually box.offsetHeight works if appended.

    // Force a calc after append
    const height = box.offsetHeight || 100;
    const width = box.offsetWidth || 250;

    top = cell.offsetTop - height - 12;
    let left = cell.offsetLeft + (cellWidth / 2) - (width / 2);

    // Edges
    if (top < 0) {
        top = cell.offsetTop + cellHeight + 12;
        box.classList.add('position-bottom');
    }
    const boardWidth = board.offsetWidth;
    if (left < 5) left = 5;
    if (left + width > boardWidth - 5) {
        left = boardWidth - width - 5;
    }

    // Arrow
    const arrow = box.querySelector('.tooltip-arrow');
    let arrowLeft = (cell.offsetLeft + cellWidth / 2) - left;
    arrowLeft = Math.max(15, Math.min(arrowLeft, width - 15));
    if (arrow) {
        arrow.style.left = `${arrowLeft}px`;
        arrow.style.transform = 'translateX(-50%)';
    }

    box.style.top = `${top}px`;
    box.style.left = `${left}px`;

    // Auto remove
    safeTimeout(() => {
        if (box.parentElement) {
            box.style.opacity = '0';
            box.style.transform = 'translateY(-10px)';
            safeTimeout(() => { if (box.parentElement) box.remove(); }, 300);
        }
    }, 2500); // Shorter duration for items
}

function showGameOver(winnerNum) {
    const modal = document.getElementById('gameOverModal');
    const msg = document.getElementById('gameOverMsg');
    const title = document.getElementById('gameOverTitle');
    const icon = document.getElementById('gameOverIcon');

    gameState.gameOver = true;

    // Notify opponent about game over (host broadcasts)
    if ((gameMode === 'local' || gameMode === 'online') && isHost) {
        _syncStateToGuest();
        _sendMultiplayerMsg({ type: 'GAME_OVER', winnerNum: winnerNum });
    }

    const iWon = (winnerNum === myPlayerNumber) || (gameMode === 'bot' && winnerNum === 1);
    const winnerName = winnerNum === 1 ? (gameState.player1.name || 'Player 1') :
        (gameMode === 'bot' ? 'Komputer 🤖' : (gameState.player2.name || 'Player 2'));

    if (iWon) {
        gameState.wins++;
        title.textContent = 'KAMU MENANG!';
        msg.textContent = `${winnerName} adalah juaranya! 🎉`;
        icon.textContent = '🏆';
        playSound('win');
        createConfetti();
        syncWinToBackend(true); // Persist win to leaderboard
    } else {
        gameState.losses++;
        title.textContent = `${winnerName.toUpperCase()} MENANG!`;
        msg.textContent = gameMode === 'bot' ? 'Komputer terlalu tangguh... 😭' : `${winnerName} adalah juaranya! 😭`;
        icon.textContent = gameMode === 'bot' ? '🤖' : '💀';
        playSound('lose');
        document.body.style.filter = 'grayscale(100%)';
        syncWinToBackend(false); // Persist loss to leaderboard
    }
    updateScoreUI();
    modal.style.display = 'flex';

    // Hide Customizer and Edit Button on game over
    const ic = document.getElementById('integrated-customizer');
    if (ic) ic.style.display = 'none';
    const eb = document.getElementById('editArenaBtn');
    if (eb) eb.style.display = 'none';

    // STRICT DISABLE ROLL BUTTON
    const rollBtn = document.getElementById('rollBtn');
    if (rollBtn) {
        rollBtn.disabled = true;
        rollBtn.style.opacity = '0.5';
        rollBtn.style.cursor = 'not-allowed';
        rollBtn.style.pointerEvents = 'none'; // Hard block
    }

    // STRICT DISABLE ALL ITEM BUTTONS
    document.querySelectorAll('.slot-use-btn').forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.pointerEvents = 'none';
    });
}

function createGiftBurst(cellNum) {
    const cell = document.getElementById(`cell-${cellNum}`);
    if (!cell) return;

    playSound('gift');
    const burst = document.createElement('div');
    burst.className = 'gift-burst';
    for (let i = 0; i < 12; i++) {
        const particle = document.createElement('div');
        particle.className = 'burst-particle';
        const angle = (i / 12) * Math.PI * 2;
        const dist = 60;
        particle.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
        particle.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
        burst.appendChild(particle);
    }
    cell.appendChild(burst);
    setTimeout(() => burst.remove(), 800);
}

function createConfetti() {
    const container = document.getElementById('gameOverConfetti');
    if (!container) return;
    container.innerHTML = '';
    const colors = ['#6c5ce7', '#00b894', '#ffeaa7', '#ff7675', '#00cec9'];
    for (let i = 0; i < 50; i++) {
        const c = document.createElement('div');
        c.style.cssText = `
            position: absolute;
            width: 10px; height: 10px;
            background: ${colors[Math.floor(Math.random() * colors.length)]};
            left: ${Math.random() * 100}%;
            top: -20px;
            border-radius: 20%;
            animation: fall ${2 + Math.random() * 3}s linear infinite;
            transform: rotate(${Math.random() * 360}deg);
        `;
        container.appendChild(c);
    }
}



function leaveGame() {
    document.getElementById('confirmation-modal').style.display = 'flex';
}

function confirmExit() {
    clearAllTimers();
    _cleanupRTC();
    gameMode = 'bot';
    myPlayerNumber = 1;
    isHost = false;
    document.getElementById('confirmation-modal').style.display = 'none';
    document.getElementById('game-area').style.display = 'none';

    // Restore lobby styling properly
    const lobby = document.getElementById('lobby-card');
    lobby.style.display = 'flex';
    lobby.style.flexDirection = 'column'; // Ensure column direction for correct layout

    const ic = document.getElementById('integrated-customizer');
    if (ic) ic.style.display = 'none';
    const eb = document.getElementById('editArenaBtn');
    if (eb) eb.style.display = 'none';

    // Reset session score when returning to lobby
    gameState.wins = 0;
    gameState.losses = 0;
    updateScoreUI();

    restartGame(); // Reset state
}

// --- ITEM GUIDANCE SYSTEM ---
function showItemHelp(itemType) {
    const itemData = {
        'antidote': {
            title: 'S.O.S 🆘',
            desc: 'Panggilan darurat! Otomatis aktif saat terkena ular. Helikopter akan menolongmu!'
        },
        'auto_dice': {
            title: 'Auto Dice 🤖',
            desc: 'Giliran berjalan otomatis. Klik aktifkan di atas kado untuk menyalakan/mematikan.'
        },
        'snake_gift': {
            title: 'Perisai 🛡️',
            desc: 'Melindungi sepenuhnya dari 1 ular. Klik aktifkan sebelum melempar dadu.'
        },
        'double_dice': {
            title: 'Double Dice 🎲🎲',
            desc: 'Hasil dadu dikali 2. Klik aktifkan untuk langkah raksasa!'
        },
        'teleport': {
            title: 'Teleport 🌌',
            desc: 'Klik aktifkan untuk tukar posisi Anda dengan Bot secara instan!'
        },
        'magnet': {
            title: 'Magnet kado 🧲',
            desc: 'Menyedot 3-5 kado terdekat ke arahmu secara instan!'
        }
    };

    const data = itemData[itemType];
    if (!data) return;

    // Show in Board Info (Progress Tracker)
    const msgEl = document.getElementById('progress-message');
    if (msgEl) {
        msgEl.innerHTML = `<span style="color:var(--accent); font-weight:800;">${data.title}</span>: ${data.desc}`;
        // Brief highlight effect
        msgEl.style.transform = 'scale(1.05)';
        setTimeout(() => msgEl.style.transform = 'scale(1)', 200);
    }
}

// Teleport core logic
function useTeleport(playerNum = 1) {
    const playerKey = playerNum === 1 ? 'player1' : 'player2';
    const opponentKey = playerNum === 1 ? 'player2' : 'player1';
    const player = gameState[playerKey];

    if (player.items.teleport > 0) {
        player.items.teleport--;

        const p1Pos = gameState.player1.position;
        const p2Pos = gameState.player2.position;

        // Specialized Teleport Effects
        createLightningEffect(p1Pos, p2Pos);
        triggerItemEffect(p1Pos, 'teleport');
        triggerItemEffect(p2Pos, 'teleport');

        gameState.player1.position = p2Pos;
        gameState.player2.position = p1Pos;

        playSound('teleport'); // Specialized teleport sound
        showToast(playerNum === 1 ? "⚡ TERKILAT! Posisi ditukar!" : "⚡ Bot menelan teleport! Posisi ditukar!", 'success');

        // Shake board for effect
        const board = document.getElementById('board');
        board.classList.add('shake-effect');
        setTimeout(() => board.classList.remove('shake-effect'), 500);

        updatePieces();
    }
}

// Magnet core logic
async function useMagnet(playerNum = 1) {
    // CRITICAL: Guard against incorrect activation
    if (isAnimating) return;
    if (playerNum === 1 && gameState.currentTurn !== 1) return; // Player can only use on their turn
    if (gameState.gameOver) return;

    const playerKey = playerNum === 1 ? 'player1' : 'player2';
    const player = gameState[playerKey];
    if (player.items.magnet <= 0) return;

    player.items.magnet--;
    if (playerNum === 1) updateMagnetUI();
    showToast(playerNum === 1 ? "🧲 MAGNET DIAKTIFKAN! Menarik hadiah..." : "🧲 Bot menggunakan MAGNET!");
    playSound('gift');

    const currPos = player.position;
    const gifts = Object.keys(gameState.gifts).map(Number);
    gifts.sort((a, b) => Math.abs(a - currPos) - Math.abs(b - currPos));

    const count = Math.min(gifts.length, Math.floor(Math.random() * 3) + 3);
    const targets = gifts.slice(0, count);

    if (targets.length === 0) {
        if (playerNum === 1) showToast("Tidak ada kado di sekitar... 💨", 'warning');
        return;
    }

    updateAnimationState(true);

    // Safety Watchdog
    const magnetWatchdog = safeTimeout(() => {
        if (animRefCount > 0) {
            console.warn("⚠️ Magnet Watchdog: Sequence taking too long, force unlocking...");
            animRefCount = 0;
            updateAnimationState(false);
        }
    }, 10000);

    try {
        for (const pos of targets) {
            createMagnetVortex(pos, currPos);
            await new Promise(r => safeTimeout(r, 400));

            const type = getWeightedRandomItem();
            const amt = type === 'auto_dice' ? 3 : 1;
            player.items[type] += amt;

            delete gameState.gifts[pos];
            const cell = document.getElementById(`cell-${pos}`);
            if (cell) {
                const ge = cell.querySelector('.gift-emoji');
                if (ge) ge.remove();
            }

            if (playerNum === 1) {
                playSound('gift'); // Cheerful gift claim sound
                showDiscovery(type, amt, pos);
            }
            addRandomGiftCustom();
        }
        renderBoard();
        if (playerNum === 1) showToast(`🧲 Berhasil menarik ${targets.length} Hadiah!`, 'success');
    } catch (err) {
        console.error("❌ Magnet Error:", err);
    } finally {
        clearTimeout(magnetWatchdog); // CRITICAL: Stop watchdog if successful
        updateAnimationState(false);
        updatePieces();
    }
}

function createMagnetVortex(fromPos, toPos) {
    const fromCenter = getCellCenter(fromPos);
    const toCenter = getCellCenter(toPos);
    if (!fromCenter || !toCenter) return;

    const vortex = document.createElement('div');
    vortex.className = 'magnet-vortex-effect';
    vortex.style.left = fromCenter.x + 'px';
    vortex.style.top = fromCenter.y + 'px';
    document.getElementById('board').appendChild(vortex);

    // Animate to player
    setTimeout(() => {
        vortex.style.transition = 'all 0.6s cubic-bezier(0.6, -0.28, 0.735, 0.045)';
        vortex.style.left = toCenter.x + 'px';
        vortex.style.top = toCenter.y + 'px';
        vortex.style.transform = 'translate(-50%, -50%) scale(0.1)';
        vortex.style.opacity = '0';
    }, 10);

    setTimeout(() => vortex.remove(), 700);
}

function cancelExit() {
    document.getElementById('confirmation-modal').style.display = 'none';
}

// Item functions
/**
 * AI Logic for Golden Dice "Auto Best" move.
 * Simulates outcomes for rolls 1-6 and picks the most advantageous.
 */
function calculateBestGoldenMove(playerNum) {
    const player = gameState[`player${playerNum}`];
    const fromPos = player.position;
    let bestRoll = 1;
    let highestScore = -999;

    // Safety zone detector: positions with no snakes/traps within next 6
    function isSafe(pos) {
        for (let i = 1; i <= 6; i++) {
            const check = pos + i;
            if (check > 100) continue;
            if (gameState.snakes[check] || (gameState.traps[check] && gameState.traps[check].type !== 'none')) {
                return false;
            }
        }
        return true;
    }

    for (let roll = 1; roll <= 6; roll++) {
        let score = 0;
        let target = fromPos + roll;
        // Bounce back logic
        if (target > 100) target = 100 - (target - 100);

        // Simulator Interaction Resolver (Dry Run)
        let simPos = target;
        let iter = 0;
        let hasDanger = false;
        let hasBenefit = false;
        
        while (iter < 5) {
            iter++;
            if (gameState.ladders[simPos]) {
                const boost = gameState.ladders[simPos] - simPos;
                score += boost * 3; // Very high priority for ladders
                hasBenefit = true;
                simPos = gameState.ladders[simPos];
            } else if (gameState.snakes[simPos]) {
                const penalty = simPos - gameState.snakes[simPos];
                score -= penalty * 4; // Extreme penalty for snakes
                hasDanger = true;
                simPos = gameState.snakes[simPos];
            } else if (gameState.gifts[simPos]) {
                score += 25; // High value for gifts
                hasBenefit = true;
                break; 
            } else if (gameState.traps[simPos]) {
                const trap = gameState.traps[simPos];
                if (trap.type === 'spider' || trap.type === 'scorpion' || trap.type === 'cliff') {
                    score -= 30; // High penalty for actual traps
                    hasDanger = true;
                }
                break;
            } else {
                break;
            }
        }

        // Base position value
        score += simPos * 0.8;
        
        // Winning is absolute top priority
        if (simPos === 100) {
            score += 1000;
        }
        
        // Safe position bonus (no snakes/traps ahead)
        if (isSafe(simPos) && !hasDanger) {
            score += 40;
        }
        
        // Bonus for positions that let you reach finish in 1-2 rolls
        if (simPos >= 88) score += 20;
        if (simPos >= 94) score += 35;
        
        // Small penalty for bouncing back over finish
        if (fromPos + roll > 100) {
            score -= 15;
        }

        // Update best roll
        if (score > highestScore) {
            highestScore = score;
            bestRoll = roll;
        }
    }
    return bestRoll;
}

// Golden Dice UI Functions
function toggleAutoDice(event) {
    event.preventDefault();
    
    const diceWrapper = document.querySelector('.dice-wrapper');
    const player = gameState.isHost ? gameState.player1 : gameState.player2;
    
    // Klik kanan: buka modal manual
    if (event.button === 2 || event.ctrlKey) {
        if (player.items.auto_dice > 0) {
            document.getElementById('golden-dice-modal').style.display = 'flex';
        } else {
            showToast("Kamu tidak punya Dadu Emas! 🎲✨", "error");
        }
        return;
    }
    
    // Klik kiri normal: mode otomatis AI
    if (player.auto_dice_active) {
        // Nonaktifkan mode otomatis
        player.auto_dice_active = false;
        diceWrapper.classList.remove('golden-dice-active');
        showToast("Dadu Emas dinonaktifkan ⏹️", "info");
        updatePieces();
    } else if (player.items.auto_dice > 0) {
        // Aktifkan mode otomatis AI
        player.auto_dice_active = true;
        diceWrapper.classList.add('golden-dice-active');
        showToast("Dadu Emas AI AKTIF! ✨ Akan pilih angka paling aman & menguntungkan setiap giliran", "success");
        triggerItemEffect(player.position, 'item');
        updatePieces();
        
        // Jika sudah giliranmu sekarang, langsung roll dengan AI
        if (gameState.currentTurn === myPlayerNumber && !isAnimating && !gameState.gameOver) {
            safeTimeout(() => {
                const best = calculateBestGoldenMove(myPlayerNumber);
                showToast(`AI Memilih Angka: ${best} ✨`);
                rollDice(best);
            }, 1000);
        }
    } else {
        showToast("Kamu tidak punya Dadu Emas! 🎲✨", "error");
    }
}

function closeGoldenDiceModal() {
    document.getElementById('golden-dice-modal').style.display = 'none';
}

async function selectGoldenDice(val) {
    closeGoldenDiceModal();
    if (isAnimating) return;

    let finalVal = val;
    if (val === 'auto') {
        showToast("Menganalisis langkah terbaik... 🧠");
        finalVal = calculateBestGoldenMove(myPlayerNumber);
        await new Promise(r => setTimeout(r, 600));
        showToast(`AI Memilih Nilai: ${finalVal} ✨`);
    }

    // Spend item
    gameState.player1.items.auto_dice--;
    updatePieces();
    
    // Execute roll
    rollDice(finalVal);
}
function useDoubleDice() {
    const myP = getMyPlayer();
    if (myP.items.double_dice > 0 && !myP.double_dice_active) {
        myP.items.double_dice--;
        myP.double_dice_active = true;
        showToast("Double Dice Aktif! 🚀");
        triggerItemEffect(myP.position, 'item');
        updatePieces();
        updatePlayerBag();
        syncItemsOnUse();
    }
}
function useAntidoteManual() {
    showToast("Penawar otomatis digunakan saat terkena ular! 🧪");
}
function useSnakeGift() {
    const myP = getMyPlayer();
    if (myP.items.snake_gift > 0 && myP.shield_charges === 0) {
        myP.items.snake_gift--;
        myP.shield_charges = 2; // Full uses
        myP.snake_gift_active = true;
        showToast("Perisai Aktif! 🛡️ (2x Lindungi)");
        triggerItemEffect(myP.position, 'item');
        updatePieces();
        updatePlayerBag();
        syncItemsOnUse();
    }
}

function triggerItemEffect(pos, type) {
    const center = getCellCenter(pos);
    if (!center) return;

    const effect = document.createElement('div');
    effect.className = (type === 'teleport') ? 'item-activation-effect teleport-vortex' : 'item-activation-effect';
    effect.style.left = center.x + 'px';
    effect.style.top = center.y + 'px';
    document.getElementById('board').appendChild(effect);
    setTimeout(() => effect.remove(), 1000);
}

function createLightningEffect(fromPos, toPos) {
    const fromCenter = getCellCenter(fromPos);
    const toCenter = getCellCenter(toPos);
    if (!fromCenter || !toCenter) return;

    const board = document.getElementById('board');
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.style.cssText = `position:absolute; left:0; top:0; width:100%; height:100%; z-index:2500; pointer-events:none;`;

    // Generate complex jagged lightning path
    let d = `M ${fromCenter.x} ${fromCenter.y}`;
    const segments = 12;
    const dx = (toCenter.x - fromCenter.x) / segments;
    const dy = (toCenter.y - fromCenter.y) / segments;

    for (let i = 1; i < segments; i++) {
        const jitter = 35;
        const x = fromCenter.x + dx * i + (Math.random() - 0.5) * jitter;
        const y = fromCenter.y + dy * i + (Math.random() - 0.5) * jitter;
        d += ` L ${x} ${y}`;
    }
    d += ` L ${toCenter.x} ${toCenter.y}`;

    svg.innerHTML = `
        <filter id="lightningGlow">
            <feGaussianBlur stdDeviation="4" result="blur"/>
            <feComposite in="SourceGraphic" in2="blur" operator="over"/>
        </filter>
        <path d="${d}" stroke="#fff" stroke-width="5" fill="none" opacity="0.9" filter="url(#lightningGlow)"/>
        <path d="${d}" stroke="#00f2ff" stroke-width="2" fill="none" opacity="1"/>
    `;

    board.appendChild(svg);

    // Blitz Flash Effect
    const flash = document.createElement('div');
    flash.style.cssText = `position:fixed; left:0; top:0; width:100vw; height:100vh; background:white; opacity:0; z-index:9999; pointer-events:none;`;
    document.body.appendChild(flash);

    // Animation Sequence
    setTimeout(() => { flash.style.opacity = '0.4'; }, 10);
    setTimeout(() => { flash.style.opacity = '0'; }, 150);

    // Flicker effect
    setTimeout(() => { svg.style.opacity = '0.3'; }, 100);
    setTimeout(() => { svg.style.opacity = '1'; }, 150);
    setTimeout(() => { svg.style.opacity = '0'; }, 300);

    setTimeout(() => {
        svg.remove();
        flash.remove();
    }, 400);
}

// Load Init
window.onload = () => {
    // 3. Emoji Selection Logic (Global Delegation)
    document.addEventListener('click', (e) => {
        const option = e.target.closest('.emoji-option');
        if (option) {
            const emoji = option.dataset.emoji;
            gameState.selectedEmoji = emoji;
            // Update UI highlight in both locations (Lobby Row & Popup Vault)
            document.querySelectorAll('.emoji-option').forEach(el => {
                el.classList.toggle('selected', el.dataset.emoji === emoji);
            });
            localStorage.setItem('selectedEmoji', emoji);
            // Instant feedback
            gameState.player1.emoji = emoji;
            
            // Update all avatar icons
            const avatarBtn = document.querySelector('.utility-btn[title="Karakter"]');
            if (avatarBtn) {
                avatarBtn.textContent = emoji;
            }
            
            // Update lobby username left icon
            const lobbyUserIcon = document.querySelector('.lobby-name-row > span:first-child');
            if (lobbyUserIcon) {
                lobbyUserIcon.textContent = emoji;
            }
        }
    });

    // Load saved emoji
    // Load saved emoji - FIXED auto select
    const savedEmoji = localStorage.getItem('selectedEmoji');
    if (savedEmoji) {
        gameState.selectedEmoji = savedEmoji;
        gameState.player1.emoji = savedEmoji;
    } else {
        // Auto-select first available emoji if none saved
        const firstEmoji = document.querySelector('.emoji-option');
        if (firstEmoji) {
            gameState.selectedEmoji = firstEmoji.dataset.emoji;
            gameState.player1.emoji = firstEmoji.dataset.emoji;
            localStorage.setItem('selectedEmoji', firstEmoji.dataset.emoji);
        }
    }
    
    // Update UI highlight after DOM ready
    setTimeout(() => {
        document.querySelectorAll('.emoji-option').forEach(el => {
            el.classList.toggle('selected', el.dataset.emoji === gameState.selectedEmoji);
        });
        
        // Update all avatar icons
        const avatarBtn = document.querySelector('.utility-btn[title="Karakter"]');
        if (avatarBtn) {
            avatarBtn.textContent = gameState.selectedEmoji;
        }
        
        // Update lobby username left icon
        const lobbyUserIcon = document.querySelector('.lobby-name-row > span:first-child');
        if (lobbyUserIcon) {
            lobbyUserIcon.textContent = gameState.selectedEmoji;
        }
    }, 100);

    // Auto load saved username
    const savedName = localStorage.getItem('ut_chan_player_name');
    if (savedName) {
        document.getElementById('playerName').value = savedName;
        gameState.player1.name = savedName;
        setTimeout(() => checkAccountStatus(), 500);
    }
    
    // Tampilkan tombol PIN auth
    const authBtn = document.getElementById('authAccountBtn');
    if (authBtn) authBtn.style.display = 'inline-block';

    // ═══════════════════════════════════════════
    //  ELITE LOADER SYSTEM
    // ═══════════════════════════════════════════
    (function initEliteLoader() {
        const loader   = document.getElementById('initial-loader');
        const bar      = document.getElementById('loaderBar');
        const pct      = document.getElementById('loaderPct');
        const tipEl    = document.getElementById('loaderTip');
        const canvas   = document.getElementById('loader-particles');
        if (!loader) return;

        // ── Tips carousel ──
        const TIPS = [
            'Menyiapkan arena pertempuran...',
            'Memasang ular-ular berbahaya...',
            'Membangun tangga kemenangan...',
            'Menyembunyikan hadiah seru...',
            'Menghubungkan ke server...',
            'Hampir siap bertempur!',
        ];
        let tipIdx = 0;
        const rotateTip = () => {
            if (!tipEl) return;
            tipEl.style.opacity = '0';
            setTimeout(() => {
                tipIdx = (tipIdx + 1) % TIPS.length;
                tipEl.textContent = TIPS[tipIdx];
                tipEl.style.opacity = '1';
                tipEl.style.transition = 'opacity 0.5s ease';
            }, 300);
        };
        const tipTimer = setInterval(rotateTip, 1400);

        // ── Particle canvas ──
        let animFrame;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
            resize();
            window.addEventListener('resize', resize);

            const PARTICLE_COUNT = 60;
            const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                r: Math.random() * 2.5 + 0.5,
                vx: (Math.random() - 0.5) * 0.4,
                vy: (Math.random() - 0.5) * 0.4,
                alpha: Math.random() * 0.6 + 0.2,
                hue: Math.floor(Math.random() * 60) + 240,
            }));

            const drawParticles = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                particles.forEach(p => {
                    p.x += p.vx; p.y += p.vy;
                    if (p.x < 0) p.x = canvas.width;
                    if (p.x > canvas.width) p.x = 0;
                    if (p.y < 0) p.y = canvas.height;
                    if (p.y > canvas.height) p.y = 0;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    ctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.alpha})`;
                    ctx.fill();
                    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
                    g.addColorStop(0, `hsla(${p.hue}, 80%, 70%, ${p.alpha * 0.4})`);
                    g.addColorStop(1, 'transparent');
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
                    ctx.fillStyle = g;
                    ctx.fill();
                });
                animFrame = requestAnimationFrame(drawParticles);
            };
            drawParticles();
        }

        // ── Progress simulation ──
        const STAGES = [
            { target: 15, delay: 100 },
            { target: 35, delay: 300 },
            { target: 60, delay: 600 },
            { target: 80, delay: 900 },
            { target: 95, delay: 1400 },
            { target: 100, delay: 1900 },
        ];

        const setProgress = (val) => {
            if (bar) bar.style.width = val + '%';
            if (pct) pct.textContent = Math.round(val) + '%';
        };

        STAGES.forEach(({ target, delay }) => {
            setTimeout(() => setProgress(target), delay);
        });

        // ── Dismiss on completion ──
        setTimeout(() => {
            clearInterval(tipTimer);
            if (animFrame) cancelAnimationFrame(animFrame);
            loader.classList.add('fade-out');
            setTimeout(() => { loader.style.display = 'none'; }, 900);
        }, 2200);
    })();
}; // end window.onload

// --- DRAMATIC ANIMATIONS ---
function getCellCenter(cellNumber, playerNum = null) {
    const cell = document.getElementById(`cell-${cellNumber}`);
    const board = document.getElementById('board');
    if (!cell || !board) return null;

    // Always use offsetLeft/offsetTop - most reliable for both browser and WebView
    const centerX = cell.offsetLeft + cell.offsetWidth / 2;
    const centerY = cell.offsetTop + cell.offsetHeight / 2;

    if (playerNum === null) return { x: centerX, y: centerY };

    const isOverlapping = gameState.player1.position === gameState.player2.position;
    if (!isOverlapping) return { x: centerX, y: centerY };

    const offset = (playerNum === 1) ? -(cell.offsetWidth * 0.15) : (cell.offsetWidth * 0.15);
    return { x: centerX + offset, y: centerY };
}

function generateLadderRungs(width, id) {
    const numRungs = Math.floor(width / 30);
    let rungs = '';
    for (let i = 1; i <= numRungs; i++) {
        const x = (width / (numRungs + 1)) * i;
        rungs += `<rect x="${x - 2}" y="10" width="4" height="20" fill="url(#woodGrad${id})" rx="2"/>`;
    }
    return rungs;
}

function animateLadderChain(fromPos, toPos, piece, playerNum, emoji, callback) {
    const fromCenter = getCellCenter(fromPos, playerNum);
    const toCenter = getCellCenter(toPos, playerNum);
    if (!fromCenter || !toCenter) { if (callback) callback(); return; }

    playSound('ladder');
    const dx = toCenter.x - fromCenter.x;
    const dy = toCenter.y - fromCenter.y;
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    const distance = Math.sqrt(dx * dx + dy * dy);

    // ✅ EXACT FORMULA PER INSTRUCTION:
    // Baris GANJIL: 1-10, 21-30, 41-50, 61-70, 81-90 (row index 0,2,4,6,8)
    // Baris GENAP: 11-20, 31-40, 51-60, 71-80, 91-100 (row index 1,3,5,7,9)
    let fromUnit = fromPos % 10;
    let toUnit = toPos % 10;
    if (fromUnit === 0) fromUnit = 10;
    if (toUnit === 0) toUnit = 10;
    
    const fromRowIdx = Math.floor((fromPos - 1) / 10);
    const toRowIdx = Math.floor((toPos - 1) / 10);
    const fromRowGanjil = fromRowIdx % 2 === 0;
    const toRowGanjil = toRowIdx % 2 === 0;
    
    let ladderDir = 1;
    const sum = fromUnit + toUnit;
    
    if (fromRowGanjil && !toRowGanjil) {
        // GANJIL → GENAP
        if (sum < 11) ladderDir = -1; // Miring kanan
        else if (sum > 11) ladderDir = 1; // Miring kiri
        else ladderDir = getAvatarDirection(fromPos); // Tegak
    } else if (!fromRowGanjil && toRowGanjil) {
        // GENAP → GANJIL (Kebalikan)
        if (sum < 11) ladderDir = 1; // Miring kiri
        else if (sum > 11) ladderDir = -1; // Miring kanan
        else ladderDir = getAvatarDirection(fromPos); // Tegak
    } else if (fromRowGanjil && toRowGanjil) {
        // GANJIL → GANJIL
        if (fromUnit < toUnit) ladderDir = -1; // Kanan
        else if (fromUnit > toUnit) ladderDir = 1; // Kiri
        else ladderDir = getAvatarDirection(fromPos); // Tegak
    } else {
        // GENAP → GENAP (Kebalikan)
        if (fromUnit < toUnit) ladderDir = 1; // Kiri
        else if (fromUnit > toUnit) ladderDir = -1; // Kanan
        else ladderDir = getAvatarDirection(fromPos); // Tegak
    }

    const ladder = document.createElement('div');
    ladder.style.cssText = `position:absolute; width:${distance}px; height:40px; left:${fromCenter.x}px; top:${fromCenter.y}px; transform:rotate(${angle}deg); transform-origin:0 50%; z-index:999; pointer-events:none;`;
    ladder.innerHTML = `<svg width="${distance}" height="40" style="overflow:visible;"><defs><linearGradient id="woodGrad${fromPos}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" style="stop-color:#8B4513;stop-opacity:1"/><stop offset="50%" style="stop-color:#A0522D;stop-opacity:1"/><stop offset="100%" style="stop-color:#654321;stop-opacity:1"/></linearGradient></defs><rect x="0" y="2" width="${distance}" height="8" fill="url(#woodGrad${fromPos})" rx="4"/><rect x="0" y="30" width="${distance}" height="8" fill="url(#woodGrad${fromPos})" rx="4"/>${generateLadderRungs(distance, fromPos)}</svg>`;
    document.getElementById('board').appendChild(ladder);

    const fromCell = document.getElementById(`cell-${fromPos}`);
    const staticIcon = fromCell ? fromCell.querySelector('.icon') : null;
    if (staticIcon) staticIcon.style.visibility = 'hidden';

    piece.style.transition = `all 2000ms ease-in-out`;
    piece.style.left = toCenter.x + 'px';
    piece.style.top = toCenter.y + 'px';
    piece.style.fontSize = '45px'; // Force visibility

    let climbs = 0;
    const interval = setInterval(() => {
        piece.style.transform = `translate(-50%,-40%) scaleX(${ladderDir}) rotate(${climbs % 2 === 0 ? 5 : -5}deg)`;
        climbs++;
    }, 200);

    setTimeout(() => {
        clearInterval(interval);
        if (staticIcon) staticIcon.style.visibility = 'visible';
        ladder.style.opacity = '0';
        ladder.style.transition = 'opacity 0.2s';
        setTimeout(() => ladder.remove(), 200);

        piece.textContent = '😍';
        playSound('hore');
        setTimeout(() => {
            piece.textContent = emoji;
            // After climb completed, set final direction based on target square
            const finalDir = getAvatarDirection(toPos);
            piece.style.transform = `translate(-50%,-40%) scaleX(${finalDir})`;
            if (callback) callback();
        }, 600); // Reduced from 1000ms
    }, 2200); // Reduced from 2300ms
}

function animateSnakeChain(fromPos, toPos, piece, playerNum, emoji, callback) {
    const fromCenter = getCellCenter(fromPos, playerNum);
    const toCenter = getCellCenter(toPos, playerNum);
    if (!fromCenter || !toCenter) { if (callback) callback(); return; }

    const fromCell = document.getElementById(`cell-${fromPos}`);
    const staticIcon = fromCell ? fromCell.querySelector('.icon') : null;
    if (staticIcon) staticIcon.style.visibility = 'hidden';

    playSound('snakeStrike');
    setTimeout(() => playSound('snake'), 300);
    const dx = toCenter.x - fromCenter.x;
    const dy = toCenter.y - fromCenter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    const snakeContainer = document.createElement('div');
    snakeContainer.style.cssText = `position:absolute; left:0; top:0; width:100%; height:100%; z-index:1500; pointer-events:none;`;

    const board = document.getElementById('board');
    const boardWidth = board.offsetWidth;
    const cellWidth = boardWidth / 10;

    // Adaptive wave for WebView
    let d = `M ${fromCenter.x} ${fromCenter.y}`;
    const steps = isWebView ? 20 : 30; // Even fewer for WebView
    const waveAmp = isWebView ? Math.min(cellWidth * 0.2, 10) : Math.min(cellWidth * 0.3, 15);
    const waveFreq = isWebView ? 1.5 : 2;

    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const dist = t * distance;
        const wave = Math.sin(t * Math.PI * 2 * waveFreq) * waveAmp * Math.sin(t * Math.PI);
        const px = fromCenter.x + (dist * Math.cos(angle)) + (wave * Math.cos(angle + Math.PI / 2));
        const py = fromCenter.y + (dist * Math.sin(angle)) + (wave * Math.sin(angle + Math.PI / 2));
        d += ` L ${px} ${py}`;
    }

    // Add final point to ensure we reach destination
    d += ` L ${toCenter.x} ${toCenter.y}`;

    // Simplified SVG for WebView
    const strokeWidth = Math.max(cellWidth * 0.3, 14); // Slightly thicker
    const headSize = isWebView ? (cellWidth * 0.9) : (cellWidth * 0.8);

    // Simplified SVG for reliability (removed gradient dependency)
    // Using already declared board/boardWidth from top of function
    const boardHeight = board.offsetHeight;

    snakeContainer.innerHTML = `
        <svg width="${boardWidth}" height="${boardHeight}" style="overflow:visible;">
            <!-- Shadow -->
            <path d="${d}" stroke="rgba(0,0,0,0.3)" stroke-width="${strokeWidth + 6}" fill="none" stroke-linecap="round" transform="translate(3,4)"/>
            <!-- Main Body -->
            <path d="${d}" stroke="#2ecc71" stroke-width="${strokeWidth}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            <!-- Highlight -->
            <path d="${d}" stroke="rgba(255,255,255,0.4)" stroke-width="${strokeWidth * 0.3}" fill="none" stroke-linecap="round" stroke-dasharray="0"/>
        </svg>
        <!-- Snake Head (at tail position) -->
        <div style="position: absolute; left: ${toCenter.x}px; top: ${toCenter.y}px; transform: translate(-50%, -50%); font-size: ${headSize}px; z-index: 10;">🐍</div>
    `;
    document.getElementById('board').appendChild(snakeContainer);

    piece.style.zIndex = '2000'; // Ensure piece is on top of the snake
    piece.style.transition = 'none';
    const fallDuration = 1200;
    const startTime = Date.now();

    const fall = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / fallDuration, 1);
        const t = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

        // Calculate position along the path
        const dist = t * distance;
        const currentWaveAmp = isWebView ? Math.min(cellWidth * 0.2, 10) : Math.min(cellWidth * 0.3, 15);
        const currentWaveFreq = isWebView ? 1.5 : 2;
        const wave = Math.sin(t * Math.PI * 2 * currentWaveFreq) * currentWaveAmp * Math.sin(t * Math.PI);
        const x = fromCenter.x + (dist * Math.cos(angle)) + (wave * Math.cos(angle + Math.PI / 2));
        const y = fromCenter.y + (dist * Math.sin(angle)) + (wave * Math.sin(angle + Math.PI / 2));
        piece.style.left = x + 'px';
        piece.style.top = y + 'px';
        // ✅ SNAKE FALL DIRECTION: SWAP HEAD AND TAIL, THEN USE EXACT SAME LADDER LOGIC!
        // Snake falls FROM HEAD (high) TO TAIL (low), so we treat tail as target
        const snakeFrom = toPos;
        const snakeTo = fromPos;
        
        let fromUnit = snakeFrom % 10;
        let toUnit = snakeTo % 10;
        if (fromUnit === 0) fromUnit = 10;
        if (toUnit === 0) toUnit = 10;
        
        const fromRowIdx = Math.floor((snakeFrom - 1) / 10);
        const toRowIdx = Math.floor((snakeTo - 1) / 10);
        const fromRowGanjil = fromRowIdx % 2 === 0;
        const toRowGanjil = toRowIdx % 2 === 0;
        
        let fallDir = 1;
        const sum = fromUnit + toUnit;
        
        if (fromRowGanjil && !toRowGanjil) {
            // GANJIL → GENAP
            if (sum < 11) fallDir = -1; // Miring kanan
            else if (sum > 11) fallDir = 1; // Miring kiri
            else fallDir = getAvatarDirection(Math.round(fromCenter.y / (document.getElementById('board').offsetWidth / 10) * 10 + 1)); // Tegak
        } else if (!fromRowGanjil && toRowGanjil) {
            // GENAP → GANJIL (Kebalikan)
            if (sum < 11) fallDir = 1; // Miring kiri
            else if (sum > 11) fallDir = -1; // Miring kanan
            else fallDir = getAvatarDirection(Math.round(fromCenter.y / (document.getElementById('board').offsetWidth / 10) * 10 + 1)); // Tegak
        } else if (fromRowGanjil && toRowGanjil) {
            // GANJIL → GANJIL
            if (fromUnit < toUnit) fallDir = -1; // Kanan
            else if (fromUnit > toUnit) fallDir = 1; // Kiri
            else fallDir = getAvatarDirection(Math.round(fromCenter.y / (document.getElementById('board').offsetWidth / 10) * 10 + 1)); // Tegak
        } else {
            // GENAP → GENAP (Kebalikan)
            if (fromUnit < toUnit) fallDir = 1; // Kiri
            else if (fromUnit > toUnit) fallDir = -1; // Kanan
            else fallDir = getAvatarDirection(Math.round(fromCenter.y / (document.getElementById('board').offsetWidth / 10) * 10 + 1)); // Tegak
        }
        piece.style.fontSize = '45px';
        piece.style.transform = `translate(-50%,-40%) scaleX(${fallDir}) rotate(${1080 * progress * progress}deg)`;
        if (progress < 1) requestAnimationFrame(fall);
        else {
            snakeContainer.style.opacity = '0';
            snakeContainer.style.transition = 'opacity 0.4s';
            if (staticIcon) staticIcon.style.visibility = 'visible';
            setTimeout(() => snakeContainer.remove(), 400);
            playSound('aduh');
            piece.textContent = '😭';
            setTimeout(() => { 
                piece.textContent = emoji; 
                const finalDir = getAvatarDirection(toPos);
                piece.style.transform = `translate(-50%,-40%) scaleX(${finalDir})`; 
                if (callback) callback(); 
            }, 1000);
        }
    };
    requestAnimationFrame(fall);
}

// --- CUSTOM MODE LOGIC - INTEGRATED MULTI-ROW ---
function updateCustomCounts() {
    const categories = ['snakes', 'ladders', 'traps', 'gifts'];
    categories.forEach(cat => {
        const input = document.getElementById(`custom-${cat}-input`);
        if (input) input.value = Object.keys(gameState[cat]).length;
    });
}

function handleDirectInputType(type, newVal) {
    const target = Math.min(40, Math.max(0, parseInt(newVal) || 0));
    const current = Object.keys(gameState[type]).length;

    const addedPositions = [];
    if (target > current) {
        for (let i = 0; i < (target - current); i++) {
            let pos = null;
            if (type === 'snakes') pos = addRandomSnakeCustom();
            else if (type === 'ladders') pos = addRandomLadderCustom();
            else if (type === 'traps') pos = addRandomTrapCustom();
            else if (type === 'gifts') pos = addRandomGiftCustom();
            if (pos) addedPositions.push(pos);
        }
    } else if (target < current) {
        const keys = Object.keys(gameState[type]);
        for (let i = 0; i < (current - target); i++) {
            const randomIdx = Math.floor(Math.random() * keys.length);
            const keyToRemove = keys.splice(randomIdx, 1)[0];
            delete gameState[type][keyToRemove];
        }
    }

    // Process loops first so counts/positions are final
    validateAndFixLoops();

    // Final UI Sync (EXACTLY ONCE)
    renderBoard();
    updateCustomCounts();

    // Trigger visual notification AFTER final render
    if (addedPositions.length > 0) {
        pingNewItems(addedPositions);
    }
}

function pingNewItems(positions, silent = false) {
    if (positions.length > 0 && !silent) {
        showToast(`${positions.length} Item Berhasil Ditambahkan! ✨`, 'success');
    }
    positions.forEach(pos => {
        const el = document.getElementById(`cell-${pos}`);
        if (el) {
            el.classList.add('new-item-ping');
            setTimeout(() => {
                const cell = document.getElementById(`cell-${pos}`);
                if (cell) cell.classList.remove('new-item-ping');
            }, 3500); // Slightly overlap 3s animation
        }
    });
}

function modifyCustomType(type, delta) {
    const input = document.getElementById(`custom-${type}-input`);
    if (!input) return;
    const nextVal = Math.max(0, (parseInt(input.value) || 0) + delta);
    handleDirectInputType(type, nextVal);
}

function addRandomSnakeCustom() {
    let attempts = 0;
    while (attempts < 100) {
        let head = Math.floor(Math.random() * 79) + 20;
        let tail = Math.floor(Math.random() * (head - 12)) + 2;
        // Check ALL possible blockers to ensure visual precision
        const isOccupied = gameState.snakes[head] || gameState.ladders[head] || gameState.traps[head] || gameState.gifts[head];
        if (!isOccupied) {
            gameState.snakes[head] = tail;
            return head;
        }
        attempts++;
    }
    return null;
}

function addRandomLadderCustom() {
    let attempts = 0;
    while (attempts < 100) {
        let start = Math.floor(Math.random() * 70) + 2;
        let end = Math.min(99, start + Math.floor(Math.random() * 30) + 10);
        // Check ALL possible blockers
        const isOccupied = gameState.snakes[start] || gameState.ladders[start] || gameState.traps[start] || gameState.gifts[start];
        if (!isOccupied) {
            gameState.ladders[start] = end;
            return start;
        }
        attempts++;
    }
    return null;
}

function addRandomTrapCustom() {
    let attempts = 0;
    while (attempts < 100) {
        let cell = Math.floor(Math.random() * 97) + 2;
        const isOccupied = gameState.snakes[cell] || gameState.ladders[cell] || gameState.traps[cell] || gameState.gifts[cell];
        if (!isOccupied) {
            const types = ['spider', 'scorpion', 'cliff'];
            const icons = { spider: '🕸️', scorpion: '🦂', cliff: '🏔️' };
            const t = types[Math.floor(Math.random() * 3)];
            gameState.traps[cell] = { type: t, icon: icons[t] };
            return cell;
        }
        attempts++;
    }
    return null;
}

function addRandomGiftCustom() {
    let attempts = 0;
    while (attempts < 100) {
        let cell = Math.floor(Math.random() * 97) + 2;
        const isOccupied = gameState.snakes[cell] || gameState.ladders[cell] || gameState.traps[cell] || gameState.gifts[cell];
        if (!isOccupied) {
            gameState.gifts[cell] = true;
            return cell;
        }
        attempts++;
    }
    return null;
}

function renderMiniEmojiGrid() {
    const grid = document.getElementById('miniEmojiGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const emojis = ['🦊', '🐱', '🐶', '🐼', '🦁', '🐯', '🐸', '🐵', '🤖', '👾', '👻', '🦖'];
    emojis.forEach(e => {
        const div = document.createElement('div');
        div.className = `mini-emoji-item ${gameState.selectedEmoji === e ? 'selected' : ''}`;
        div.textContent = e;
        div.onclick = () => {
            gameState.selectedEmoji = e;
            document.querySelectorAll('.mini-emoji-item').forEach(el => el.classList.remove('selected'));
            div.classList.add('selected');
            updatePieces();
        };
        grid.appendChild(div);
    });
}

function finalizeCustomMode() {
    // Legacy function, no longer strictly needed but keeping to avoid errors if triggered
    const ic = document.getElementById('integrated-customizer');
    if (ic) ic.style.display = 'block';
    showToast(`Arena kostum siap!`, 'success');
}

function openCustomizer() {
    // Always visible in Custom mode now, but this can ensure it's shown
    const ic = document.getElementById('integrated-customizer');
    if (ic) ic.style.display = 'block';
}
function showNatureInfo(cellNum, trapType) {
    const existing = document.querySelector('.nature-info-box');
    if (existing) existing.remove();

    const cell = document.getElementById(`cell-${cellNum}`);
    if (!cell) return;

    let title = "Info Area";
    let content = "";
    let icon = "";

    // 1. Check for Gifts FIRST
    if (gameState.gifts[cellNum]) {
        title = "Kotak Hadiah";
        content = "Sebuah kotak misterius! Isinya bisa berupa item langka atau kejutan lainnya. Ambil segera!";
        icon = "🎁";
    }
    // 2. Check for Traps/Nature
    else {
        // Determine specific nature type if 'none'
        if (trapType === 'none') {
            const trapIconDiv = cell.querySelector('.trap-icon');
            const natureIcon = trapIconDiv ? trapIconDiv.textContent : '';

            if (natureIcon === '🌳') {
                content = "Pohon Rindang. Tempat yang sejuk untuk berteduh, biasanya aman dari bahaya.";
                icon = "🌳";
            } else if (natureIcon === '🌿') {
                content = "Semak Belukar. Rumput tinggi yang menyembunyikan tanah, semoga tidak ada ular!";
                icon = "🌿";
            } else {
                // Determine by class if no icon
                if (cell.classList.contains('grass')) {
                    content = "Padang Rumput. Area hijau yang luas dan terbuka. Aman untuk melangkah.";
                    icon = "🌱";
                } else if (cell.classList.contains('dirt')) {
                    content = "Tanah Gersang. Jalur setapak yang kering dan berdebu.";
                    icon = "🍂";
                } else if (cell.classList.contains('sand')) {
                    content = "Pasir Halus. Hati-hati, langkahmu mungkin jadi lebih berat di sini.";
                    icon = "🏖️";
                } else {
                    return; // No info for generic path
                }
            }
        } else {
            // It IS a trap
            const natureContent = {
                'spider': 'Hati-hati! Di sini ada sarang laba-laba 🕸️ raksasa yang bisa menjebakmu!',
                'scorpion': 'Waspada! Kalajengking 🦂 bersembunyi di rumput ini, racunnya bisa memperlambatmu!',
                'cliff': 'Jurang terjal! 🏔️ Salah langkah bisa membuatmu terpeleset jatuh ke bawah!'
            };
            content = natureContent[trapType];
            title = "Bahaya!";
            icon = "⚠️";
        }
    }

    if (!content) return;

    const box = document.createElement('div');
    box.className = 'nature-info-box balloon-tooltip';
    box.innerHTML = `
        <div class="tooltip-content">
            <h3>${icon} ${title}</h3>
            <p>${content}</p>
        </div>
        <div class="tooltip-arrow"></div>
    `;

    // Append to BOARD instead of body for easier positioning
    const board = document.getElementById('board');
    board.appendChild(box);

    // Simplified Positioning relative to board
    const cellWidth = cell.offsetWidth;
    const cellHeight = cell.offsetHeight;

    // Measure box after append
    const boxRectWidth = box.offsetWidth;
    const boxRectHeight = box.offsetHeight;

    // Center above cell
    let top = cell.offsetTop - boxRectHeight - 12;
    let left = cell.offsetLeft + (cellWidth / 2) - (boxRectWidth / 2);

    // Vertical edge detection (relative to board top)
    if (top < 0) {
        top = cell.offsetTop + cellHeight + 12;
        box.classList.add('position-bottom');
    }

    // Horizontal clamping relative to board width
    const boardWidth = board.offsetWidth;
    if (left < 5) left = 5;
    if (left + boxRectWidth > boardWidth - 5) {
        left = boardWidth - boxRectWidth - 5;
    }

    // Adjust arrow logic
    const arrow = box.querySelector('.tooltip-arrow');
    // Calculate expected center of cell relative to tooltip left edge
    let arrowLeft = (cell.offsetLeft + cellWidth / 2) - left;
    // Clamp
    arrowLeft = Math.max(15, Math.min(arrowLeft, boxRectWidth - 15));

    if (arrow) arrow.style.left = `${arrowLeft}px`;
    if (arrow) arrow.style.transform = 'translateX(-50%)';

    box.style.top = `${top}px`;
    box.style.left = `${left}px`;

    // Auto remove
    setTimeout(() => {
        if (box.parentElement) {
            box.style.opacity = '0';
            box.style.transform = 'translateY(-10px)';
            setTimeout(() => box.remove(), 300);
        }
    }, 4000);

    // Close on click
    box.addEventListener('click', (e) => {
        e.stopPropagation();
        box.remove();
    });
}

function showPathPreview(from, to, type) {
    const fromCenter = getCellCenter(from);
    const toCenter = getCenterForPreview(to); // Always absolute center for indicator
    if (!fromCenter || !toCenter) return;

    const existing = document.querySelector('.path-preview-svg');
    if (existing) existing.remove();

    const board = document.getElementById('board');
    const boardWidth = board.offsetWidth;
    const cellWidth = boardWidth / 10;

    const dx = toCenter.x - fromCenter.x;
    const dy = toCenter.y - fromCenter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute('class', 'path-preview-svg');

    if (type === 'snake') {
        let d = `M ${fromCenter.x} ${fromCenter.y}`;
        const waveAmp = cellWidth * 0.4;
        for (let i = 1; i <= 20; i++) {
            const t = i / 20;
            const dist = t * distance;
            const wave = Math.sin(t * Math.PI * 2 * 2) * waveAmp * Math.sin(t * Math.PI);
            const px = fromCenter.x + (dist * Math.cos(angle)) + (wave * Math.cos(angle + Math.PI / 2));
            const py = fromCenter.y + (dist * Math.sin(angle)) + (wave * Math.sin(angle + Math.PI / 2));
            d += ` L ${px} ${py}`;
        }
        svg.innerHTML = `
            <path d="${d}" stroke="rgba(255,0,0,0.5)" stroke-width="8" fill="none" stroke-dasharray="10,10" stroke-linecap="round"/>
            <circle cx="${toCenter.x}" cy="${toCenter.y}" r="15" fill="rgba(255,0,0,0.3)" />
            <text x="${toCenter.x}" y="${toCenter.y + 5}" font-size="20" text-anchor="middle">📍</text>
        `;
    } else {
        svg.innerHTML = `
            <line x1="${fromCenter.x}" y1="${fromCenter.y}" x2="${toCenter.x}" y2="${toCenter.y}" stroke="rgba(0,255,0,0.5)" stroke-width="8" stroke-dasharray="10,10" />
            <circle cx="${toCenter.x}" cy="${toCenter.y}" r="15" fill="rgba(0,255,0,0.3)" />
            <text x="${toCenter.x}" y="${toCenter.y + 5}" font-size="20" text-anchor="middle">📍</text>
        `;
    }

    board.appendChild(svg);
    setTimeout(() => { if (svg.parentElement) svg.remove(); }, 3000);
}

function getCenterForPreview(cellNum) {
    const cell = document.getElementById(`cell-${cellNum}`);
    const board = document.getElementById('board');
    if (!cell || !board) return null;

    // Same as getCellCenter - always use offsetLeft/offsetTop
    return {
        x: cell.offsetLeft + cell.offsetWidth / 2,
        y: cell.offsetTop + cell.offsetHeight / 2
    };
}

// --- RESCUE LOGIC ---
// --- RESCUE LOGIC ---
function findSafePosition(startPos, crashPos) {
    // 1. Calculate Fall Length
    const fallLength = startPos - crashPos;

    // 2. Calculate Recovery Distance (70% of fall)
    const recovery = Math.floor(fallLength * 0.7);

    // 3. Determine Target Position (Crash + Recovery)
    // Clamped to not exceed startPos (can't go higher than where we fell from)
    let target = Math.min(startPos, crashPos + recovery);

    // 4. Iterate DOWN from target to find safe spot
    while (target > 1 && (gameState.snakes[target] || gameState.traps[target])) {
        target--;
        // Safety break if we go below crashPos (shouldn't happen often, but acts as fallback)
        if (target <= crashPos) {
            // Find ANY safe spot below crashPos if upper area is full of traps
            // This is a rare edge case defensive coding
        }
    }
    // Final clamp to ensure valid board position
    return Math.max(1, target);
}

async function animateHelicopterComplex(crashPos, safePos, originalTarget, piece, playerNum, emoji, callback) {
    const board = document.getElementById('board');

    // 1. DETERMINE FLIGHT PLAN
    const startBase = gameState.lastHelipad || 1;

    // Calculate nearest base to the DESTINATION (for parking)
    const bases = gameState.helipads || [1, 37, 51, 83, 99];
    const nextBase = bases.reduce((prev, curr) =>
        Math.abs(curr - safePos) < Math.abs(prev - safePos) ? curr : prev
    );
    gameState.lastHelipad = nextBase;

    const heliSound = audioElements['heli'];
    if (heliSound) {
        heliSound.loop = true;
        heliSound.volume = 0.1;
        heliSound.play().catch(() => { });
    }

    // 2. SPAWN HELICOPTER AT START BASE
    const startCoords = getCellCenter(startBase);
    const crashCoords = getCellCenter(crashPos);

    const heli = document.createElement('div');
    heli.className = 'rescue-helper-animated';
    heli.innerHTML = `<div class="rescue-medic-float">🚁</div>`; // Helicopter Icon
    heli.style.left = startCoords.x + 'px';
    heli.style.top = startCoords.y + 'px';
    heli.style.transition = 'all 0.5s linear'; // Base transition speed
    board.appendChild(heli);

    // Engine sound ramping
    rampVolume('heli', 1.0, 3000); // Loud approach

    // 2.5 TAKEOFF DELAY
    await new Promise(r => setTimeout(r, 800));

    // 3. SEQUENTIAL FLIGHT TO CRASH SITE
    const waypoints = [];
    const direction = crashPos > startBase ? 1 : -1;
    let currPath = startBase;

    while ((direction === 1 && currPath < crashPos) || (direction === -1 && currPath > crashPos)) {
        currPath += (direction * 5);
        if ((direction === 1 && currPath > crashPos) || (direction === -1 && currPath < crashPos)) {
            currPath = crashPos;
        }
        waypoints.push(currPath);
    }
    if (waypoints.length === 0 || waypoints[waypoints.length - 1] !== crashPos) waypoints.push(crashPos);

    for (const pt of waypoints) {
        const ptCoords = getCellCenter(pt);
        const dur = 300;
        heli.style.transition = `all ${dur}ms linear`;
        heli.style.left = ptCoords.x + 'px';
        heli.style.top = ptCoords.y + 'px';
        await new Promise(r => setTimeout(r, dur));
    }

    // Hover at crash site
    const finalCrashCoords = getCellCenter(crashPos);
    heli.style.left = finalCrashCoords.x + 'px';
    heli.style.top = (finalCrashCoords.y - 60) + 'px';
    await new Promise(r => setTimeout(r, 500));

    // 4. RESCUE OPERATION
    const bubble = document.createElement('div');
    bubble.className = 'rescue-bubble';
    bubble.textContent = "Team Rescue Tiba! 🚁";
    heli.appendChild(bubble);
    playSound('thankYou');

    // CRITICAL FIX: Re-query piece to ensure valid reference
    const activePiece = document.querySelector(`.player-piece.player${playerNum}`);
    if (!activePiece) {
        console.error("Rescue Error: Active piece not found!");
        heli.remove();
        if (heliSound) heliSound.pause();
        if (callback) callback();
        return;
    }

    // Drop rope/Lift logic visual
    activePiece.style.transition = 'all 1s ease-in-out';
    activePiece.style.left = finalCrashCoords.x + 'px';
    activePiece.style.top = (finalCrashCoords.y - 60) + 'px'; // Lifted up
    await new Promise(r => setTimeout(r, 1200));

    // 5. FLY TO SAFE ZONE
    const safeCoords = getCellCenter(safePos);
    const distToSafe = Math.abs(safePos - crashPos);
    const rescueDur = Math.max(1500, distToSafe * 40); // Slower when carrying

    bubble.textContent = "Pegangan! 🧱";

    await new Promise(r => {
        heli.style.transition = `all ${rescueDur}ms ease-in-out`;
        activePiece.style.transition = `all ${rescueDur}ms ease-in-out`;

        // Move both
        heli.style.left = safeCoords.x + 'px';
        heli.style.top = (safeCoords.y - 60) + 'px';
        activePiece.style.left = safeCoords.x + 'px';
        activePiece.style.top = (safeCoords.y - 60) + 'px';
        setTimeout(r, rescueDur);
    });

    // 6. DROP PLAYER
    activePiece.style.top = safeCoords.y + 'px'; // Lower down
    await new Promise(r => setTimeout(r, 800));
    bubble.textContent = "Sampai Jumpa! 👋";

    // 7. DEPART TO NEAREST BASE
    const baseCoords = getCellCenter(nextBase);
    const distHome = Math.abs(nextBase - safePos);
    const homeDur = Math.max(1000, distHome * 20); // Fast return

    // Fade out as it departs
    rampVolume('heli', 0.0, homeDur);

    await new Promise(r => {
        heli.style.transition = `all ${homeDur}ms ease-in`;
        heli.style.left = baseCoords.x + 'px';
        heli.style.top = baseCoords.y + 'px';
        setTimeout(r, homeDur + 100);
    });

    heli.remove();
    if (heliSound) {
        heliSound.pause();
        heliSound.currentTime = 0;
    }
    if (callback) callback();
}

// Compatibility layer
window.animateRescueRope = animateHelicopterComplex;

function shuffleBoard() {
    console.log("🔀 Shuffling Board Elements...");
    // 1. Count Existing
    const snakeCount = Object.keys(gameState.snakes).length;
    const ladderCount = Object.keys(gameState.ladders).length;
    const trapCount = Object.keys(gameState.traps).length;
    const giftCount = Object.keys(gameState.gifts).length;

    // 2. Clear Board
    gameState.snakes = {};
    gameState.ladders = {};
    gameState.traps = {};
    gameState.gifts = {};

    // 3. Re-Populate Randomly
    const addedPositions = [];
    for (let i = 0; i < snakeCount; i++) { const p = addRandomSnakeCustom(); if (p) addedPositions.push(p); }
    for (let i = 0; i < ladderCount; i++) { const p = addRandomLadderCustom(); if (p) addedPositions.push(p); }
    for (let i = 0; i < trapCount; i++) { const p = addRandomTrapCustom(); if (p) addedPositions.push(p); }
    for (let i = 0; i < giftCount; i++) { const p = addRandomGiftCustom(); if (p) addedPositions.push(p); }

    // 4. Validate loops BEFORE final UI sync
    validateAndFixLoops();

    // Final Sync
    renderBoard();
    updateCustomCounts();
    showToast("Papan Diacak! 🔀 Posisi Baru Siap!", 'success');
    playSound('diceRoll');

    // Trigger visual highlights (silent)
    if (addedPositions.length > 0) pingNewItems(addedPositions, true);
}

// --- SAFETY: LOOP PREVENTION SYSTEM ---
function validateAndFixLoops() {
    let loopsFound = 0;
    const maxPath = 20; // Max jumps to trace

    for (let start = 1; start <= 100; start++) {
        let curr = start;
        let visited = new Set();
        let path = [];
        let loopDetected = false;

        // Trace path
        for (let step = 0; step < maxPath; step++) {
            if (visited.has(curr)) {
                loopDetected = true;
                break;
            }
            visited.add(curr);
            path.push(curr);

            // Simulation logic matching resolveInteractions
            if (gameState.snakes[curr]) {
                curr = gameState.snakes[curr];
            } else if (gameState.ladders[curr]) {
                curr = gameState.ladders[curr];
            } else if (gameState.traps[curr] && gameState.traps[curr].type === 'cliff') {
                // Cliff logic is random, difficult to deterministic loop check, 
                // but we assume standard slide for safety check roughly 3-6 steps back?
                // Cliff usually doesn't create infinite hard loops like snake-ladder. 
                // We'll skip complex trap logic for basic loop detection to keep it fast.
                break;
            } else {
                break; // No forced move
            }
        }

        if (loopDetected) {
            console.warn(`🔄 LOOP DETECTED: Path ${path.join(' -> ')} -> ${curr}`);
            // Break the loop!
            // Strategy: Remove the element at the 'curr' position (the entry to the loop or the closing link)
            // Ideally remove the LAST jump element encountered before repeating.
            const culpritPos = path[path.length - 1]; // The node that jumps BACK to a visited node

            if (gameState.snakes[culpritPos]) {
                delete gameState.snakes[culpritPos];
                console.log(`🔧 FIXED: Removed Snake at ${culpritPos}`);
            } else if (gameState.ladders[culpritPos]) {
                delete gameState.ladders[culpritPos];
                console.log(`🔧 FIXED: Removed Ladder at ${culpritPos}`);
            }
            loopsFound++;
        }
    }

    // --- DETECT SPIDER ESCAPE LOOPS ---
    // Scenario: Spider at A. Escape requires 6. Landing at A+6 hits Snake -> Back to A.
    for (let pos = 1; pos <= 94; pos++) {
        if (gameState.traps[pos] && gameState.traps[pos].type === 'spider') {
            const escapeLand = pos + 6;
            // Check if landing spot has a snake
            if (gameState.snakes[escapeLand]) {
                const snakeTail = gameState.snakes[escapeLand];
                // Check if snake throws back to Spider or behind it (Loop risk)
                // Strict Loop: Tail == Pos.
                // Soft Loop: Tail < Pos + 3 (High risk of re-trapping)
                if (snakeTail <= pos + 2) {
                    console.warn(`🕷️ SPIDER LOOP DETECTED: Spider(${pos}) -> Roll 6 -> Snake(${escapeLand}) -> ${snakeTail}`);
                    delete gameState.snakes[escapeLand];
                    console.log(`🔧 FIXED: Removed Loop Snake at ${escapeLand}`);
                    loopsFound++;
                }
            }
        }
    }

    if (loopsFound > 0) {
        showToast(`Sistem Keamanan: ${loopsFound} jalur putaran diperbaiki! 🛡️`, 'warning');
        renderBoard(); // Re-render to show removals
        updateCustomCounts();
    }
}

// --- AVATAR CHANGER LOGIC ---
let tempSelectedEmoji = null;

function openAvatarChanger() {
    const modal = document.getElementById('avatarModal');
    const grid = document.getElementById('changeEmojiGrid');
    if (!modal || !grid) return;

    tempSelectedEmoji = gameState.selectedEmoji;
    grid.innerHTML = '';

    // Complete list of 24 icons
    const emojiList = [
        '🦊', '🐱', '🐶', '🐼', '🦁', '🐯', '🐸', '🐵',
        '🦖', '🦕', '🐉', '🦄', '🐨', '🐰', '🐧', '🐙',
        '🐬', '🐘', '🐮', '🐷', '🐹', '🐻', '🐔', '🐋'
    ];

    emojiList.forEach(emoji => {
        const div = document.createElement('div');
        div.className = `emoji-option ${emoji === tempSelectedEmoji ? 'selected' : ''}`;
        div.textContent = emoji;
        div.onclick = () => {
            tempSelectedEmoji = emoji;
            grid.querySelectorAll('.emoji-option').forEach(opt => opt.classList.remove('selected'));
            div.classList.add('selected');
        };
        grid.appendChild(div);
    });

    modal.style.display = 'flex';
}

function openCustomizer() {
    const cm = document.getElementById('customizerModal');
    if (cm) cm.style.display = 'flex';
}

function closeCustomizer() {
    const cm = document.getElementById('customizerModal');
    if (cm) cm.style.display = 'none';
}

function closeAvatarChanger() {
    const modal = document.getElementById('avatarModal');
    if (modal) modal.style.display = 'none';
}

function confirmAvatarChange() {
    if (tempSelectedEmoji) {
        gameState.selectedEmoji = tempSelectedEmoji;
        updatePieces(); // Refresh characters on board
        showToast("Karakter diganti! ✨", 'success');
    }
    closeAvatarChanger();
}

// ===================================================================
// MULTIPLAYER SYSTEM — BroadcastChannel (local) + WebRTC P2P (online)
// ===================================================================

/** Alias: keeps backward compatibility with HTML onclick */
function startBotGame() {
    gameMode = 'bot';
    isHost = true;
    myPlayerNumber = 1;
    gameState.player2.name = 'Computer 🤖';
    startGame();
}

// --- LOCAL MODE (BroadcastChannel, same browser / 2 tabs) ---

function showLocalModePanel() {
    document.getElementById('localModePanel').style.display = 'flex';
}
function hideLocalPanel() {
    document.getElementById('localModePanel').style.display = 'none';
}

function startLocalHostGame() {
    if (!window.BroadcastChannel) {
        _showAlertModal('Browser Lama', 'BroadcastChannel tidak tersedia. Gunakan Chrome/Edge terbaru.', '⚠️');
        return;
    }
    gameMode = 'local';
    isHost = true;
    gameState.isHost = true; // ✅ FIX: Update gameState juga
    myPlayerNumber = 1;
    broadcastCh = new BroadcastChannel('ut_adventure_room');
    broadcastCh.onmessage = (e) => handleMultiplayerMsg(e.data);
    _showWaitingOverlay('Buka tab baru lalu pilih\n"Gabung Lokal" 🔗', null);
}

function startLocalGuestGame() {
    if (!window.BroadcastChannel) {
        _showAlertModal('Browser Lama', 'BroadcastChannel tidak tersedia.', '⚠️');
        return;
    }
    gameMode = 'local';
    isHost = false;
    gameState.isHost = false; // ✅ FIX: Update gameState juga
    myPlayerNumber = 2;
    broadcastCh = new BroadcastChannel('ut_adventure_room');
    broadcastCh.onmessage = (e) => handleMultiplayerMsg(e.data);
    const guestName = document.getElementById('playerName')?.value.trim() || 'Player 2';
    gameState.player2.name = guestName;
    _hideWaitingOverlay();
    broadcastCh.postMessage({ type: 'GUEST_JOINED', name: guestName, emoji: gameState.selectedEmoji });
    showToast('Bergabung sebagai Player 2! ✅', 'success');
}

// --- ONLINE MODE (WebRTC P2P + Flask signaling) ---

function showOnlineModePanel() {
    showInviteCodePanel();
}

function showInviteCodePanel() {
    document.getElementById('inviteCodePanel').style.display = 'flex';
}

function hideInviteCodePanel() {
    document.getElementById('inviteCodePanel').style.display = 'none';
}
function hideOnlinePanel() {
    hideInviteCodePanel();
    document.getElementById('roomCodeDisplay').style.display = 'none';
    const inp = document.getElementById('joinCodeInput');
    if (inp) inp.value = '';
    _cleanupRTC();
}

async function createOnlineRoom(targetPid = null) {
    if (!window.RTCPeerConnection) {
        _showAlertModal('Browser Tidak Support', 'WebRTC tidak tersedia.', '😓'); return;
    }
    _cleanupRTC();
    gameMode = 'online'; isHost = true; gameState.isHost = true; myPlayerNumber = 1;
    const btn = document.getElementById('createRoomBtn');
    if (btn && !targetPid) { 
        btn.disabled = true; 
        btn.textContent = '⏳ Membuat...'; 
        btn.classList.add('btn-waiting');
    }

    rtcPeer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] });
    rtcDataCh = rtcPeer.createDataChannel('game', { ordered: true });
    rtcDataCh.onopen = () => {
        if (signalingPoller) { clearInterval(signalingPoller); signalingPoller = null; }
        const btn = document.getElementById('createRoomBtn');
        if (btn) btn.classList.remove('btn-waiting');

        showToast('Lawan terhubung! 🎉 Memulai game...', 'success');
        const myName = document.getElementById('playerName')?.value.trim() || 'Host';
        gameState.player1.name = myName;
        gameState.player1.emoji = gameState.selectedEmoji || '🦊';
        
        _sendRTC({ 
            type: 'GAME_INIT', 
            hostName: myName, 
            hostEmoji: gameState.player1.emoji, 
            difficulty: gameState.difficulty 
        });
        _hideWaitingOverlay(); hideInviteCodePanel();
        _startMultiplayerGame();
    };
    rtcDataCh.onmessage = (e) => handleMultiplayerMsg(JSON.parse(e.data));
    rtcPeer.oniceconnectionstatechange = () => {
        if (rtcPeer.iceConnectionState === 'failed') {
            showToast('Koneksi gagal ❌', 'error'); _cleanupRTC();
            if (btn) { 
                btn.disabled = false; 
                btn.textContent = '🏠 Buat Ruangan'; 
                btn.classList.remove('btn-waiting');
            }
        }
    };

    const offer = await rtcPeer.createOffer();
    await rtcPeer.setLocalDescription(offer);
    await _waitIce(rtcPeer);

    try {
        const resp = await fetch('/room/create', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ offer: rtcPeer.localDescription })
        });
        const data = await resp.json();
        onlineRoomCode = data.code;
        
        // If we are inviting someone specific, trigger the invite API
        if (targetPid) {
            const myData = getMyData();
            const iRes = await fetch('/api/online/invite', {
                method: 'POST', headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    from_pid: myData.pid, from_name: myData.name, from_emoji: myData.emoji,
                    to_pid: targetPid, room_code: onlineRoomCode
                })
            });
            const iData = await iRes.json();
            pendingSentInviteId = iData.invite_id;
            _showWaitingOverlay('Menunggu respon undangan...', onlineRoomCode);
        }

        document.getElementById('roomCodeValue').textContent = onlineRoomCode;
        const qrContainer = document.getElementById('qrcodeContainer');
        if(qrContainer) qrContainer.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${onlineRoomCode}&format=png" alt="QR" style="margin-top:10px;border-radius:10px;background:white;padding:5px;">`;
        document.getElementById('roomCodeDisplay').style.display = 'block';
        if (btn) { btn.textContent = '⏳ Menunggu Lawan...'; }
        signalingPoller = setInterval(async () => {
            try {
                const sig = await (await fetch(`/room/signal/${onlineRoomCode}`)).json();
                if (sig.answer && !rtcPeer.remoteDescription) {
                    clearInterval(signalingPoller); signalingPoller = null;
                    await rtcPeer.setRemoteDescription(sig.answer);
                }
            } catch (e) { /* silent */ }
        }, 1500);
    } catch (err) {
        showToast('Gagal membuat ruangan ❌', 'error');
        if (btn) { btn.disabled = false; btn.textContent = '🏠 Buat Ruangan'; }
    }
}

async function joinOnlineRoom() {
    const inp = document.getElementById('joinCodeInput');
    const code = (inp?.value || '').trim().toUpperCase();
    if (!code || code.length !== 6) { showToast('Masukkan kode 6 karakter!', 'warning'); return; }
    if (!window.RTCPeerConnection) { _showAlertModal('Browser Tidak Support', 'WebRTC tidak tersedia.', '😓'); return; }

    _cleanupRTC();
    gameMode = 'online'; isHost = false; gameState.isHost = false; myPlayerNumber = 2; onlineRoomCode = code;
    const btn = document.getElementById('joinRoomBtn');
    if (btn) { 
        btn.disabled = true; 
        btn.textContent = '⏳ Menghubungkan...'; 
        btn.classList.add('btn-waiting');
    }

    rtcPeer = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] });
    rtcPeer.ondatachannel = (e) => {
        rtcDataCh = e.channel;
        rtcDataCh.onopen = () => {
            const btn = document.getElementById('joinRoomBtn');
            if (btn) btn.classList.remove('btn-waiting');
            showToast('Terhubung ke host! 🎉', 'success');
            
            const guestName = document.getElementById('playerName')?.value.trim() || 'Guest';
            gameState.player2.name = guestName; // Set local identity immediately
            gameState.player2.emoji = gameState.selectedEmoji || '🤖';
            _sendRTC({ type: 'GUEST_JOINED', name: guestName, emoji: gameState.player2.emoji });
        };
        rtcDataCh.onmessage = (e) => handleMultiplayerMsg(JSON.parse(e.data));
    };
    rtcPeer.oniceconnectionstatechange = () => {
        if (rtcPeer.iceConnectionState === 'failed') {
            showToast('Koneksi gagal ❌', 'error');
            if (btn) { btn.disabled = false; btn.textContent = '🚀 Gabung'; }
            _cleanupRTC();
        }
    };

    try {
        const joinR = await fetch('/room/join', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
        });
        const joinD = await joinR.json();
        if (joinD.error) { showToast('Ruangan tidak ditemukan! ❌', 'error'); if (btn) { btn.disabled = false; btn.textContent = '🚀 Gabung'; } return; }
        await rtcPeer.setRemoteDescription(joinD.offer);
        const answer = await rtcPeer.createAnswer();
        await rtcPeer.setLocalDescription(answer);
        await _waitIce(rtcPeer);
        await fetch('/room/join', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code, answer: rtcPeer.localDescription })
        });
        if (btn) { btn.textContent = '⏳ Menunggu host...'; }
    } catch (err) {
        showToast('Gagal bergabung ❌', 'error');
        if (btn) { btn.disabled = false; btn.textContent = '🚀 Gabung'; }
        _cleanupRTC();
    }
}

// --- SHARED MESSAGE HANDLER ---

async function handleMultiplayerMsg(msg) {
    switch (msg.type) {
        case 'GUEST_JOINED':
            if (isHost) {
                gameState.player2.name = msg.name || 'Player 2';
                _hideWaitingOverlay();
                showToast(`${msg.name} bergabung! 🎉 Memulai game...`, 'success');
                _startMultiplayerGame();
            }
            break;

        case 'GAME_INIT':
            if (!isHost) {
                gameState.player1.name = msg.hostName || 'Host';
                gameState.player1.emoji = msg.hostEmoji || '🦊';
                gameState.difficulty = msg.difficulty || 'easy';
                updateHeaderUI();
            }
            break;

        case 'GAME_STATE':
            if (!isHost) {
                const _myActualName = document.getElementById('playerName')?.value.trim() || 'Guest';
                const _myActualEmoji = gameState.selectedEmoji;
                // Apply authoritative state from host
                gameState.snakes    = msg.state.snakes;
                gameState.ladders   = msg.state.ladders;
                gameState.gifts     = msg.state.gifts;
                gameState.traps     = msg.state.traps;
                gameState.player1   = msg.state.player1;
                gameState.player2   = msg.state.player2;
                gameState.currentTurn = msg.state.currentTurn;
                gameState.gameOver  = msg.state.gameOver;
                gameState.difficulty = msg.state.difficulty;
                // STRENGTHEN: Keep guest's own identity rigorously
                gameState.player2.name = _myActualName;
                gameState.player2.emoji = _myActualEmoji;
                gameState.selectedEmoji = _myActualEmoji;
                // Transition to game area on first sync
                const ga = document.getElementById('game-area');
                if (ga && (ga.style.display === 'none' || !ga.style.display)) {
                    const lobby = document.getElementById('lobby-card');
                    if (lobby) lobby.style.display = 'none';
                    ['localModePanel','onlineModePanel','waitingOverlay'].forEach(id => {
                        const el = document.getElementById(id); if (el) el.style.display = 'none';
                    });
                    ga.style.display = 'flex';
                }
                renderBoard();
                updatePieces();
                
                // ✅ SAFETY TIMEOUT: Guest auto keluar lobby setelah 3 detik
                setTimeout(() => {
                    const ga = document.getElementById('game-area');
                    if (ga && ga.style.display === 'none') {
                        document.getElementById('lobby-card').style.display = 'none';
                        ga.style.display = 'flex';
                        renderBoard();
                    }
                }, 3000);
                updateHeaderUI();
                updateAnimationState(false); // Re-evaluate roll button state
            }
            break;

        case 'DICE_ROLL':
            if (isHost && msg.playerNum !== myPlayerNumber) {
                // Guest rolled — host processes it authoritatively
                await processMove(msg.playerNum, msg.value);
            } else if (!isHost) {
                // Show opponent dice (the host or other guest)
                // Animate dice visually
                const dice3d = document.getElementById('dice-3d');
                if (dice3d) {
                    dice3d.style.animation = 'diceSpin 0.5s linear infinite';
                    playSound('diceRoll');
                    setTimeout(() => {
                        dice3d.style.animation = 'none';
                        setDiceFace(msg.value);
                    }, 700);
                }
                showToast(`${gameState[`player${msg.playerNum}`].name} melempar ${msg.value}! 🎲`);
            }
            break;

        case 'MOVE_STEP':
            if (!isHost) {
                const player = gameState[`player${msg.playerNum}`];
                player.position = msg.position;
                updatePieces();
                
                const pElem = document.querySelector(`.player-piece.player${msg.playerNum}`);
                if (pElem) {
                    const _charEl = pElem.querySelector('.emoji-char');
                    if (_charEl) _charEl.style.transform = `scaleX(${msg.direction})`;
                    pElem.classList.add('hopping');
                    setTimeout(() => pElem.classList.remove('hopping'), 300);
                }
                playSound('move');
            }
            break;

        case 'AVATAR_UPDATE': {
            const avTarget = gameState['player' + msg.playerNum];
            if (avTarget) {
                avTarget.emoji = msg.emoji;
                updatePieces();
                showToast('Lawan berganti kostum!', 'info');
            }
            break;
        }

        case 'TRIGGER_ANIM':
            if (!isHost) {
                handleGuestAnimationTrigger(msg.playerNum, msg.item);
            }
            break;

        case 'GAME_OVER':
            if (!gameState.gameOver) {
                gameState.gameOver = true;
                showGameOver(msg.winnerNum);
            }
            break;

        case 'PING':
            _sendMultiplayerMsg({ type: 'PONG' });
            break;
    }
}

/** Host initializes and starts the multiplayer game */
function _startMultiplayerGame() {
    const n1 = document.getElementById('playerName')?.value.trim() || 'Player 1';
    gameState.player1.name = n1;
    gameState.difficulty = document.querySelector('input[name="difficulty"]:checked')?.value || 'easy';
    // Reset both players
    ['player1','player2'].forEach(pk => {
        gameState[pk].position = 0;
        gameState[pk].items = { antidote: 0, auto_dice: 0, snake_gift: 0, double_dice: 0, teleport: 0, magnet: 0 };
        gameState[pk].auto_dice_active = false;
        gameState[pk].double_dice_active = false;
        gameState[pk].snake_gift_active = false;
        gameState[pk].shield_charges = 0;
        gameState[pk].stuck_spider = false;
        gameState[pk].scorpion_penalty = 0;
    });
    gameState.currentTurn = 1;
    gameState.gameOver   = false;
    gameState.wins       = 0;
    gameState.losses     = 0;
    generateBoard(gameState.difficulty);
    // Show game area
    ['localModePanel','onlineModePanel','waitingOverlay'].forEach(id => {
        const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
    document.getElementById('lobby-card').style.display = 'none';
    document.getElementById('game-area').style.display = 'flex';
    renderBoard();
    updatePieces();
    updateHeaderUI();
    
    // ✅ FIX: Guest sync dengan retry untuk koneksi RTC yang lambat
    const syncGuestWithRetry = (attempt = 0) => {
        _syncStateToGuest();
        if (attempt < 3 && gameMode === 'online') {
            setTimeout(() => syncGuestWithRetry(attempt + 1), 500);
        }
    };
    syncGuestWithRetry();
    
    if (audioElements.bgMusic) {
        audioElements.bgMusic.loop = true; audioElements.bgMusic.volume = 0.2;
        audioElements.bgMusic.play().catch(() => {});
    }
    showToast(`⚔️ ${gameState.player1.name} vs ${gameState.player2.name} - Dimulai!`, 'success');
}
    showToast(`🔥 ${gameState.player1.name} vs ${gameState.player2.name} — Dimulai!`, 'success');
}

/** Host syncs full game state to guest */
function _syncStateToGuest() {
    _sendMultiplayerMsg({
        type: 'GAME_STATE',
        state: {
            snakes: gameState.snakes,
            ladders: gameState.ladders,
            gifts: gameState.gifts,
            traps: gameState.traps,
            player1: gameState.player1,
            player2: gameState.player2,
            currentTurn: gameState.currentTurn,
            gameOver: gameState.gameOver,
            difficulty: gameState.difficulty,
            boardItems: boardItems
        }
    });
}

// Panggil sync setiap kali item digunakan
function syncItemsOnUse() {
    if (gameState.isHost && gameMode !== 'bot') {
        _syncStateToGuest();
    }
}

/** Send message via whichever channel is active */
function _sendMultiplayerMsg(msg) {
    if (gameMode === 'local' && broadcastCh) {
        broadcastCh.postMessage(msg);
    } else if (gameMode === 'online' && rtcDataCh && rtcDataCh.readyState === 'open') {
        rtcDataCh.send(JSON.stringify(msg));
    }
}
function _sendRTC(msg) { _sendMultiplayerMsg(msg); }

/** Wait for ICE gathering to complete (max 3s) */
function _waitIce(peer) {
    return new Promise(resolve => {
        if (peer.iceGatheringState === 'complete') return resolve();
        peer.addEventListener('icegatheringstatechange', () => {
            if (peer.iceGatheringState === 'complete') resolve();
        });
        setTimeout(resolve, 3000);
    });
}

/** Cleanup all multiplayer channels and connections */
function _cleanupRTC() {
    if (signalingPoller) { clearInterval(signalingPoller); signalingPoller = null; }
    if (rtcDataCh) { try { rtcDataCh.close(); } catch(e) {} rtcDataCh = null; }
    if (rtcPeer)   { try { rtcPeer.close();   } catch(e) {} rtcPeer = null; }
    if (broadcastCh){ try { broadcastCh.close();} catch(e) {} broadcastCh = null; }
    onlineRoomCode = null;
}

function _showWaitingOverlay(message, code) {
    const ov = document.getElementById('waitingOverlay'); if (!ov) return;
    const msgEl = ov.querySelector('.waiting-msg'), codeEl = ov.querySelector('.waiting-code');
    if (msgEl) msgEl.textContent = message;
    if (codeEl) codeEl.textContent = code || '';
    ov.style.display = 'flex';
}
function _hideWaitingOverlay() {
    const ov = document.getElementById('waitingOverlay'); if (ov) ov.style.display = 'none';
}

function _showAlertModal(title, msg, icon = '⚠️') {
    const el = document.getElementById('premium-alert'); if (!el) return;
    document.getElementById('alert-icon-val').textContent = icon;
    document.getElementById('alert-msg').textContent = title + ': ' + msg;
    el.style.display = 'flex';
    document.getElementById('alert-confirm-btn').onclick = () => el.style.display = 'none';
}

/** Copy room code to clipboard */
function copyRoomCode() {
    const code = document.getElementById('roomCodeValue')?.textContent;
    if (code && navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => showToast('Kode disalin! 📋', 'success'));
    }
}
// ==========================================
// V4 ONLINE PRESENCE & MATCHMAKING SYSTEM
// ==========================================

let myPlayerId = localStorage.getItem('ut_player_id');
if (!myPlayerId) {
    myPlayerId = 'p_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('ut_player_id', myPlayerId);
}

let onlinePollTimer = null;
let currentInvite = null; // {id, from_name, room_code}

function getMyData() {
    return {
        pid: myPlayerId,
        name: document.getElementById('playerName').value || 'Player',
        emoji: gameState.selectedEmoji || '🎮'
    };
}

let nameSyncTimer = null;
function debouncedNameChange() {
    clearTimeout(nameSyncTimer);
    nameSyncTimer = setTimeout(() => {
        const nameInput = document.getElementById('playerName');
        let newName = nameInput.value.trim();
        if (!newName) {
            newName = 'Player ' + Math.floor(Math.random() * 1000);
            nameInput.value = newName;
        }
        // Auto-save nama lokal
        localStorage.setItem('ut_chan_player_name', newName);
        gameState.player1.name = newName;
        
        // Sync presence
        _refreshOnlinePlayers(); 
        
        // Check apakah nama sudah terdaftar dengan PIN
        checkAccountStatus();
    }, 800);
}

async function _refreshOnlinePlayers() {
    try {
        const myData = getMyData();
        // 1. Heartbeat to /api/online
        await fetch('/api/online', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(myData)
        });

        // 2. Get list of online players
        const res = await fetch('/api/online?pid=' + myPlayerId);
        const data = await res.json();
        
        let countEl = document.getElementById('onlineCount');
        if(countEl) countEl.innerText = data.players.length;
        
        let pillCount = document.getElementById('onlinePillCount');
        if(pillCount) pillCount.innerText = data.total;

        renderOnlinePlayersList(data.players);
    } catch (e) {
        console.warn('Network offline', e);
    }
}

function renderOnlinePlayersList(players) {
    const list = document.getElementById('onlinePlayersList');
    if (!list) return;

    const myData = getMyData();
    const otherPlayers = players.filter(p => p.pid !== myPlayerId);

    if (otherPlayers.length === 0) {
        list.innerHTML = `<div class="no-players-msg">Hanya kamu yang online sekarang...</div>`;
        return;
    }

    list.innerHTML = '';
    otherPlayers.forEach(p => {
        let displayName = p.name;
        // Handle identical names
        if (displayName.toLowerCase() === myData.name.toLowerCase()) {
            displayName = displayName + ` (#${p.pid.substring(2, 6)})`;
        }

        const card = document.createElement('div');
        card.className = 'player-card';
        card.innerHTML = `
            <div class="pcard-left">
                <div class="pcard-emoji">${p.emoji}</div>
                <div class="pcard-info">
                    <div class="pcard-name">${displayName}</div>
                    <div class="pcard-status">• Online</div>
                </div>
            </div>
            <button class="pcard-action" onclick="createOnlineRoom('${p.pid}')">Ajak!</button>
        `;
        list.appendChild(card);
    });
}

function showInviteCodePanel() {
    document.getElementById('inviteCodePanel').style.display = 'flex';
}
function hideInviteCodePanel() {
    document.getElementById('inviteCodePanel').style.display = 'none';
}

let pendingSentInviteId = null; 

// INBOX POLLING
async function pollInbox() {
    try {
        const res = await fetch('/api/online/inbox?pid=' + myPlayerId);
        const data = await res.json();

        // Check if we received invites
        if (data.received && data.received.length > 0) {
            const inv = data.received[0]; // Just take first
            showInviteModal(inv);
        } else {
            hideInviteModal();
        }

        // Check if our sent invite was accepted/declined
        if (pendingSentInviteId && data.sent) {
            const mine = data.sent.find(s => s.id === pendingSentInviteId);
            if (mine) {
                if (mine.accepted === true) {
                    showToast('Undangan Diterima! Menghubungkan... ⏳', 'success');
                    pendingSentInviteId = null;
                    // Host polling logic in signalingPoller will catch the answer via /room/signal
                } else if (mine.accepted === false) {
                    showToast('Yah, undanganmu ditolak 🥲', 'error');
                    pendingSentInviteId = null;
                    _cancelWaiting();
                    if(rtcPeer) rtcPeer.close();
                }
            }
        }
    } catch (e) { }
}

function showInviteModal(inv) {
    if (currentInvite && currentInvite.id === inv.id) return; // already showing
    if (gameState.inGame && !gameState.gameOver) return; // don't interrupt active game
    
    currentInvite = inv;
    document.getElementById('inviteFromName').innerText = inv.from_name;
    document.getElementById('inviteFromEmoji').innerText = inv.from_emoji;
    document.getElementById('inviteModal').style.display = 'flex';
}
function hideInviteModal() {
    document.getElementById('inviteModal').style.display = 'none';
    currentInvite = null;
}

async function acceptInvite() {
    if(!currentInvite) return;
    const inv = currentInvite;
    hideInviteModal();
    
    // Respond API
    await fetch('/api/online/respond', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ invite_id: inv.id, accepted: true })
    });
    
    // Auto join the room
    const input = document.getElementById('joinCodeInput');
    if(input) input.value = inv.room_code;
    joinOnlineRoom();
}

async function declineInvite() {
    if(!currentInvite) return;
    const inv = currentInvite;
    hideInviteModal();
    
    await fetch('/api/online/respond', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ invite_id: inv.id, accepted: false })
    });
}

function _cancelWaiting() {
    _cleanupRTC();
    _hideWaitingOverlay();
    hideLocalPanel();
    hideInviteCodePanel();
    if(pendingSentInviteId) {
        // Technically we can't un-invite easily, but we clear our local state
        pendingSentInviteId = null;
    }
}

// Global Polling Timers with proper cleanup
let onlinePlayersTimer = null;
let inboxPollTimer = null;

function startBackgroundPolling() {
    if (onlinePlayersTimer) clearInterval(onlinePlayersTimer);
    if (inboxPollTimer) clearInterval(inboxPollTimer);
    
    onlinePlayersTimer = setInterval(_refreshOnlinePlayers, 10000);
    inboxPollTimer = setInterval(pollInbox, 6000);
}

function stopBackgroundPolling() {
    if (onlinePlayersTimer) {
        clearInterval(onlinePlayersTimer);
        onlinePlayersTimer = null;
    }
    if (inboxPollTimer) {
        clearInterval(inboxPollTimer);
        inboxPollTimer = null;
    }
}

// Start polling only when tab is visible
if (!document.hidden) {
    startBackgroundPolling();
}

// Stop polling when user leaves lobby / starts game
document.addEventListener('visibilitychange', () => {
    if (document.hidden || gameState.inGame) {
        stopBackgroundPolling();
    } else if (!gameState.inGame) {
        startBackgroundPolling();
    }
});

setTimeout(_refreshOnlinePlayers, 1000);

// V4 OVERRIDES FOR JS

// Override WebRTC Disconnection
function handlePeerDisconnect() {
    if (gameState.inGame && !gameState.gameOver) {
        if (confirm("Koneksi P2P terputus! 😔\n\nKlik OK untuk mengubah lawan menjadi Bot (Komputer).\nKlik Cancel untuk Keluar ke Lobby.")) {
            gameMode = 'bot';
            isHost = true;
            if (myPlayerNumber === 2) {
                const temp = gameState.player1;
                gameState.player1 = gameState.player2;
                gameState.player2 = temp;
                myPlayerNumber = 1;
                if (gameState.currentTurn === 1) gameState.currentTurn = 2;
                else gameState.currentTurn = 1;
            }
            gameState.player2.name = 'Bot';
            gameState.player2.emoji = '🤖';
            updateHeaderUI();
            updatePieces();
            showToast('Lawan diubah menjadi Bot!', 'info');
            if (gameState.currentTurn === 2) setTimeout(botPlayTurn, 1000);
            else updateAnimationState(false);
        } else {
            leaveGame();
        }
    } else {
        showToast('Koneksi terputus ❌', 'error'); 
        _cleanupRTC();
    }
}

// Override connection state handlers
if (typeof createOnlineRoom !== 'undefined') {
    const origCreateOnlineRoom = createOnlineRoom;
    createOnlineRoom = async function(targetPid = null) {
        await origCreateOnlineRoom(targetPid);
        if (rtcPeer) {
            rtcPeer.oniceconnectionstatechange = () => {
                if (rtcPeer.iceConnectionState === 'failed' || rtcPeer.iceConnectionState === 'disconnected') {
                    handlePeerDisconnect();
                }
            };
        }
    }
}
if (typeof joinOnlineRoom !== 'undefined') {
    const origJoinOnlineRoom = joinOnlineRoom;
    joinOnlineRoom = async function() {
        await origJoinOnlineRoom();
        if (rtcPeer) {
            rtcPeer.oniceconnectionstatechange = () => {
                if (rtcPeer.iceConnectionState === 'failed' || rtcPeer.iceConnectionState === 'disconnected') {
                    handlePeerDisconnect();
                }
            };
        }
    }
}

// Override updateAnimationState to handle turn notifications and dice glow
const origUpdateAnimationState = updateAnimationState;
updateAnimationState = function(forceDisable = false) {
    origUpdateAnimationState(forceDisable);
    
    const isPlayerTurn = !gameState.gameOver && (
        gameMode === 'bot' ? gameState.currentTurn === 1 : gameState.currentTurn === myPlayerNumber
    );
    const isWaiting = !isAnimating && isPlayerTurn && !forceDisable;
    
    // Elements
    const wrap = document.querySelector('.dice-wrapper');
    const notifier = document.getElementById('turn-notifier');
    
    if (notifier && wrap) {
        if (isWaiting) {
            // Calculate dynamic position directly above dice wrapper
            const diceRect = wrap.getBoundingClientRect();
            notifier.style.left = diceRect.left + (diceRect.width / 2) + 'px';
            notifier.style.bottom = (window.innerHeight - diceRect.top + 12) + 'px';
            notifier.style.transform = 'translateX(-50%)';
            
            // Reset animation so it plays every turn
            notifier.classList.remove('active');
            notifier.style.display = 'block';
            void notifier.offsetWidth; // force reflow
            notifier.classList.add('active');
        } else {
            notifier.classList.remove('active');
            notifier.style.display = 'none';
        }
    }
    if (wrap) {
        wrap.classList.toggle('your-turn-glow', isWaiting);
        if (isWaiting) {
            wrap.style.pointerEvents = 'auto';
            wrap.style.opacity = '1';
        } else {
            wrap.style.pointerEvents = 'none';
            wrap.style.opacity = '0.5';
        }
    }
}

// Override rollDice to hide notifier immediately
const origRollDice = rollDice;
rollDice = async function() {
    // Dismiss turn notifier popup
    const notifier = document.getElementById('turn-notifier');
    if (notifier) {
        notifier.classList.remove('active');
        notifier.style.display = 'none';
    }
    const wrap = document.querySelector('.dice-wrapper');
    if (wrap) wrap.classList.remove('your-turn-glow');
    
    return origRollDice();
};

// Fix emoji/name syncing in handleMultiplayerMsg
const origHandleMultiplayerMsg = handleMultiplayerMsg;
handleMultiplayerMsg = async function(msg) {
    if (msg.type === 'GUEST_JOINED') {
        gameState.player2.name = msg.name || 'Pemain 2';
        gameState.player2.emoji = msg.emoji || '🎮';
        updateHeaderUI();
    } else if (msg.type === 'GAME_INIT') {
        gameState.player2.name = msg.opponentName || 'Lawan';
        gameState.player2.emoji = msg.opponentEmoji || '🤖';
        updateHeaderUI();
    }
    return origHandleMultiplayerMsg(msg);
}

// ── AUTH & ACCOUNT LOGIC ──────────────────────────────────────────
let currentAccountExists = false;
let isLoggedIn = false;
// debouncedNameChange replaced by unified version at line 3004

function setupPinInputs() {
    const inputs = document.querySelectorAll('.pin-box');
    inputs.forEach((input, index) => {
        input.oninput = (e) => {
            if (e.target.value.length >= 1) {
                if (index < inputs.length - 1) inputs[index + 1].focus();
            }
        };
        input.onkeydown = (e) => {
            if (e.key === 'Backspace' && !e.target.value) {
                if (index > 0) inputs[index - 1].focus();
            }
        };
    });
}

function getFullPin() {
    let pin = "";
    document.querySelectorAll('.pin-box').forEach(inp => pin += inp.value);
    return pin;
}

async function checkAccountStatus() {
    const nameEl = document.getElementById('playerName');
    if (!nameEl) return;
    const name = nameEl.value.trim();
    const statusEl = document.getElementById('accountStatus');
    const authBtn = document.getElementById('authAccountBtn');
    
    if (name.length < 1) {
        if (statusEl) statusEl.textContent = "";
        if (authBtn) authBtn.style.display = 'none';
        return;
    }

    try {
        const res = await fetch('/api/auth/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: name })
        });
        const data = await res.json();
        currentAccountExists = data.exists;

        if (statusEl && authBtn) {
            if (currentAccountExists) {
                statusEl.textContent = "🔒 Akun Terdaftar (Perlu PIN)";
                statusEl.style.color = "#f1c40f";
                authBtn.textContent = "🔓 Masuk";
                authBtn.style.display = 'inline-block';
            } else {
                statusEl.textContent = "✨ Nama Tersedia";
                statusEl.style.color = "#4cd137";
                authBtn.textContent = "🔒 Amankan";
                authBtn.style.display = 'inline-block';
            }
        }
    } catch (e) {
        console.error("Auth check failed:", e);
    }
}

function triggerAuthFlow() {
    const name = document.getElementById('playerName').value.trim();
    if (!name) return;

    const modal = document.getElementById('authModal');
    const title = document.getElementById('authModalTitle');
    const desc = document.getElementById('authModalDesc');
    const confirmBtn = document.getElementById('authConfirmBtn');
    
    if (modal) modal.style.display = 'flex';
    setupPinInputs();
    document.querySelectorAll('.pin-box').forEach(inp => inp.value = "");
    document.querySelector('.pin-box')?.focus();

    if (currentAccountExists) {
        if (title) title.textContent = "Masuk Akun 🔓";
        if (desc) desc.textContent = `Masukkan PIN untuk ${name}`;
        if (confirmBtn) confirmBtn.onclick = () => processAuth('login');
    } else {
        if (title) title.textContent = "Amankan Akun 🔒";
        if (desc) desc.textContent = `Setel 6-digit PIN untuk ${name}`;
        if (confirmBtn) confirmBtn.onclick = () => processAuth('register');
    }
}

async function processAuth(type) {
    const name = document.getElementById('playerName').value.trim();
    const pin = getFullPin();
    
    if (pin.length !== 6) {
        showToast("PIN harus 6 digit! 🔢", 'error');
        return;
    }

    const endpoint = type === 'login' ? '/api/auth/login' : '/api/auth/register';
    
    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: name, pin: pin })
        });
        const data = await res.json();

        if (res.ok) {
            isLoggedIn = true;
            const modal = document.getElementById('authModal');
            if (modal) modal.style.display = 'none';
            const authBtn = document.getElementById('authAccountBtn');
            if (authBtn) authBtn.style.display = 'none';
            const statusEl = document.getElementById('accountStatus');
            if (statusEl) {
                statusEl.textContent = "✅ Akun Terverifikasi";
                statusEl.style.color = "#4cd137";
            }
            showToast(type === 'login' ? "Berhasil Masuk! 👋" : "Akun Berhasil Diamankan! 🛡️", 'success');
        } else {
            showToast(data.error || "Gagal Autentikasi", 'error');
        }
    } catch (e) {
        showToast("Kesalahan server ❌", 'error');
    }
}

function hideAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.style.display = 'none';
}


// ── LEADERBOARD LOGIC ──────────────────────────────────────────

async function showLeaderboard() {
    const modal = document.getElementById('leaderboardModal');
    if (modal) modal.style.display = 'flex';
    switchLBTab('daily');
}

function hideLeaderboard() {
    const modal = document.getElementById('leaderboardModal');
    if (modal) modal.style.display = 'none';
}

async function switchLBTab(period) {
    document.querySelectorAll('.lb-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.period === period);
    });

    const listEl = document.getElementById('lbList');
    if (!listEl) return;
    listEl.innerHTML = '<div class="lb-loader"></div>';

    try {
        const res = await fetch(`/api/leaderboard?period=${period}`);
        const data = await res.json();
        
        listEl.innerHTML = "";
        if (data.leaderboard.length === 0) {
            listEl.innerHTML = `
                <div class="lb-empty-state">
                    <div class="lb-empty-icon">🎖️</div>
                    <p>Belum ada data peringkat untuk periode ini.</p>
                </div>
            `;
            return;
        }

        data.leaderboard.forEach((item, index) => {
            const rank = index + 1;
            let rankClass = "";
            let rankIcon = rank;
            if (rank === 1) { rankClass = "gold"; rankIcon = "🥇"; }
            else if (rank === 2) { rankClass = "silver"; rankIcon = "🥈"; }
            else if (rank === 3) { rankClass = "bronze"; rankIcon = "🥉"; }

            const entry = document.createElement('div');
            entry.className = 'lb-item';
            entry.innerHTML = `
                <div class="lb-rank ${rankClass}">${rankIcon}</div>
                <div class="lb-name">${item.name}</div>
                <div class="lb-wins">${item.wins} Win</div>
            `;
            listEl.appendChild(entry);
        });
    } catch (e) {
        listEl.innerHTML = '<div class="lb-loading">Gagal memuat data ❌</div>';
    }
}


// ── QR CODE & WIN SYNC HOOKS ───────────────────────────────────

const origShowInvitePanel = showInviteCodePanel;
showInviteCodePanel = function() {
    origShowInvitePanel();
    if (onlineRoomCode) generateInviteQR(onlineRoomCode);
};

const origCreateRoom = createOnlineRoom;
createOnlineRoom = async function(targetPid = null) {
    const res = await origCreateRoom(targetPid);
    // After onlineRoomCode is set by original function
    setTimeout(() => {
        if (onlineRoomCode) generateInviteQR(onlineRoomCode);
    }, 500);
    return res;
};

function generateInviteQR(code) {
    const container = document.getElementById('qrcodeContainer');
    if (!container) return;
    
    container.innerHTML = ""; // Clear existing
    
    // As requested: the QR now only contains the raw 6-character code.
    // This avoids all IP/Link mismatch issues between different devices.
    const qrContent = code.toUpperCase();
    
    new QRCode(container, {
        text: qrContent,
        width: 140,
        height: 140,
        colorDark: "#2d3436",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H
    });
}

async function syncWinToBackend(is_win = true) {
    if (!isLoggedIn) return;
    const name = document.getElementById('playerName').value.trim();
    
    try {
        await fetch('/api/sync_win', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: name,
                difficulty: gameState.difficulty,
                is_win: is_win
            })
        });
    } catch (e) {
        console.warn("Win sync failed:", e);
    }
}

const ALL_EMOJIS = [
    "🦊","🐱","🐶","🐼","🦁","🐯","🐸","🐵","🦖",
    "🦕","🐉","🦄","🐨","🐰","🐧","🐙","🐬","🐘",
    "🐮","🐷","🐹","🐻","🐔","🐋","💩","👻","👽","🤖"
];

function openAvatarVault() {
    const modal = document.getElementById('avatarModal');
    const grid = document.getElementById('changeEmojiGrid');
    if (!modal || !grid) return;

    grid.innerHTML = "";
    ALL_EMOJIS.forEach(emoji => {
        const div = document.createElement('div');
        div.className = `emoji-option ${gameState.selectedEmoji === emoji ? 'selected' : ''}`;
        div.dataset.emoji = emoji;
        div.textContent = emoji;
        
        div.onclick = () => {
            // Update local state
            gameState.selectedEmoji = emoji;
            localStorage.setItem('ut_selected_emoji', emoji);
            
            // Visual feedback: remove 'selected' from others, add to this one
            grid.querySelectorAll('.emoji-option').forEach(el => el.classList.remove('selected'));
            div.classList.add('selected');
            
            playSound('diceRoll'); // Small feedback sound
        };
        
        grid.appendChild(div);
    });

    modal.style.display = 'flex';
}

function closeAvatarChanger() {
    const modal = document.getElementById('avatarModal');
    if (modal) modal.style.display = 'none';
}

function confirmAvatarChange() {
    showToast(`Karakter terpilih: ${gameState.selectedEmoji} ✨`, 'success');
    closeAvatarChanger();
    
    // Refresh local board
    updatePieces();
    
    // Sync to other player if in multiplayer
    if (gameMode === 'online') {
        _sendRTC({
            type: 'AVATAR_UPDATE',
            playerNum: myPlayerNumber,
            emoji: gameState.selectedEmoji
        });
    } else if (gameMode === 'local') {
        const bc = new BroadcastChannel('ut_multiplayer');
        bc.postMessage({
            type: 'AVATAR_UPDATE',
            playerNum: myPlayerNumber,
            emoji: gameState.selectedEmoji
        });
        bc.close();
    }
}

/** Check for auto-join code in URL */
async function checkUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (joinCode) {
        console.log("🔗 URL Join detected:", joinCode);
        const input = document.getElementById('joinCodeInput');
        if (input) {
            input.value = joinCode.toUpperCase();
            showToast(`Menyambung otomatis ke ${joinCode}... 🚀`);
            
            // Clean URL and trigger join
            window.history.replaceState({}, document.title, "/");
            
            setTimeout(() => {
                const joinBtn = document.querySelector('.prime-btn[onclick*="joinOnlineRoom"]');
                if (joinBtn) joinBtn.click();
                else joinOnlineRoom();
            }, 1000);
        }
    }
}

// Run auto-join check on startup
window.addEventListener('load', checkUrlParams);

// ── IN-APP QR SCANNER LOGIC ──
let html5QrCoder = null;

async function startInAppScanner() {
    const modal = document.getElementById('qrScannerModal');
    if (modal) modal.style.display = 'flex';
    
    if (!html5QrCoder) {
        html5QrCoder = new Html5Qrcode("reader");
    }
    
    const config = { fps: 10, qrbox: { width: 250, height: 250 } };
    
    try {
        await html5QrCoder.start(
            { facingMode: "environment" }, 
            config,
            (decodedText) => {
                console.log("✅ QR Scanned:", decodedText);
                let joinCode = decodedText;
                
                // If it's a URL, extract the 'join' parameter
                if (decodedText.includes('?join=')) {
                    try {
                        const url = new URL(decodedText);
                        joinCode = url.searchParams.get('join');
                    } catch(e) { /* ignore */ }
                }
                
                if (joinCode && joinCode.length >= 6) {
                    const input = document.getElementById('joinCodeInput');
                    if (input) input.value = joinCode.substring(0, 6).toUpperCase();
                    
                    showToast(`Berhasil scan: ${joinCode.substring(0, 6)} 🎯`, 'success');
                    stopInAppScanner();
                    
                    // Auto join
                    setTimeout(() => {
                        const btn = document.getElementById('joinRoomBtn');
                        if (btn) btn.click();
                        else joinOnlineRoom();
                    }, 500);
                }
            },
            () => {} // silent ignore on searching
        );
    } catch (err) {
        console.error("Scanner error:", err);
        showToast("Gagal membuka kamera. Pastikan izin diberikan. ❌", "error");
        stopInAppScanner();
    }
}

async function stopInAppScanner() {
    const modal = document.getElementById('qrScannerModal');
    if (modal) modal.style.display = 'none';
    
    if (html5QrCoder && html5QrCoder.isScanning) {
        try {
            await html5QrCoder.stop();
        } catch (e) {
            console.warn("Scanner stop error:", e);
        }
    }
}

/** Guest-side animation replayer for special events (snakes, ladders, etc) */
async function handleGuestAnimationTrigger(playerNum, item) {
    const pElem = document.querySelector(`.player-piece.player${playerNum}`);
    if (!pElem) return;
    
    // Authorization sync on Guest
    const playerKey = `player${playerNum}`;
    const player = gameState[playerKey];
    const emoji = playerNum === 1 ? (gameState.player1.emoji || '🦊') : (gameState.player2.emoji || '🤖');

    // Prepare for animation
    pElem.style.transition = 'none';
    document.getElementById('board').appendChild(pElem);
    const startCenter = getCellCenter(item.from || item.pos, playerNum);
    if (startCenter) {
        pElem.style.left = startCenter.x + 'px';
        pElem.style.top = startCenter.y + 'px';
    }
    pElem.style.zIndex = '2000';

    if (item.type === 'snake') {
        showToast("Lawan kena ular! 🐍", 'error');
        const board = document.getElementById('board');
        board.classList.add('shake-effect');
        setTimeout(() => board && board.classList.remove('shake-effect'), 500);
        await new Promise(r => animateSnakeChain(item.from, item.to, pElem, playerNum, emoji, r));
        player.position = item.to;
    } else if (item.type === 'ladder') {
        showToast("Lawan naik tangga! 🪜", 'success');
        await new Promise(r => animateLadderChain(item.from, item.to, pElem, playerNum, emoji, r));
        player.position = item.to;
    } else if (item.type === 'rescue') {
        showToast("SOS Terselamatkan! 🚁", 'success');
        await new Promise(r => animateRescueRope(item.from, item.to, item.originalTarget, pElem, playerNum, emoji, r));
        player.position = item.to;
    } else if (item.type === 'trap') {
        if (item.trapType === 'spider') {
            showToast("Kena Laba-laba! 🕸️", 'error');
            pElem.classList.add('spider-trapped');
            playSound('spider');
            await new Promise(r => setTimeout(r, 2000));
            if (pElem) pElem.classList.remove('spider-trapped');
        } else if (item.trapType === 'scorpion') {
            showToast(`Kena Kalajengking! 🦂`, 'error');
            pElem.classList.add('scorpion-poisoned');
            playSound('scorpion');
            await new Promise(r => setTimeout(r, 2000));
            if (pElem) pElem.classList.remove('scorpion-poisoned');
        }
    } else if (item.type === 'cliff') {
        showToast("Tebing! 🏔️", 'error');
        await new Promise(r => animateSnakeChain(item.from, item.to, pElem, playerNum, emoji, r));
        player.position = item.to;
    } else if (item.type === 'gift') {
        createGiftBurst(item.pos);
        const cell = document.getElementById(`cell-${item.pos}`);
        const gift = cell ? cell.querySelector('.gift-emoji') : null;
        if (gift) gift.remove();
        
        // Sync item securely directly to the bag here!
        player.items[item.itemType] = (player.items[item.itemType] || 0) + item.amt;
        updateCustomCounts();
        updatePieces(); // Instantly update the bag UI before showing popup
        
        await new Promise(r => setTimeout(r, 600));
        showDiscovery(item.itemType, item.amt, item.pos);
    }
    updatePieces();
}
