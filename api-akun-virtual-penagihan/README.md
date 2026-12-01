# API Integrasi Akun Virtual dan Penagihan (prototipe)

Project besar Rekayasa Perangkat Lunak – Akhmad Rizwar Afdhal (2410020076).

## Menjalankan
Prasyarat: Node.js v22 atau lebih baru.

    npm install
    npm start            # server di http://localhost:3000
    npm test             # 21 pengujian otomatis (12 fungsional, 9 non-fungsional)
    npm run load         # uji beban 1.000 permintaan, 50 bersamaan
    python3 scripts/demo.py   # sesi demo curl (server harus aktif)

Konfigurasi lewat variabel lingkungan (PORT, DB_FILE, JWT_SECRET, ADMIN_KEY, PROVIDER_SECRET, VA_PREFIX, VA_TTL_HOURS).
Nilai bawaan hanya untuk pengembangan lokal; ganti sebelum dipakai di luar itu.

## Catatan
Prototipe untuk pembelajaran; integrasi penyedia pembayaran disimulasikan dan spesifikasi teknis SNAP tidak diikuti penuh.
