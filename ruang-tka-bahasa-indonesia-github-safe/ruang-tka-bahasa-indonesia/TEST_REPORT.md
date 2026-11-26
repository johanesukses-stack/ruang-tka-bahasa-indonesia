# Laporan pemeriksaan — RUANG TKA BAHASA INDONESIA

Tanggal pemeriksaan: 26 November 2026

## Pemeriksaan yang lulus

| Pemeriksaan | Hasil |
|---|---|
| Jumlah bank soal | 60 soal unik |
| Pilihan ganda sederhana | 20 soal |
| Pilihan ganda kompleks MCMA | 20 soal |
| Pilihan ganda kompleks kategori | 20 soal |
| Distribusi kompetensi | 15 soal per kompetensi |
| Distribusi setiap kombinasi kompetensi/tipe | 5 soal |
| Empat modul belajar | Lengkap menurut struktur tujuan, penjelasan, contoh sehari-hari, tabel, langkah, pembahasan, kesalahan umum, latihan, rangkuman, refleksi |
| Kunci privat | Semua 60 soal memiliki kunci dan pembahasan; ID opsi/baris valid |
| Implementasi simulasi frontend | 500 pemanggilan aktual lulus: 30 soal unik, 10 per tipe, kompetensi 8–8–7–7 |
| Stabilitas kunci saat pengacakan | Lulus; opsi ditampilkan acak tetapi ID dan kunci tetap cocok |
| Proteksi kode kelas | Hash kode dipisahkan dari tabel kelas ke tabel privat `class_access_codes` |
| Penyimpanan draf | RPC autosave memverifikasi pemilik sesi dan ID soal; browser tidak memiliki hak tulis langsung ke tabel jawaban atau kolom nilai |
| Pemeriksaan sintaks TypeScript/TSX | 12 berkas diperiksa, 0 diagnostic sintaks |

Jalankan pemeriksaan bank dari root proyek:

```bash
npm install
npm run test:bank
```

## Pemeriksaan yang belum dapat diverifikasi di workspace ini

1. **Build produksi Vite dan type-check penuh.** Instalasi dependency npm tidak berhasil karena registry npm tidak dapat dijangkau dari workspace (`EAI_AGAIN`/timeout). Karena `node_modules` belum tersedia, `tsc -b` berhenti pada deklarasi tipe Vite/Node yang belum terpasang. Pemeriksaan sintaks di atas bukan pengganti build/type-check penuh.
2. **Integrasi Supabase nyata.** Tidak ada project Supabase pengguna yang terhubung. Migration, seed, Auth, Edge Functions, RLS, autosave, dan laporan perlu diuji setelah migration/seed diterapkan pada project Supabase milik pengguna.
3. **Deployment GitHub Pages.** Repository belum dibuat/diubah dan belum ada URL Pages yang diverifikasi. GitHub harus dihubungkan terlebih dahulu atau berkas GitHub-safe diunggah manual.
4. **Uji perangkat/browser.** Tampilan responsif dibuat dengan CSS mobile-first, tetapi belum dilakukan pengujian visual langsung pada ponsel, tablet, dan desktop.

## Batas penggunaan

- Mode demo hanya untuk uji coba satu browser/perangkat. Mode demo membaca fixture kunci lokal dan tidak boleh dipublikasikan sebagai situs ujian.
- Untuk produksi, gunakan mode Supabase. Kunci jawaban tetap privat di backend; browser hanya menerima soal publik dan hasil/pembahasan setelah pengumpulan.
- Sebelum dipakai pada siswa sungguhan, lakukan uji lintas akun guru, siswa, dan kelas di project Supabase terpisah.
