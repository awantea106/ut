# UT BOT - Game Server

Aplikasi server untuk game multiplayer berbasis WebRTC dengan sistem leaderboard.

## 🚀 Deploy ke cPanel

### 1. Persiapan di cPanel:
- Buat Node.js App (Python) di cPanel
- Set Application root: `ut`
- Set Application URL: domain kamu
- Set Application startup file: `passenger_wsgi.py`

### 2. Konfigurasi .htaccess:
Edit file `.htaccess` dan ubah:
```apache
PassengerAppRoot "/home/USERNAME_KAMU/public_html/ut"
PassengerPython "/home/USERNAME_KAMU/nodevenv/public_html/ut/VERSION_PYTHON/bin/python3"
SetEnv SECRET_KEY "secret_key_random_kamu"
```

### 3. Install Dependencies:
```bash
pip install -r requirements.txt
```

### 4. Upload via Git:
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <URL_GIT_REPO_KAMU>
git push -u origin main
```

## 📝 Catatan Penting:
1. Pastikan `game.db` memiliki permission `644`
2. Folder tidak perlu permission `777` - gunakan `755`
3. Set `SECRET_KEY` yang aman di .htaccess
4. Untuk restart aplikasi: buat file `tmp/restart.txt`

## 🛠️ Fitur:
- ✅ WebRTC Signaling Server
- ✅ Online Presence & Matchmaking
- ✅ Sistem Autentikasi PIN
- ✅ Leaderboard (daily/weekly/monthly)
- ✅ CORS Enabled untuk production