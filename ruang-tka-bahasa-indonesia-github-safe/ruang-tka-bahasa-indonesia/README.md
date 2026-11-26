# RUANG TKA BAHASA INDONESIA

**Belajar, Berlatih, Berpikir, dan Siap Menghadapi TKA.**  
Sasaran: SD/MI Kelas VI · Design by Andri Suwandi

Aplikasi React + TypeScript + Vite untuk pembelajaran mandiri Pemahaman Tekstual Bahasa Indonesia, bank 60 soal, simulasi acak 30 soal, autentikasi guru/siswa, dashboard pemantauan, dan penyimpanan hasil melalui Supabase.

> **Catatan status:** ZIP ini berisi source code, empat modul pembelajaran lengkap, 60 soal, migration SQL, Edge Functions, pengujian bank soal, dan workflow GitHub Pages. Koneksi Supabase dan deployment GitHub Pages memerlukan project serta kredensial milik pengguna. Belum ada database atau website online yang dibuat atas nama pengguna dari workspace ini.

## 1. Fitur yang tersedia

- Empat modul mandiri sesuai empat subkompetensi Pemahaman Tekstual.
- Materi meliputi tujuan, penjelasan bertahap, contoh sehari-hari, tabel, langkah menjawab, contoh dan pembahasan, kesalahan umum, latihan interaktif, rangkuman, dan refleksi.
- Bank soal orisinal sebanyak 60 butir: 20 pilihan ganda sederhana, 20 MCMA, dan 20 kategori. Setiap subkompetensi memiliki 15 soal; setiap kombinasi subkompetensi/tipe berisi lima soal.
- Simulasi 30 soal dengan 10 soal per tipe dan distribusi kompetensi 8–8–7–7. Pilihan diacak dengan ID opsi yang stabil sehingga pengacakan tidak mengubah kunci.
- Timer 90 menit, navigasi nomor, penanda soal, progres, autosave jawaban/bukti/alasan untuk sesi daring, pengumpulan, penilaian, pembahasan, dan refleksi.
- Riwayat lokal untuk mode demo.
- Dasbor guru: kelas, hasil, nilai rata-rata, grafik skor, analisis kompetensi dan tipe soal, detail jawaban/bukti/alasan, CSV, serta cetak/Save as PDF.
- Supabase Auth, PostgreSQL, RLS, dan Edge Functions untuk pembuatan kelas/siswa, validasi kode kelas, serta penilaian di server.
- GitHub Actions untuk build dan deploy GitHub Pages.

## 2. Jalankan lokal

Persyaratan: Node.js 22.12 atau lebih baru (atau 20.19 atau lebih baru) dan npm.

```bash
npm install
npm run dev:demo
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173/ruang-tka-bahasa-indonesia/`.

Mode demo menyalin kunci dari `supabase/private/` ke `public/demo-data/` hanya di komputer lokal sebelum Vite berjalan. Kode kelas **DEMO6** digunakan dan riwayat disimpan di localStorage browser yang digunakan. Folder `public/demo-data/` diabaikan Git karena berisi kunci jawaban. Mode demo hanya untuk uji coba; kunci jawaban berada pada file lokal yang diabaikan Git, tetapi mode ini tidak boleh dipakai untuk ujian resmi atau hasil berisiko tinggi.

Untuk memeriksa bank dan menjalankan build:

```bash
npm run test:bank
npm run build:demo
```

`npm run build:demo` menyalin kunci jawaban lokal ke aset publik `dist/`. Gunakan hanya untuk pratinjau lokal; **jangan publikasikan hasil build demo**.

Untuk build produksi (tanpa kunci jawaban demo):

```bash
npm run build
```

## 3. Hubungkan Supabase

