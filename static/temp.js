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

let nameDebounceTimer = null;
function debouncedNameChange() {
    clearTimeout(nameDebounceTimer);
    nameDebounceTimer = setTimeout(() => {
        // save to old variable name for compatibility
        localStorage.setItem('ut_chan_player_name', document.getElementById('playerName').value);
        _refreshOnlinePlayers(); // instant update server
    }, 1000);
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

    if (players.length === 0) {
        list.innerHTML = `<div class="no-players-msg">Hanya kamu yang online sekarang...</div>`;
        return;
    }

    list.innerHTML = '';
    players.forEach(p => {
        const card = document.createElement('div');
        card.className = 'player-card';
        card.innerHTML = `
            <div class="pcard-left">
                <div class="pcard-emoji">${p.emoji}</div>
                <div class="pcard-info">
                    <div class="pcard-name">${p.name}</div>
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

// Start tracking immediately
setInterval(_refreshOnlinePlayers, 5000);
setInterval(pollInbox, 3000);
setTimeout(_refreshOnlinePlayers, 1000);
