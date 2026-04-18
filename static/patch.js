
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

// Override updateAnimationState to disable dice wrapper clicks
const origUpdateAnimationState = updateAnimationState;
updateAnimationState = function(forceDisable = false) {
    origUpdateAnimationState(forceDisable);
    const wrap = document.querySelector('.dice-wrapper');
    if(wrap) {
        if (forceDisable || gameMode !== 'bot' && gameState.currentTurn !== myPlayerNumber || gameMode === 'bot' && gameState.currentTurn !== 1) {
            wrap.style.pointerEvents = 'none';
            wrap.style.opacity = '0.5';
        } else {
            wrap.style.pointerEvents = 'auto';
            wrap.style.opacity = '1';
        }
    }
}

// Fix emoji syncing intercepting handleMultiplayerMsg
const origHandleMultiplayerMsg = handleMultiplayerMsg;
handleMultiplayerMsg = async function(msg) {
    if (msg.type === 'GUEST_JOINED') {
        gameState.player2.emoji = msg.emoji || '🎮';
    } else if (msg.type === 'GAME_INIT') {
        gameState.player1.emoji = msg.player1Emoji || '🎲';
    }
    return origHandleMultiplayerMsg(msg);
}

// Ensure dice has cursor disabled safely
// Re-bind click event to ensure it's not permanently disabled