1. Buat project baru di Supabase.
2. Buka **SQL Editor**, jalankan `supabase/migrations/001_initial.sql`.
3. Jalankan `supabase/seed.sql` untuk memasukkan 60 soal publik dan metadata empat modul.
4. Pada workspace lokal hasil ekstrak ZIP, file `supabase/private/seed-answer-keys.private.sql` berisi kunci dan pembahasan. Jalankan file ini melalui SQL Editor dengan akun pemilik project. **Jangan unggah, commit, atau membagikan file privat tersebut ke repository publik atau kepada siswa.** Direktori `supabase/private/` sudah masuk `.gitignore`.
5. Buka **Project Settings → API**. Salin Project URL dan publishable key (atau anon key lama) ke `.env` berdasarkan `.env.example`.
6. Jalankan Edge Functions melalui Supabase CLI dari folder proyek. File `supabase/config.toml` sudah disertakan:

```bash
supabase login
supabase link --project-ref PROJECT_REF_ANDA
supabase functions deploy create-class
supabase functions deploy create-student
supabase functions deploy student-join
supabase functions deploy submit-attempt
```

Supabase menyediakan `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` pada runtime Edge Functions. Service role key hanya boleh digunakan oleh Edge Functions/server dan **tidak boleh** dimasukkan ke `.env` frontend, GitHub Pages, atau ZIP yang dibagikan.

### Buat akun guru pertama

1. Di Supabase Dashboard → Authentication → Users, buat pengguna dengan email guru dan kata sandi.
2. Salin UUID pengguna tersebut.
3. Jalankan SQL berikut dengan mengganti UUID dan nama:

```sql
insert into public.profiles (id, full_name, role)
values ('UUID_AUTH_GURU', 'Nama Guru', 'teacher');

insert into public.teachers (user_id, school_name)
values ('UUID_AUTH_GURU', 'MI Husnayain Sleman');
```

4. Masuk ke aplikasi melalui **Login Guru**. Buat kelas dari tab Kelola Kelas, lalu buat akun siswa. Guru hanya dapat melihat kelas yang tercatat pada `teacher_class_assignments`.
5. Bagikan NISN, kata sandi awal, dan kode kelas kepada siswa secara pribadi. Siswa masuk dengan NISN dan kata sandi; kemudian memasukkan kode kelas untuk bergabung.

### Environment frontend

Isi `.env`:

