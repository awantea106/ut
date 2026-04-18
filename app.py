from flask import Flask, render_template, send_from_directory, request, jsonify
from flask_cors import CORS
import os, time, random, string, uuid, sqlite3, socket
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

application = Flask(__name__, 
    template_folder=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'templates'),
    static_folder=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static')
)
app = application

# Production security check
SECRET_KEY = os.environ.get('SECRET_KEY')
if not SECRET_KEY:
    # Generate random secret key automatically for production
    SECRET_KEY = ''.join(random.choices(string.ascii_letters + string.digits, k=64))
        
application.secret_key = SECRET_KEY

# Enable CORS for all routes (aman untuk game WebRTC)
CORS(application, resources={r"/api/*": {"origins": "*"}, r"/room/*": {"origins": "*"}})

# Path database absolut untuk cPanel
DATABASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'game.db')

def get_db():
    try:
        conn = sqlite3.connect(DATABASE, timeout=10)
        conn.row_factory = sqlite3.Row
        return conn
    except sqlite3.Error as e:
        application.logger.error(f"Database connection error: {e}")
        raise

def init_db():
    with get_db() as db:
        db.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                pin_hash TEXT NOT NULL
            )
        ''')
        db.execute('''
            CREATE TABLE IF NOT EXISTS user_wins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                win_date DATETIME DEFAULT CURRENT_TIMESTAMP,
                difficulty TEXT DEFAULT 'easy',
                elo_change REAL DEFAULT 1,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        ''')
        # Auto add columns jika belum ada
        try:
            db.execute('ALTER TABLE user_wins ADD COLUMN difficulty TEXT DEFAULT "easy"')
            db.execute('ALTER TABLE user_wins ADD COLUMN elo_change REAL DEFAULT 1')
            db.execute('ALTER TABLE users ADD COLUMN elo_score REAL DEFAULT 1000')
        except:
            pass # Kolom sudah ada
        db.execute('''
            CREATE TABLE IF NOT EXISTS game_matches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                room_code TEXT NOT NULL,
                player1_pid TEXT NOT NULL,
                player1_name TEXT NOT NULL,
                player2_pid TEXT,
                player2_name TEXT,
                winner_pid TEXT,
                winner_name TEXT,
                game_duration INTEGER,
                match_start DATETIME DEFAULT CURRENT_TIMESTAMP,
                match_end DATETIME,
                status TEXT DEFAULT 'active',
                game_data TEXT
            )
        ''')
        db.commit()

init_db()

# ----------------------------------------------------------------
# WebRTC Signaling rooms (in-memory, expires after 5 min)
# ----------------------------------------------------------------
rooms = {}

# ----------------------------------------------------------------
# Online Presence + Matchmaking (in-memory, no DB needed)
# Players removed if no heartbeat for PRESENCE_TIMEOUT seconds.
# Invites deleted after 2 minutes. Zero game data stored here.
# ----------------------------------------------------------------
online_players = {}   # {pid: {name, emoji, last_seen}}
invite_box    = {}    # {iid: {from_pid, from_name, to_pid, room_code, accepted, created}}
PRESENCE_TIMEOUT = 60  # seconds


def get_local_ip():
    """Gets the server host for cPanel deployment."""
    # Di cPanel, gunakan domain atau kosongkan
    if not application.debug:
        return ''
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('8.8.8.8', 1))
        IP = s.getsockname()[0]
    except Exception:
        IP = '127.0.0.1'
    finally:
        s.close()
    return IP

def _cleanup():
    """Removes stale data from memory."""
    now = time.time()
    # Clean rooms (5 min)
    to_del = [k for k, v in rooms.items() if now - v['created'] > 300]
    for k in to_del: del rooms[k]
    
    # Clean players (Presence Timeout)
    to_del = [k for k, v in online_players.items() if now - v['last_seen'] > PRESENCE_TIMEOUT]
    for k in to_del: del online_players[k]
    
    # Clean invites (2 min)
    to_del = [k for k, v in invite_box.items() if now - v['created'] > 120]
    for k in to_del: del invite_box[k]

# ── Routes ────────────────────────────────────────────────────────

@application.route('/')
def index():
    return render_template('index.html', local_ip=get_local_ip())

@application.route('/favicon.ico')
def favicon():
    return send_from_directory(application.root_path,
                               'favicon.ico', mimetype='image/vnd.microsoft.icon')

@application.route('/.well-known/appspecific/com.chrome.devtools.json')
def devtools_check():
    return {}, 200


# ── WebRTC Signaling ──────────────────────────────────────────────

@application.route('/room/create', methods=['POST'])
def create_room():
    _cleanup()
    data = request.get_json() or {}
    code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    rooms[code] = {'offer': data.get('offer'), 'answer': None, 'created': time.time()}
    
    # Auto log match start jika ada player info
    if data.get('player_pid'):
        try:
            with get_db() as db:
                db.execute('''
                    INSERT INTO game_matches (room_code, player1_pid, player1_name, status)
                    VALUES (?, ?, ?, 'waiting')
                ''', (code, data.get('player_pid'), data.get('player_name', 'Player')))
                db.commit()
        except:
            pass # Jangan gagal create room hanya karena logging error
            
    return jsonify({'code': code})

@application.route('/room/join', methods=['POST'])
def join_room():
    data   = request.get_json() or {}
    code   = data.get('code', '').upper()
    if code not in rooms:
        return jsonify({'error': 'Room not found'}), 404
    answer = data.get('answer')
    
    # Auto log player 2 join
    if data.get('player_pid'):
        try:
            with get_db() as db:
                db.execute('''
                    UPDATE game_matches 
                    SET player2_pid = ?, player2_name = ?, status = 'playing'
                    WHERE room_code = ? AND status = 'waiting'
                ''', (data.get('player_pid'), data.get('player_name', 'Player'), code))
                db.commit()
        except:
            pass
            
    if answer:
        rooms[code]['answer'] = answer
        return jsonify({'ok': True})
    return jsonify({'offer': rooms[code]['offer']})

@application.route('/room/signal/<code>', methods=['GET'])
def get_signal(code):
    code = code.upper()
    if code not in rooms:
        return jsonify({'error': 'Room not found'}), 404
    return jsonify({'answer': rooms[code].get('answer')})


# ── Online Presence ───────────────────────────────────────────────

@application.route('/api/online', methods=['POST'])
def api_register_online():
    """Heartbeat: register or refresh presence."""
    _cleanup()
    d = request.get_json() or {}
    pid = d.get('pid', '')
    if not pid:
        return jsonify({'error': 'missing pid'}), 400
    online_players[pid] = {
        'name':      d.get('name',  'Player'),
        'emoji':     d.get('emoji', '🎮'),
        'last_seen': time.time()
    }
    return jsonify({'ok': True, 'online': len(online_players)})

@application.route('/api/online', methods=['GET'])
def api_get_online():
    """Return list of online players, excluding caller."""
    _cleanup()
    exclude = request.args.get('pid', '')
    players = [
        {'pid': k, 'name': v['name'], 'emoji': v['emoji']}
        for k, v in online_players.items() if k != exclude
    ]
    return jsonify({'players': players, 'total': len(online_players)})


# ── Invite / Matchmaking ─────────────────────────────────────────

@application.route('/api/online/invite', methods=['POST'])
def api_send_invite():
    """Host creates a room and sends invite to target player."""
    d   = request.get_json() or {}
    iid = str(uuid.uuid4())[:8]
    invite_box[iid] = {
        'from_pid':   d.get('from_pid'),
        'from_name':  d.get('from_name', '?'),
        'from_emoji': d.get('from_emoji', '🎮'),
        'to_pid':     d.get('to_pid'),
        'room_code':  d.get('room_code'),
        'accepted':   None,           # None=pending, True=accepted, False=declined
        'created':    time.time()
    }
    return jsonify({'invite_id': iid})

@application.route('/api/online/inbox', methods=['GET'])
def api_inbox():
    """Return invites received by this player + status of invites sent by them."""
    pid      = request.args.get('pid', '')
    received = [
        {'id': k, 'from_name': v['from_name'], 'from_emoji': v['from_emoji'],
         'from_pid': v['from_pid'], 'room_code': v['room_code']}
        for k, v in invite_box.items()
        if v['to_pid'] == pid and v['accepted'] is None
    ]
    sent = [
        {'id': k, 'accepted': v['accepted'], 'room_code': v['room_code'],
         'to_pid': v['to_pid']}
        for k, v in invite_box.items()
        if v['from_pid'] == pid
    ]
    return jsonify({'received': received, 'sent': sent})

@application.route('/api/online/respond', methods=['POST'])
def api_respond_invite():
    """Guest accepts or declines an invite."""
    d   = request.get_json() or {}
    iid = d.get('invite_id')
    if iid not in invite_box:
        return jsonify({'error': 'not found'}), 404
    invite_box[iid]['accepted'] = bool(d.get('accepted', False))
    return jsonify({'ok': True})


# ── Auth & Account ──────────────────────────────────────────────

@application.route('/api/auth/check', methods=['POST'])
def api_auth_check():
    """Check if a username is already taken/registered."""
    d = request.get_json() or {}
    username = d.get('username', '').strip()
    if not username:
        return jsonify({'error': 'Missing username'}), 400
    
    with get_db() as db:
        user = db.execute('SELECT id FROM users WHERE username = ?', (username,)).fetchone()
        return jsonify({'exists': user is not None})

@application.route('/api/auth/register', methods=['POST'])
def api_auth_register():
    """Register a new account with PIN."""
    d = request.get_json() or {}
    username = d.get('username', '').strip()
    pin = d.get('pin', '')
    
    if not username or len(pin) != 6:
        return jsonify({'error': 'Invalid username or PIN (must be 6 digits)'}), 400
    
    pin_hash = generate_password_hash(pin)
    try:
        with get_db() as db:
            db.execute('INSERT INTO users (username, pin_hash) VALUES (?, ?)', (username, pin_hash))
            db.commit()
            return jsonify({'ok': True, 'message': 'Account registered!'})
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Username already taken'}), 409

@application.route('/api/auth/login', methods=['POST'])
def api_auth_login():
    """Log in / Unlock account with PIN."""
    d = request.get_json() or {}
    username = d.get('username', '').strip()
    pin = d.get('pin', '')
    
    with get_db() as db:
        user = db.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
        if user and check_password_hash(user['pin_hash'], pin):
            return jsonify({'ok': True, 'username': user['username']})
        return jsonify({'error': 'Invalid PIN'}), 401


# ── Win Sync & Leaderboard ────────────────────────────────────────

@application.route('/api/sync_win', methods=['POST'])
def api_sync_win():
    """Securely log a win for a registered user."""
    d = request.get_json() or {}
    username = d.get('username', '').strip()
    difficulty = d.get('difficulty', 'easy')
    is_win = d.get('is_win', True)
    
    if not username:
        return jsonify({'error': 'Missing username'}), 400
        
    # Hitung poin berdasarkan kesulitan
    elo_changes = {
        'easy': 1 if is_win else -0.5,
        'hard': 2 if is_win else -1,
        'custom': 3 if is_win else -2
    }
    elo_change = elo_changes.get(difficulty, 1 if is_win else -0.5)
        
    with get_db() as db:
        user = db.execute('SELECT id, elo_score FROM users WHERE username = ?', (username,)).fetchone()
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        # Insert win/loss record
        db.execute('INSERT INTO user_wins (user_id, difficulty, elo_change) VALUES (?, ?, ?)', 
                  (user['id'], difficulty, elo_change))
        
        # Update total elo score
        new_elo = max(0, user['elo_score'] + elo_change)
        db.execute('UPDATE users SET elo_score = ? WHERE id = ?', (new_elo, user['id']))
        
        db.commit()
        return jsonify({'ok': True, 'new_elo': new_elo})

@application.route('/api/leaderboard', methods=['GET'])
def api_get_leaderboard():
    """Fetch top players by different time periods."""
    period = request.args.get('period', 'daily') # daily, weekly, monthly, yearly, all
    
    # SQL period filters (aman - hanya menggunakan key yang sudah didefinisikan)
    period_filters = {
        'daily':   "date(win_date) >= date('now')",
        'weekly':  "date(win_date) >= date('now', 'weekday 0', '-7 days')",
        'monthly': "date(win_date) >= date('now', 'start of month')",
        'yearly':  "date(win_date) >= date('now', 'start of year')",
        'all':     "1=1"
    }
    
    filter_sql = period_filters.get(period, period_filters['daily'])
    
    with get_db() as db:
        rows = db.execute(f'''
        SELECT 
            u.username, 
            u.elo_score,
            SUM(CASE WHEN w.elo_change > 0 THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN w.elo_change < 0 THEN 1 ELSE 0 END) as losses,
            SUM(w.elo_change) as total_points
        FROM users u
        JOIN user_wins w ON u.id = w.user_id
        WHERE {filter_sql}
        GROUP BY u.id
        ORDER BY u.elo_score DESC
        LIMIT 20
        ''').fetchall()
        
        leaderboard = []
        for r in rows:
            leaderboard.append({
                'name': r['username'],
                'wins': r['wins'],
                'losses': r['losses'],
                'score': round(r['elo_score'], 1),
                'total_points': round(r['total_points'], 1)
            })
            
        return jsonify({'leaderboard': leaderboard, 'period': period})


# ── Game Match History (Auto Logging) ──────────────────────────────────────

@application.route('/api/match/start', methods=['POST'])
def api_match_start():
    """Mencatat awal pertandingan secara otomatis saat room dibuat"""
    d = request.get_json() or {}
    room_code = d.get('room_code', '').upper()
    player_pid = d.get('player_pid')
    player_name = d.get('player_name', 'Player')
    
    if not room_code or not player_pid:
        return jsonify({'error': 'Missing required fields'}), 400
        
    with get_db() as db:
        # Cek apakah match sudah ada
        existing = db.execute('SELECT id FROM game_matches WHERE room_code = ?', (room_code,)).fetchone()
        if existing:
            return jsonify({'ok': True, 'match_id': existing['id']})
            
        # Buat record match baru
        cursor = db.execute('''
            INSERT INTO game_matches (room_code, player1_pid, player1_name, status)
            VALUES (?, ?, ?, 'waiting')
        ''', (room_code, player_pid, player_name))
        db.commit()
        return jsonify({'ok': True, 'match_id': cursor.lastrowid})


@application.route('/api/match/join', methods=['POST'])
def api_match_join():
    """Update record match saat player 2 bergabung"""
    d = request.get_json() or {}
    room_code = d.get('room_code', '').upper()
    player_pid = d.get('player_pid')
    player_name = d.get('player_name', 'Player')
    
    if not room_code or not player_pid:
        return jsonify({'error': 'Missing required fields'}), 400
        
    with get_db() as db:
        db.execute('''
            UPDATE game_matches 
            SET player2_pid = ?, player2_name = ?, status = 'playing'
            WHERE room_code = ? AND status = 'waiting'
        ''', (player_pid, player_name, room_code))
        db.commit()
        return jsonify({'ok': True})


@application.route('/api/match/end', methods=['POST'])
def api_match_end():
    """Mencatat akhir pertandingan dan pemenang secara otomatis"""
    d = request.get_json() or {}
    room_code = d.get('room_code', '').upper()
    winner_pid = d.get('winner_pid')
    winner_name = d.get('winner_name', '')
    duration = d.get('duration', 0)
    game_data = d.get('game_data', '{}')
    
    if not room_code:
        return jsonify({'error': 'Missing room code'}), 400
        
    with get_db() as db:
        db.execute('''
            UPDATE game_matches 
            SET winner_pid = ?, winner_name = ?, game_duration = ?, 
                match_end = CURRENT_TIMESTAMP, status = 'completed', game_data = ?
            WHERE room_code = ?
        ''', (winner_pid, winner_name, duration, game_data, room_code))
        db.commit()
        
        # Auto sync win ke leaderboard jika winner terdaftar
        if winner_name:
            user = db.execute('SELECT id FROM users WHERE username = ?', (winner_name,)).fetchone()
            if user:
                db.execute('INSERT INTO user_wins (user_id) VALUES (?)', (user['id'],))
                db.commit()
                
        return jsonify({'ok': True})


@application.route('/api/match/history', methods=['GET'])
def api_match_history():
    """Melihat riwayat pertandingan terbaru"""
    limit = min(int(request.args.get('limit', 20)), 100)
    
    with get_db() as db:
        rows = db.execute('''
            SELECT room_code, player1_name, player2_name, winner_name, 
                   game_duration, match_start, status
            FROM game_matches 
            WHERE status = 'completed'
            ORDER BY match_start DESC
            LIMIT ?
        ''', (limit,)).fetchall()
        
        history = [{
            'room': r['room_code'],
            'player1': r['player1_name'],
            'player2': r['player2_name'],
            'winner': r['winner_name'],
            'duration': r['game_duration'],
            'date': r['match_start']
        } for r in rows]
        
        return jsonify({'history': history})


if __name__ == '__main__':
    application.run(host='0.0.0.0', port=5000)
