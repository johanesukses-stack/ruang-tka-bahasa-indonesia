import type { LearningModule } from '../types'

export const learningModules: LearningModule[] = [
  {
    id: 1, title: 'Kosakata Umum dan Khusus', subtitle: 'Mengenali kata berdasarkan bidang dan konteks pemakaiannya',
    competency: 'Mengidentifikasi penggunaan kosakata umum dan khusus dalam berbagai bidang.',
    intro: 'Setiap bidang mempunyai kata-kata yang sering digunakan untuk menyampaikan informasi secara tepat. Saat membaca teks, kita perlu mengenali kata yang bisa dipakai dalam percakapan sehari-hari dan kata yang memiliki makna lebih khusus pada bidang tertentu.',
    objectives: ['Membedakan kosakata umum dan kosakata khusus.', 'Menentukan bidang yang menggunakan suatu istilah.', 'Menafsirkan makna istilah berdasarkan kalimat di sekitarnya.', 'Menunjukkan bukti kata atau kalimat yang mendukung jawaban.'],
    sections: [
      { heading: '1. Apa itu kosakata umum?', body: 'Kosakata umum adalah kata yang dapat digunakan dalam banyak situasi dan bidang. Kata seperti tempat, membawa, melihat, hasil, dan kegiatan tidak hanya digunakan oleh satu bidang. Maknanya biasanya sudah akrab dalam percakapan sehari-hari.', bullets: ['Kata “hasil” dapat muncul pada laporan belajar, pertandingan, pertanian, maupun kegiatan memasak.', 'Kata “mengukur” dapat digunakan saat mengukur panjang meja, suhu tubuh, atau berat buah.'] },
      { heading: '2. Apa itu kosakata khusus?', body: 'Kosakata khusus adalah kata atau istilah yang digunakan dengan makna tertentu dalam bidang tertentu. Istilah itu membantu pembaca memahami informasi secara lebih tepat. Contohnya hemoglobin pada bidang kesehatan, kompos pada pertanian, dan koordinat pada pemetaan.', bullets: ['Istilah dapat berupa nama bagian, proses, alat, jabatan, atau konsep.', 'Satu kata dapat memiliki makna umum pada satu kalimat dan makna teknis pada bidang lain. Karena itu, bacalah konteksnya.'] },
      { heading: '3. Gunakan konteks untuk memahami istilah', body: 'Jangan menebak arti hanya dari bentuk katanya. Perhatikan kalimat sebelum dan sesudah kata tersebut. Cari petunjuk berupa fungsi, ciri, contoh, penjelasan, atau bidang pembahasan. Jika teks membahas pemeriksaan darah, kata hemoglobin berkaitan dengan kesehatan.', bullets: ['Tanyakan: teks ini membahas bidang apa?', 'Tanyakan: istilah tersebut merujuk pada benda, proses, ukuran, atau konsep apa?', 'Cocokkan makna dengan petunjuk dalam teks.'] },
      { heading: '4. Kosakata khusus ditemukan dalam banyak jenis teks', body: 'Istilah khusus dapat muncul dalam berita, pengumuman, petunjuk, laporan pengamatan, resep, dan bacaan fiksi. Tokoh dalam cerita pun dapat menggunakan kata sesuai pekerjaannya, misalnya dokter menyebut stetoskop atau petani menyebut persemaian.' }
    ],
    dailyExample: 'Saat membaca petunjuk menanam cabai, kamu menemukan kata “kompos”, “bibit”, dan “pupuk”. Kata-kata tersebut mengarahkan pembaca pada bidang pertanian. Sebaliknya, kata “membawa” dan “setiap” merupakan kosakata umum.',
    table: { headers: ['Bidang', 'Contoh kosakata khusus', 'Petunjuk makna'], rows: [
      ['Pertanian', 'persemaian, kompos, pupuk organik', 'benih, tanaman, tanah, panen'],
      ['Kesehatan', 'hemoglobin, diagnosis, rekam medis', 'pasien, dokter, pemeriksaan'],
      ['Cuaca', 'tekanan udara, cumulonimbus, kelembapan', 'awan, hujan, angin, prakiraan'],
      ['Transportasi', 'simpang, fase hijau, jalur evakuasi', 'kendaraan, jalan, lalu lintas'],
      ['Perpustakaan', 'sirkulasi, nomor klasifikasi, katalog', 'buku, peminjaman, koleksi']
    ]},
    steps: ['Baca seluruh stimulus agar mengetahui topiknya.', 'Tandai kata yang terasa berkaitan erat dengan bidang tertentu.', 'Periksa kalimat di sekitarnya untuk menemukan fungsi atau maknanya.', 'Tentukan apakah kata itu umum atau khusus dan sebutkan bidangnya.', 'Pilih jawaban yang paling didukung oleh bukti teks, bukan sekadar tebakan.'],
    worked: { stimulus: 'Petugas kebun menyiapkan media tanam. Bibit tomat dipindahkan dari persemaian ke pot setelah akarnya cukup kuat.', prompt: 'Kata “persemaian” termasuk kosakata khusus bidang apa?', answer: 'Pertanian atau budidaya tanaman.', reasoning: 'Teks membahas media tanam, bibit, akar, dan pot. Persemaian adalah tempat menyemai benih hingga menjadi bibit. Kata ini digunakan khusus dalam kegiatan pertanian.' },
    mistakes: [
      { wrong: 'Menganggap kata yang terdengar sulit pasti kosakata khusus.', fix: 'Periksa apakah kata itu memang mempunyai makna khusus dalam suatu bidang. Kata “melakukan” mudah dipahami dan dapat digunakan pada banyak topik.' },
      { wrong: 'Menentukan bidang hanya dari satu kata tanpa membaca teks.', fix: 'Baca kalimat di sekitarnya. Konteks membantu membedakan makna umum dan makna teknis.' },
      { wrong: 'Menganggap semua kata dalam teks pertanian sebagai istilah khusus.', fix: 'Pisahkan istilah bidang, misalnya kompos, dari kata umum seperti membawa, pagi, dan besar.' }
    ],
    practice: { question: 'Dalam laporan kebun tertulis: “Petani memberi pupuk kompos pada bibit cabai.” Kata yang paling jelas merupakan kosakata khusus bidang pertanian adalah ....', options: ['memberi', 'pupuk kompos', 'pada', 'cabai itu'], answer: 1, explanation: 'Pupuk kompos adalah istilah yang berkaitan dengan pemupukan dan budidaya tanaman.' },
    summary: ['Kosakata umum digunakan dalam banyak situasi.', 'Kosakata khusus memiliki makna tertentu dalam bidang tertentu.', 'Konteks kalimat membantu mengenali istilah.', 'Bukti jawaban dapat berupa kata atau kalimat yang menjelaskan fungsi istilah.'],
    reflection: ['Istilah khusus baru apa yang kamu temukan hari ini?', 'Kalimat mana yang paling membantumu memahami istilah tersebut?', 'Apa yang akan kamu lakukan ketika menemukan istilah yang belum dikenal?']
  },
  {
    id: 2, title: 'Identifikasi Objek dalam Teks Fiksi dan Nonfiksi', subtitle: 'Menemukan benda, makhluk hidup, tempat, atau tokoh dari ciri-cirinya',
    competency: 'Mengidentifikasi objek berdasarkan kosakata yang digunakan dalam teks fiksi atau nonfiksi.',
    intro: 'Penulis sering menggambarkan objek tanpa langsung menyebutkan namanya. Pembaca perlu menggabungkan petunjuk berupa bentuk, bagian, fungsi, kebiasaan, bahan, suara, atau tindakan untuk mengetahui objek yang dimaksud.',
    objectives: ['Menemukan kata kunci yang menggambarkan objek.', 'Menghubungkan ciri dan fungsi dengan nama objek.', 'Membedakan petunjuk dalam teks fiksi dan nonfiksi.', 'Memilih objek berdasarkan beberapa bukti, bukan satu ciri saja.'],
    sections: [
      { heading: '1. Apa yang disebut objek?', body: 'Objek adalah sesuatu yang dibicarakan atau digambarkan dalam teks. Objek dapat berupa benda, alat, hewan, tumbuhan, tempat, atau tokoh. Dalam teks fiksi, objek bisa berupa benda ajaib atau makhluk khayalan. Dalam teks nonfiksi, objek umumnya merujuk pada hal nyata yang dapat diamati.', bullets: ['Benda: kompas, gelas ukur, kipas angin.', 'Makhluk hidup: gajah, burung, tanaman cabai.', 'Tempat: perpustakaan, stasiun, klinik.', 'Tokoh: dokter, pedagang, penjaga taman.'] },
      { heading: '2. Petunjuk bentuk dan bagian', body: 'Keterangan seperti berbelalai, bertangkai, memiliki tiga bilah, berbentuk tabung, atau memiliki sayap membantu mengenali objek. Bagian yang disebut penulis sering menjadi ciri pembeda.', bullets: ['“Memiliki jarum dan angka melingkar” mengarah pada jam analog.', '“Memiliki paruh dan sayap” mengarah pada burung.', '“Berkepala besi dan digunakan memukul paku” mengarah pada palu.'] },
      { heading: '3. Petunjuk fungsi dan kebiasaan', body: 'Kadang bentuk objek tidak dijelaskan. Penulis justru menjelaskan kegunaannya atau tindakan yang berkaitan dengannya. Alat untuk mengukur volume cairan adalah gelas ukur. Tempat meminjam dan membaca koleksi buku adalah perpustakaan.', bullets: ['Perhatikan kata kerja: mengukur, memotong, meminjam, mengangkut.', 'Perhatikan siapa yang menggunakan objek dan dalam situasi apa.', 'Gabungkan fungsi dengan ciri fisik agar jawaban tidak keliru.'] },
      { heading: '4. Bedakan fiksi dan nonfiksi', body: 'Teks fiksi dapat memuat tokoh dan benda rekaan, misalnya peri dengan sayap bening dan tongkat yang memancarkan cahaya. Teks nonfiksi menjelaskan objek nyata dengan informasi yang dapat diperiksa. Namun, keduanya sama-sama dapat menggunakan kata-kata deskriptif sebagai petunjuk.' }
    ],
    dailyExample: 'Ketika membaca “benda berkaki empat, memiliki permukaan datar, dan digunakan untuk meletakkan buku”, kamu dapat mengenali meja meskipun kata meja tidak ditulis. Kamu memakai gabungan ciri dan fungsi.',
    table: { headers: ['Jenis petunjuk', 'Contoh dalam teks', 'Objek yang mungkin'], rows: [
      ['Bentuk/bagian', 'tiga bilah berputar di langit-langit', 'kipas angin'],
      ['Fungsi', 'mengukur volume cairan', 'gelas ukur'],
      ['Bahan dan fungsi', 'kain tebal untuk menjaga tubuh hangat', 'jaket'],
      ['Kebiasaan makhluk hidup', 'mengeong dan memiliki kumis', 'kucing'],
      ['Layanan tempat', 'katalog dan peminjaman buku', 'perpustakaan']
    ]},
    steps: ['Baca teks sampai selesai dan tentukan apakah teks fiksi atau nonfiksi.', 'Garisbawahi semua kata yang menunjukkan bentuk, bagian, fungsi, suara, atau kebiasaan.', 'Kelompokkan petunjuk: ciri fisik, fungsi, tempat, atau tindakan.', 'Bandingkan petunjuk itu dengan pilihan objek.', 'Pilih objek yang paling cocok dengan seluruh petunjuk.'],
    worked: { stimulus: 'Alat ini berupa tabung kaca dengan angka skala. Bagian bawahnya menyempit. Petugas menggunakannya untuk mengetahui banyaknya cairan.', prompt: 'Objek apakah yang dijelaskan?', answer: 'Gelas ukur.', reasoning: 'Tabung kaca berskala dan fungsi mengukur volume cairan merupakan gabungan petunjuk yang sesuai dengan gelas ukur, bukan termometer atau mikroskop.' },
    mistakes: [
      { wrong: 'Memilih objek berdasarkan satu kata yang mirip.', fix: 'Gunakan sekurang-kurangnya dua petunjuk yang saling menguatkan.' },
      { wrong: 'Mengabaikan fungsi objek.', fix: 'Ciri bentuk sering mirip. Fungsi membantu membedakan benda yang bentuknya hampir sama.' },
      { wrong: 'Menganggap semua objek dalam teks fiksi harus nyata.', fix: 'Perhatikan unsur cerita. Teks fiksi dapat menghadirkan tokoh atau benda khayalan.' }
    ],
    practice: { question: '“Benda itu memiliki jarum, angka melingkar, dan digunakan untuk mengetahui waktu.” Objek yang paling tepat adalah ....', options: ['jam analog', 'gelas ukur', 'kompas digital', 'penggaris'], answer: 0, explanation: 'Jarum dan angka melingkar yang menunjukkan waktu adalah petunjuk jam analog.' },
    summary: ['Objek dapat berupa benda, alat, hewan, tumbuhan, tempat, atau tokoh.', 'Petunjuk dapat berupa bentuk, bagian, fungsi, kebiasaan, atau layanan.', 'Teks fiksi dan nonfiksi sama-sama menggunakan petunjuk deskriptif.', 'Jawaban paling kuat didukung oleh beberapa ciri sekaligus.'],
    reflection: ['Petunjuk mana yang paling mudah kamu kenali: bentuk, fungsi, atau kebiasaan?', 'Pernahkah kamu salah menebak objek karena hanya memperhatikan satu kata?', 'Bagaimana cara memastikan objek yang kamu pilih paling sesuai?']
  },
  {
    id: 3, title: 'Ikhtisar dan Bagan', subtitle: 'Menyusun informasi penting secara ringkas, runtut, dan teratur',
    competency: 'Menyusun kembali informasi dari teks dalam bentuk ikhtisar/bagan.',
    intro: 'Teks dapat berisi banyak kalimat. Ikhtisar membantu kita menyampaikan inti informasi dengan lebih singkat. Bagan membantu menunjukkan hubungan atau urutan antarinformasi sehingga pembaca mudah memahami isi teks.',
    objectives: ['Menemukan informasi utama yang perlu dipertahankan.', 'Membedakan informasi pokok dan rincian tambahan.', 'Menyusun urutan peristiwa atau langkah secara benar.', 'Memindahkan informasi ke bagan sesuai kategorinya.'],
    sections: [
      { heading: '1. Mengenal ikhtisar', body: 'Ikhtisar adalah penyajian kembali isi teks secara singkat dengan mempertahankan informasi pokok. Ikhtisar tidak menyalin semua kalimat. Ikhtisar juga tidak boleh mengubah fakta, urutan, jumlah, atau maksud yang disampaikan penulis.', bullets: ['Gunakan kata-kata sendiri tanpa mengubah makna.', 'Pertahankan siapa, apa, kapan, di mana, atau bagaimana jika penting.', 'Hilangkan pengulangan dan contoh yang tidak diperlukan.'] },
      { heading: '2. Mengenal bagan', body: 'Bagan menyusun informasi ke dalam bentuk yang mudah dilihat. Bagan urutan cocok untuk prosedur atau proses. Bagan bercabang cocok untuk mengelompokkan manfaat, jenis, atau bagian. Tabel cocok untuk membandingkan data berdasarkan kategori.', bullets: ['Bagan alur: langkah 1 → langkah 2 → langkah 3.', 'Bagan pohon: topik utama → beberapa kelompok informasi.', 'Tabel: baris dan kolom untuk data seperti hari, kegiatan, jumlah.'] },
      { heading: '3. Menentukan informasi pokok', body: 'Cari kalimat yang menjelaskan topik utama, tindakan penting, hasil, atau kesimpulan. Informasi angka dan waktu harus dipertahankan jika menjadi bagian penting isi teks. Jangan memasukkan informasi yang tidak pernah disebutkan.', bullets: ['Tandai kata kunci dan kalimat yang menjelaskan inti.', 'Gabungkan rincian yang sejenis.', 'Periksa apakah semua informasi penting masih terwakili.'] },
      { heading: '4. Memilih bentuk penyajian', body: 'Gunakan bentuk yang sesuai dengan hubungan informasi. Jika teks menjelaskan tahapan, gunakan alur. Jika teks mengelompokkan jenis atau manfaat, gunakan cabang. Jika teks memuat perbandingan angka, gunakan tabel.' }
    ],
    dailyExample: 'Saat guru memberi jadwal piket, kamu dapat membuat tabel dengan kolom hari dan kegiatan. Saat membaca cara menanam biji, kamu dapat membuat bagan alur mulai dari menyiapkan media, menanam, menyiram, hingga mengamati pertumbuhan.',
    table: { headers: ['Tujuan penyajian', 'Bentuk yang cocok', 'Contoh'], rows: [
      ['Menunjukkan urutan', 'Bagan alur', 'Langkah membuat minuman'],
      ['Mengelompokkan jenis', 'Bagan pohon', 'Jenis sampah dan contohnya'],
      ['Membandingkan data', 'Tabel', 'Hasil panen per hari'],
      ['Menyampaikan inti', 'Ikhtisar paragraf', 'Ringkasan kegiatan bank sampah']
    ]},
    steps: ['Baca teks dan tentukan topiknya.', 'Tandai informasi pokok: tujuan, pelaku, waktu, tempat, langkah, data, atau hasil.', 'Urutkan informasi sesuai hubungan dalam teks.', 'Pilih bentuk ikhtisar, alur, bagan, atau tabel yang paling sesuai.', 'Tulis dengan singkat dan periksa kembali agar tidak ada fakta yang berubah.'],
    worked: { stimulus: 'Kertas bekas disobek kecil-kecil lalu direndam. Setelah lunak, kertas diblender menjadi bubur. Bubur diratakan pada saringan, dipres, lalu dijemur sampai kering.', prompt: 'Bagaimana urutan bagan proses daur ulang kertas?', answer: 'Sobek dan rendam → buat bubur → ratakan dan pres → jemur hingga kering.', reasoning: 'Setiap panah menunjukkan urutan yang dinyatakan teks. Tahap mengecat tidak boleh ditambahkan karena tidak tercantum.' },
    mistakes: [
      { wrong: 'Menyalin semua kalimat sehingga ikhtisar sama panjang dengan teks.', fix: 'Pilih inti informasi. Hilangkan pengulangan dan rincian yang tidak memengaruhi makna.' },
      { wrong: 'Mengubah urutan langkah atau kejadian.', fix: 'Gunakan kata penanda waktu seperti pertama, setelah itu, kemudian, dan akhirnya.' },
      { wrong: 'Menambahkan kesimpulan yang tidak disebutkan.', fix: 'Bedakan fakta dalam teks dengan pendapat atau dugaan sendiri.' }
    ],
    practice: { question: 'Teks: “Siapkan pot dan tanah. Masukkan bibit ke dalam pot. Tutup akar dengan tanah, lalu siram.” Bagan alur yang tepat adalah ....', options: ['Siapkan pot dan tanah → masukkan bibit → tutup akar → siram', 'Siram → masukkan bibit → siapkan tanah', 'Tutup akar → siapkan pot → keluarkan bibit', 'Masukkan bibit → siram → siapkan pot'], answer: 0, explanation: 'Urutan bagan harus mengikuti urutan prosedur dalam teks.' },
    summary: ['Ikhtisar menyajikan inti teks secara ringkas.', 'Bagan membantu menunjukkan urutan atau kelompok informasi.', 'Pilih informasi penting dan pertahankan fakta.', 'Pilih bentuk penyajian sesuai hubungan antarinformasi.'],
    reflection: ['Apakah kamu sudah dapat membedakan informasi pokok dan rincian?', 'Bentuk mana yang paling membantumu: ikhtisar, alur, bagan pohon, atau tabel?', 'Bagaimana kamu memeriksa agar ringkasan tidak mengubah isi teks?']
  },
  {
    id: 4, title: 'Informasi Tersurat', subtitle: 'Menemukan fakta yang ditulis secara langsung dalam teks',
    competency: 'Mengidentifikasi informasi tersurat dalam teks.',
    intro: 'Informasi tersurat adalah informasi yang disampaikan secara langsung oleh penulis. Jawabannya dapat ditemukan dengan membaca kalimat dalam teks. Kita tidak perlu menebak maksud tersembunyi, tetapi harus teliti menemukan rincian yang ditanyakan.',
    objectives: ['Mengenali informasi yang tertulis secara langsung.', 'Menemukan nama, waktu, tempat, jumlah, pelaku, dan kegiatan.', 'Mencocokkan pertanyaan dengan kalimat yang relevan.', 'Membedakan fakta tertulis dari informasi yang hanya diduga.'],
    sections: [
      { heading: '1. Apa itu informasi tersurat?', body: 'Informasi tersurat disebut juga informasi eksplisit. Penulis menyatakannya dengan kata atau kalimat yang dapat ditemukan langsung. Contohnya: “Kegiatan dimulai pukul 07.00 di aula sekolah.” Dari kalimat itu, kita dapat menemukan waktu dan tempat kegiatan.', bullets: ['Siapa? mencari pelaku atau pihak yang disebut.', 'Kapan? mencari hari, tanggal, jam, atau periode.', 'Di mana? mencari lokasi.', 'Berapa? mencari jumlah atau ukuran.', 'Apa/bagaimana? mencari kegiatan, benda, atau cara yang dijelaskan.'] },
      { heading: '2. Gunakan kata tanya sebagai petunjuk', body: 'Sebelum membaca ulang teks, pahami kata tanya pada soal. Kata tanya akan membantu mata mencari bagian yang tepat. Jika pertanyaan menanyakan jumlah, fokus pada angka dan satuannya. Jika menanyakan tempat, fokus pada nama lokasi.', bullets: ['Lingkari kata tanya pada soal.', 'Temukan kata kunci yang sejenis dalam teks.', 'Baca kalimat lengkap agar tidak salah mengambil rincian.'] },
      { heading: '3. Informasi tertulis tidak boleh diubah', body: 'Perhatikan angka, satuan, tanggal, dan urutan. Pukul 09.00 sampai 11.00 berarti dua jam. Jika teks menyebut dua belas bibit, jangan memilih dua puluh satu bibit. Ketelitian membaca sangat penting.', bullets: ['Bedakan tanggal dan hari.', 'Bedakan waktu mulai dan waktu selesai.', 'Perhatikan kata tidak, belum, setelah, sebelum, dan hanya.'] },
      { heading: '4. Jangan menambahkan dugaan', body: 'Jika teks menyebut paket dikirim pada 6 April, kita belum mengetahui kapan paket tiba. Informasi yang tidak dicantumkan tidak dapat dianggap sebagai informasi tersurat, meskipun terdengar masuk akal.' }
    ],
    dailyExample: 'Pada poster kegiatan tertulis “Sabtu, 15 Februari, pukul 08.00–12.00, di aula sekolah”. Kamu dapat menjawab hari dan tanggal, jam, serta tempat hanya dari informasi tersebut. Poster tidak memberi tahu jumlah pengunjung sehingga kamu tidak boleh menebaknya.',
    table: { headers: ['Kata tanya', 'Informasi yang dicari', 'Contoh jawaban'], rows: [
      ['Siapa?', 'Nama atau pelaku', 'Siswa kelas VI'],
      ['Kapan?', 'Hari, tanggal, jam', 'Selasa, 9 Juli pukul 08.30'],
      ['Di mana?', 'Tempat atau lokasi', 'Aula madrasah'],
      ['Berapa?', 'Jumlah, ukuran, atau nilai', '45 bibit'],
      ['Apa?', 'Kegiatan atau benda', 'Penanaman pohon']
    ]},
    steps: ['Baca pertanyaan dan tandai kata tanya.', 'Temukan kata kunci pada teks yang berhubungan dengan pertanyaan.', 'Baca satu kalimat sebelum dan sesudahnya untuk memastikan konteks.', 'Cocokkan rincian dengan pilihan jawaban, termasuk angka dan satuan.', 'Tolak pilihan yang menambahkan informasi yang tidak tercantum.'],
    worked: { stimulus: 'Sebanyak 45 bibit pohon ditanam siswa kelas VI di halaman belakang sekolah pada Selasa pagi. Kegiatan didampingi petugas lingkungan hidup.', prompt: 'Berapa jumlah bibit pohon yang ditanam?', answer: '45 bibit pohon.', reasoning: 'Angka 45 tertulis langsung pada kalimat pertama. Tidak perlu menghitung atau memperkirakan jumlahnya.' },
    mistakes: [
      { wrong: 'Menjawab berdasarkan pengalaman sendiri, bukan teks.', fix: 'Kembali ke kalimat yang menjadi sumber informasi.' },
      { wrong: 'Tertukar antara waktu mulai dan waktu selesai.', fix: 'Baca keterangan waktu secara utuh dan perhatikan kata mulai, sampai, atau tiba.' },
      { wrong: 'Menganggap informasi yang masuk akal pasti tertulis.', fix: 'Pastikan jawaban benar-benar disebutkan, bukan hasil dugaan.' }
    ],
    practice: { question: 'Pengumuman menyebutkan: “Pentas dimulai pukul 09.00 di aula madrasah.” Di mana pentas dilaksanakan?', options: ['Di aula madrasah', 'Di lapangan desa', 'Di perpustakaan', 'Di ruang kelas'], answer: 0, explanation: 'Lokasi aula madrasah dinyatakan langsung pada pengumuman.' },
    summary: ['Informasi tersurat ditulis secara langsung dalam teks.', 'Kata tanya membantu menentukan informasi yang dicari.', 'Periksa angka, waktu, tempat, pelaku, dan satuan dengan teliti.', 'Jangan menambahkan dugaan yang tidak tertulis.'],
    reflection: ['Kata tanya apa yang paling mudah dan paling sulit kamu gunakan?', 'Apakah kamu pernah keliru membaca angka atau jam?', 'Bagaimana cara menemukan bukti kalimat sebelum memilih jawaban?']
  }
]