```env
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Jalankan `npm run dev` untuk aplikasi terhubung ke Supabase. Tanpa variabel ini, aplikasi menampilkan pratinjau materi dan instruksi konfigurasi, bukan berpura-pura menyimpan hasil daring.

## 4. Publikasikan ke GitHub Pages

1. Buat repository GitHub bernama **ruang-tka-bahasa-indonesia**.
2. Untuk unggah ke repository publik, gunakan arsip **GitHub-safe** yang disediakan bersama paket ini. Arsip tersebut tidak menyertakan `supabase/private/`, `.env.demo`, atau generator bank privat. Bila menggunakan arsip lengkap, pastikan direktori `supabase/private/` dan `make_bank.py` tidak ikut diunggah. `.gitignore` juga mengecualikannya.
3. Jika nama repository berbeda, ubah `base` di `vite.config.ts` menjadi `/<nama-repository>/`.
4. Tambahkan repository secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Buka Settings → Pages dan pilih **GitHub Actions** sebagai build and deployment source.
6. Push ke branch `main`. Workflow `.github/workflows/deploy.yml` menjalankan tes bank soal, build, dan deploy.
7. Periksa tab Actions dan tautan Pages setelah workflow selesai. Situs tidak dianggap online sebelum URL deployment benar-benar muncul dan dapat dibuka.

> GitHub Pages hanya meng-host frontend statis. PostgreSQL, Auth, RLS, dan Edge Functions tetap berjalan di Supabase.

## 5. Keamanan dan privasi

- Frontend hanya menggunakan Supabase publishable/anon key. Itu bukan pengganti RLS.
- Tabel `question_bank` berisi stimulus, pertanyaan, dan pilihan saja. Kunci serta pembahasan disimpan terpisah pada `question_answer_keys` tanpa policy client; Edge Function dengan service role melakukan pemeriksaan. Siswa menyimpan draf jawaban, bukti, dan alasan melalui RPC terkontrol yang memverifikasi sesi dan ID soal; browser tidak memiliki hak tulis langsung pada tabel jawaban dan kolom penilaian tetap backend-only. Penyimpanan jawaban final, penutupan sesi, dan evaluasi dilakukan dalam satu fungsi SQL transaksional.
- RLS membatasi pembacaan siswa pada data miliknya dan guru pada kelas yang ditugaskan kepadanya. Hak baca kolom tabel `classes` dibatasi; hash kode akses berada di `class_access_codes` yang tidak dapat dibaca peran anon/authenticated.
- Jangan menonaktifkan RLS untuk mempermudah debugging.
- File `supabase/private/` berisi kunci jawaban demo/seed privat. Simpan di perangkat pemilik dan jangan commit ke GitHub publik.
- Data NISN dan nama siswa termasuk data pribadi. Batasi hak akses repository, database, serta perangkat guru sesuai kebijakan sekolah.

## 6. Pengujian otomatis

```bash
npm run test:bank
npm run build
```

Tes bank memvalidasi 60 soal, 20 per tipe, 15 per subkompetensi, lima soal untuk setiap kombinasi subkompetensi/tipe, dan 500 pengambilan simulasi acak yang harus selalu menghasilkan 30 soal, 10 per tipe, distribusi 8–8–7–7, serta tanpa duplikasi. Bila private keyed fixture tersedia secara lokal, tes juga memeriksa struktur kunci tiap soal.

Build TypeScript/Vite memeriksa integritas kompilasi frontend. Paket `@types/node` disertakan untuk pemeriksaan konfigurasi Vite. Pada workspace ini, penginstalan paket npm belum dapat dilakukan karena registry npm tidak dapat dijangkau (`EAI_AGAIN`), sehingga build Vite belum dapat diverifikasi. Pemeriksaan sintaks TypeScript/TSX dan tes bank soal dapat dijalankan secara lokal; Edge Functions dan RLS tetap perlu diuji di project Supabase milik pengguna sebelum digunakan dengan siswa sebenarnya.

## 7. Batasan yang perlu diketahui

- Mode demo berjalan di satu browser dan tidak menyinkronkan hasil lintas perangkat.
- Akun siswa dibuat oleh guru (NISN dan kata sandi awal); fitur reset kata sandi siswa perlu ditangani guru melalui Supabase Auth/Admin.
- PDF disediakan melalui dialog cetak browser (pilih “Save as PDF”); CSV diunduh langsung.
- Grafik perkembangan membutuhkan lebih dari satu hasil pengerjaan per siswa. Tampilan grafik kelas menggunakan skor sesi yang tersimpan.
- Sebelum pelaksanaan resmi, lakukan uji akun guru dan siswa, kode kelas, submit ganda, RLS lintas kelas, serta pemulihan koneksi pada project Supabase terpisah.

## Struktur utama

```text
ruang-tka-bahasa-indonesia/
├── public/
├── src/
│   ├── data/                 # Soal publik dan empat modul lengkap
│   ├── services/             # Supabase, simulasi, penilaian demo
│   ├── types/
│   ├── styles.css
│   ├── main.tsx
│   └── App.tsx
├── scripts/                 # Persiapan bank demo lokal
├── supabase/
│   ├── config.toml
│   ├── migrations/           # Skema dan RLS
│   ├── functions/            # Edge Functions
│   ├── seed.sql              # Bank soal publik dan metadata modul
│   └── private/              # Ada di ZIP lengkap saja; jangan unggah ke GitHub
├── tests/
├── .github/workflows/deploy.yml
├── .env.example
├── package.json
└── vite.config.ts
```
