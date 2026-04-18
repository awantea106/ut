# Dramatis Ular Tangga v3.0
> **Game Server Multiplayer Ular Tangga Premium**

Aplikasi game Ular Tangga online multiplayer dengan UI modern, sistem item, leaderboard, dan mode AI Bot.

## 🚀 Versi 3.0 Changelog
### Yang baru di rilis ini:
- ✅ **Nama game diubah:** Dari `UT Adventure` menjadi **Dramatis Ular Tangga**
- ✅ **Rename JS file:** `game_bot.js` → `game.js`
- ✅ **Credit Developer:** Ditambahkan `Dev by PapihChan` di loading screen
- ✅ **Auto Deploy cPanel:** `.cpanel.yml` terkonfigurasi otomatis deploy ke `/home/masjidch/ut/`
- ✅ **Branch main:** Default branch diganti dari `master` ke `main` untuk kompatibilitas cPanel
- ✅ **Author commit:** `SMC developer x PapihChan`

---

## 🚀 Deploy ke cPanel
### 1. Persiapan di cPanel:
- Buat Python App di cPanel
- Set Application root: `ut`
- Set Application URL: domain kamu
- Set Application startup file: `passenger_wsgi.py`

### 2. Konfigurasi Git di cPanel:
- Buka **Git Version Control**
- Clone URL: `https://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@github.com/awantea106/ut.git`
- Repository Path: `repo_ut`
- Branch: `main`

### 3. Deploy Otomatis:
Setelah setup git selesai, setiap push ke `main` akan otomatis:
1. Semua file ter-copy ke `/home/masjidch/ut/`
2. `.htaccess` ter-update
3. Aplikasi otomatis restart

---

## 📝 Catatan Penting:
1. Pastikan `game.db` memiliki permission `644`
2. Folder permission: `755` (tidak perlu `777`)
3. Set `SECRET_KEY` yang aman di `.htaccess`
4. Untuk restart manual: buat file `tmp/restart.txt`

---

## 🛠️ Fitur Lengkap:
- ✅ Multiplayer Online (WebRTC Signaling)
- ✅ Mode VS Bot AI
- ✅ Mode Lokal 2 Pemain
- ✅ Sistem Item (Antidote, Dadu Emas, Teleport, dll)
- ✅ Leaderboard (Harian / Mingguan / Bulanan)
- ✅ Sistem Autentikasi PIN Akun
- ✅ QR Code Invite Room
- ✅ UI Premium dengan Animasi Loading
- ✅ Auto Deploy via cPanel Git

---

**Release versi selanjutnya:** v3.1, v3.2, dst akan berurutan
