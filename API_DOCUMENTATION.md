# 📚 Dokumentasi Lengkap Aplikasi UT BOT

## 🔧 Fungsi Utama Aplikasi

| Fungsi | Deskripsi |
|--------|-----------|
| **WebRTC Signaling Server** | Server signaling untuk koneksi P2P game multiplayer |
| **Online Presence** | Mendeteksi player online secara real-time |
| **Matchmaking & Invite** | Sistem undangan pertandingan antar player |
| **Autentikasi PIN** | Register & login akun dengan PIN 6 digit |
| **Leaderboard** | Papan peringkat berdasarkan jumlah kemenangan |
| **Auto Match History** | Mencatat semua riwayat pertandingan secara otomatis |

---

## 🌐 Semua Endpoint API

### 🎮 WebRTC Signaling
| Method | Endpoint | Deskripsi | Body Request | Response |
|--------|----------|-----------|--------------|----------|
| POST | `/room/create` | Membuat room game baru | `{ offer: <sdp_offer>, player_pid?: string, player_name?: string }` | `{ code: "ABC123" }` |
| POST | `/room/join` | Bergabung ke room yang ada | `{ code: "ABC123", answer?: <sdp_answer>, player_pid?: string, player_name?: string }` | `{ offer: <sdp> }` atau `{ ok: true }` |
| GET | `/room/signal/<code>` | Mendapatkan signal jawaban | - | `{ answer: <sdp_answer> }` |

### 🟢 Online Presence
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/online` | Kirim heartbeat untuk mendaftarkan online |
| GET | `/api/online` | Dapatkan daftar semua player online |

### 📨 Matchmaking & Invite
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/online/invite` | Kirim undangan pertandingan |
| GET | `/api/online/inbox` | Dapatkan inbox undangan yang masuk/terkirim |
| POST | `/api/online/respond` | Terima/ tolak undangan |

### 🔐 Auth & Akun
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/auth/check` | Cek apakah username sudah terdaftar |
| POST | `/api/auth/register` | Daftar akun baru dengan PIN 6 digit |
| POST | `/api/auth/login` | Login dengan username dan PIN |

### 🏆 Leaderboard
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/leaderboard` | Dapatkan papan peringkat. Query: `?period=daily/weekly/monthly/yearly/all` |
| POST | `/api/sync_win` | Sync kemenangan ke akun terdaftar |

### ⚾ Match History (Otomatis)
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/match/start` | Catat awal pertandingan **(auto dipanggil saat create room)** |
| POST | `/api/match/join` | Update saat player 2 bergabung **(auto dipanggil saat join room)** |
| POST | `/api/match/end` | Catat akhir pertandingan dan pemenang **(panggil dari client saat game selesai)** |
| GET | `/api/match/history` | Dapatkan riwayat 20 pertandingan terakhir. Query: `?limit=50` |

---

## 📊 Struktur Database

### Tabel `users`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| id | INTEGER | Primary Key |
| username | TEXT | Username unik |
| pin_hash | TEXT | Hash PIN (tidak disimpan plaintext) |

### Tabel `user_wins`
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| id | INTEGER | Primary Key |
| user_id | INTEGER | Foreign Key ke users |
| win_date | DATETIME | Waktu kemenangan |

### Tabel `game_matches` (BARU!)
| Kolom | Tipe | Deskripsi |
|-------|------|-----------|
| id | INTEGER | Primary Key |
| room_code | TEXT | Kode room pertandingan |
| player1_pid | TEXT | ID Player 1 |
| player1_name | TEXT | Nama Player 1 |
| player2_pid | TEXT | ID Player 2 |
| player2_name | TEXT | Nama Player 2 |
| winner_pid | TEXT | ID Pemenang |
| winner_name | TEXT | Nama Pemenang |
| game_duration | INTEGER | Durasi pertandingan (detik) |
| match_start | DATETIME | Waktu mulai |
| match_end | DATETIME | Waktu selesai |
| status | TEXT | `waiting` / `playing` / `completed` |
| game_data | TEXT | Data tambahan game (JSON) |

---

## 🔄 Cara Kerja Auto Logging Pertandingan
1. **Saat Create Room**: Otomatis insert record ke `game_matches` dengan status `waiting`
2. **Saat Player Join**: Otomatis update record menjadi `playing`
3. **Saat Game Selesai**: Client panggil `/api/match/end` dengan data pemenang
4. **Auto Sync Win**: Jika pemenang punya akun terdaftar, kemenangan otomatis ditambahkan ke leaderboard!

---

## ⚙️ Konfigurasi Penting
- `SECRET_KEY`: Harus diset di environment cPanel (via `.htaccess`)
- `PRESENCE_TIMEOUT`: 60 detik (player dianggap offline jika tidak kirim heartbeat)
- `Room Expiry`: 5 menit
- `Invite Expiry`: 2 menit

---

## 🚀 Panduan Integrasi Client
Untuk menggunakan auto match history, tambahkan kode ini di client saat game selesai:
```javascript
async function gameEnded(roomCode, winnerPid, winnerName, duration) {
  await fetch('/api/match/end', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      room_code: roomCode,
      winner_pid: winnerPid,
      winner_name: winnerName,
      duration: duration
    })
  });
}
```