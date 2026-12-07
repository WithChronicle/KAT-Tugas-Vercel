# DeltaCloud – Lab Borrowing System

Sistem peminjaman peralatan laboratorium. Front-end (HTML/CSS/JS) memanggil back-end (Flask REST API + SQLite) lewat **HTTP**.

## Menjalankan di lokal
```bash
cd backend
pip install -r requirements.txt
python app.py            # buka http://localhost:5000
```
Login: `admin` / `admin123` (ubah lewat env `ADMIN_USER`, `ADMIN_PASS`).

## Struktur
- `backend/app.py` – REST API (`/api/login`, `/api/dashboard`, `/api/equipment`, `/api/members`, `/api/loans`, `/api/health`)
- `frontend/` – antarmuka web (Dashboard, Equipment, Members, Loans)
- `scripts/ec2_report.sh` – skrip bash laporan kondisi server EC2
- `scripts/ec2_deploy.sh` – skrip pemasangan di EC2 (Amazon Linux 2023)

## Upload ke GitHub
```bash
git init && git add . && git commit -m "DeltaCloud: backend + frontend awal"
git branch -M main
git remote add origin https://github.com/<username>/deltacloud.git
git push -u origin main
```

## Endpoint utama
| Method | Path | Fungsi |
|---|---|---|
| POST | /api/login | login admin, mengembalikan token |
| GET | /api/dashboard | ringkasan + tren + peminjaman terbaru |
| GET/POST | /api/equipment | daftar / tambah barang |
| PUT/DELETE | /api/equipment/<id> | ubah / hapus barang |
| GET/POST | /api/members | daftar / tambah anggota |
| DELETE | /api/members/<id> | hapus anggota |
| GET/POST | /api/loans | daftar / buat peminjaman |
| POST | /api/loans/<id>/return | kembalikan barang |
| GET | /api/health | health check (untuk Load Balancer) |

---

## Tugas 12 – Deploy front-end ke Vercel (PaaS)

Yang di-deploy hanya folder `frontend/` (HTML/CSS/JS statis). Halaman profil anggota ada di `frontend/team.html`,
datanya di `frontend/js/members.js` (edit nama, peran, foto, GitHub, email di file itu).

### Langkah deploy
1. Upload proyek ke GitHub (**repository publik** — paket Hobby Vercel membatasi kolaborasi pada repo privat).
2. vercel.com → *Continue with GitHub* → **Add New → Project** → pilih repository.
3. Pengaturan: **Root Directory** = `frontend` · **Framework Preset** = Other · **Build Command** kosong · **Output Directory** = `.`
4. **Deploy** → buka `https://<nama-proyek>.vercel.app` dan `/team.html`.
5. Screenshot tab **Deployments**, halaman utama, halaman Tim, dan tab **Domains** sebagai bukti.

Alternatif lewat terminal (tanpa GitHub): `cd frontend && npx vercel` lalu `npx vercel --prod`.

### Mode demo
Di Vercel back-end Flask tidak berjalan. Front-end otomatis mendeteksi `GET /api/health` gagal lalu memakai **data demo di browser**
(`js/mock-api.js`, tersimpan di localStorage) dan menampilkan label "Mode demo". Login demo: `admin` / `admin123`.

Untuk menyambung ke back-end sungguhan (mis. EC2 pada Tugas 11), isi `API_BASE` di `frontend/js/config.js`.
Karena halaman Vercel memakai HTTPS, back-end juga harus HTTPS (browser memblokir panggilan HTTP dari halaman HTTPS).

### Berbagi kode ke teman satu kelompok
Setiap anggota cukup `git clone` repository, jalankan lokal (lihat bagian atas), lalu deploy ke akun Vercel masing-masing,
atau gunakan satu akun Vercel milik pemilik repository.
