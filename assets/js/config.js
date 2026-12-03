/**
 * Cinexity v3.2 - Configuration & Constants
 * i18n Translations, Script Elements, Templates, Options
 */

window.CX = window.CX || {};
CX.VERSION = '3.2.0';

// ========================================
// i18n Translations
// ========================================
CX.T = {
  id: {
    app: { name: 'Cinexity', tagline: 'Workspace Pre-Produksi All-in-One' },
    nav: { dashboard: 'Dashboard', workspace: 'Workspace', back: 'Kembali' },
    dash: {
      title: 'Studio Pre-Produksi', subtitle: 'Kelola semua proyek naskah dan storyboard visual.',
      newProject: 'Proyek Baru', allProjects: 'Semua Proyek', film: 'Film', content: 'Konten',
      totalProjects: 'Total Proyek', totalPages: 'Total Halaman', totalShots: 'Total Shot', totalScenes: 'Total Scene',
      noProjects: 'Belum ada proyek. Mulai buat yang pertama!',
      trash: 'Sampah', emptyTrash: 'Kosongkan', restore: 'Pulihkan', deletePerm: 'Hapus Permanen',
      recentActivity: 'Terakhir Diubah', pinned: 'Disematkan',
    },
    proj: {
      create: 'Buat Proyek', title: 'Judul Proyek', genre: 'Genre', format: 'Format',
      category: 'Kategori', film: 'Film', social: 'Konten Media',
      del: 'Hapus', rename: 'Ubah Nama', duplicate: 'Duplikat', pin: 'Sematkan',
      confirmDel: 'Pindahkan proyek ini ke tong sampah?',
      confirmPermDel: 'Hapus permanen? Data tidak bisa dikembalikan.',
      useTemplate: 'Gunakan Template', blank: 'Proyek Kosong', open: 'Buka Workspace',
    },
    ws: {
      scenes: 'Scene', addScene: '+ Scene', delScene: 'Hapus Scene',
      storyboard: 'Storyboard', hideStory: 'Sembunyikan', showStory: 'Tampilkan',
      addText: '+ Tambah Teks', addPage: '+ Halaman', linkShot: 'Tautkan', unlinkShot: 'Lepas',
      addShot: 'Tambah Shot', editShot: 'Edit Shot', delShot: 'Hapus Shot',
      clapper: 'Clapperboard', export: 'Ekspor PDF',
      scriptOnly: 'Naskah Saja', avScript: 'AV Script + Log', storyBook: 'Buku Storyboard',
      words: 'Kata', pages: 'Hlm', saved: 'Tersimpan', saving: 'Menyimpan...',
      insertBelow: 'Sisipkan', delBlock: 'Hapus', pickType: 'Pilih Jenis:',
      noShots: 'Belum ada shot.', linkedLines: 'Naskah terkait:',
      uploadImg: 'Upload Gambar', shotDetail: 'Detail Shot', equipment: 'Peralatan',
      camLog: 'Camera Log',
    },
    el: {
      SCENE_HEADING: 'Scene Heading', ACTION: 'Aksi', CHARACTER: 'Karakter',
      PARENTHETICAL: 'Parenthetical', DIALOGUE: 'Dialog', TRANSITION: 'Transisi',
    },
    clap: {
      title: 'Digital Clapperboard', scene: 'Scene', shot: 'Shot', take: 'Take',
      roll: 'Roll', date: 'Tanggal', director: 'Sutradara', camera: 'Kamera',
      tap: 'Ketuk untuk CLAP', nextTake: 'Take +1',
    },
    cover: {
      titlePage: 'Cover Page (Halaman Judul)',
      pageTitle: 'Halaman Judul Naskah (Cover)',
      navTitle: 'Halaman Judul',
      coverNav: 'Halaman Judul',
      badge: 'STANDAR INDUSTRI SKENARIO FILM',
      title: 'Judul Skenario',
      scriptTitle: 'JUDUL SKENARIO',
      writtenBy: 'ditulis oleh',
      author: 'Nama Penulis / Skenario',
      authorPh: 'PENULIS NASKAH',
      basedOn: 'berdasarkan',
      basedOnPh: 'Berdasarkan kisah nyata / novel / konsep karya (opsional)...',
      draft: 'Draft / Versi',
      draftPh: 'Draft 1.0 (First Draft)',
      date: 'Tanggal Draft',
      contact: 'Kontak & Hak Cipta',
      contactPh: 'Nama Kontak / Rumah Produksi\nEmail & Telepon\nHak Cipta Dilindungi',
      logline: 'Logline / Sinopsis 1 Kalimat (Opsional)',
      loglinePh: 'Premis singkat cerita dalam 1-2 kalimat...',
      poster: 'Poster / Concept Art Cover',
      uploadPoster: 'Upload Poster Cover',
      changePoster: 'Ganti Poster',
      removePoster: 'Hapus Poster',
      goToScene1: 'Lanjut ke Skenario (Scene 1) →',
    },
    common: {
      save: 'Simpan', cancel: 'Batal', close: 'Tutup', confirm: 'Konfirmasi',
      search: 'Cari...', lang: 'Bahasa', or: 'atau',
    },
  },
  en: {
    app: { name: 'Cinexity', tagline: 'All-in-One Pre-Production Workspace' },
    nav: { dashboard: 'Dashboard', workspace: 'Workspace', back: 'Back' },
    dash: {
      title: 'Pre-Production Studio', subtitle: 'Manage all your scripts and visual storyboards.',
      newProject: 'New Project', allProjects: 'All Projects', film: 'Film', content: 'Content',
      totalProjects: 'Total Projects', totalPages: 'Total Pages', totalShots: 'Total Shots', totalScenes: 'Total Scenes',
      noProjects: 'No projects yet. Create your first one!',
      trash: 'Trash', emptyTrash: 'Empty', restore: 'Restore', deletePerm: 'Delete Permanently',
      recentActivity: 'Recently Modified', pinned: 'Pinned',
    },
    proj: {
      create: 'Create Project', title: 'Project Title', genre: 'Genre', format: 'Format',
      category: 'Category', film: 'Film', social: 'Social Media',
      del: 'Delete', rename: 'Rename', duplicate: 'Duplicate', pin: 'Pin',
      confirmDel: 'Move this project to trash?',
      confirmPermDel: 'Delete permanently? This cannot be undone.',
      useTemplate: 'Use Template', blank: 'Blank Project', open: 'Open Workspace',
    },
    ws: {
      scenes: 'Scenes', addScene: '+ Scene', delScene: 'Delete Scene',
      storyboard: 'Storyboard', hideStory: 'Hide', showStory: 'Show',
      addText: '+ Add Text', addPage: '+ Page', linkShot: 'Link', unlinkShot: 'Unlink',
      addShot: 'Add Shot', editShot: 'Edit Shot', delShot: 'Delete Shot',
      clapper: 'Clapperboard', export: 'Export PDF',
      scriptOnly: 'Script Only', avScript: 'AV Script + Log', storyBook: 'Storyboard Book',
      words: 'Words', pages: 'Pg', saved: 'Saved', saving: 'Saving...',
      insertBelow: 'Insert', delBlock: 'Delete', pickType: 'Pick Type:',
      noShots: 'No shots yet.', linkedLines: 'Linked lines:',
      uploadImg: 'Upload Image', shotDetail: 'Shot Details', equipment: 'Equipment',
      camLog: 'Camera Log',
    },
    el: {
      SCENE_HEADING: 'Scene Heading', ACTION: 'Action', CHARACTER: 'Character',
      PARENTHETICAL: 'Parenthetical', DIALOGUE: 'Dialogue', TRANSITION: 'Transition',
    },
    clap: {
      title: 'Digital Clapperboard', scene: 'Scene', shot: 'Shot', take: 'Take',
      roll: 'Roll', date: 'Date', director: 'Director', camera: 'Camera',
      tap: 'Tap to CLAP', nextTake: 'Take +1',
    },
    cover: {
      titlePage: 'Cover Page (Title Page)',
      pageTitle: 'Screenplay Title Page (Cover)',
      navTitle: 'Cover Page',
      coverNav: 'Cover Page',
      badge: 'INDUSTRY STANDARD SCREENPLAY TITLE PAGE',
      title: 'Screenplay Title',
      scriptTitle: 'SCREENPLAY TITLE',
      writtenBy: 'written by',
      author: 'Author / Screenwriter Name',
      authorPh: 'AUTHOR NAME',
      basedOn: 'based on',
      basedOnPh: 'Based on the true story / novel / original concept by (optional)...',
      draft: 'Draft / Version',
      draftPh: 'Draft 1.0 (First Draft)',
      date: 'Draft Date',
      contact: 'Contact & Copyright',
      contactPh: 'Production Company / Representation\nEmail & Phone\nAll Rights Reserved',
      logline: 'Logline / 1-Sentence Premise (Optional)',
      loglinePh: 'Describe the main story premise in 1-2 sentences...',
      poster: 'Poster / Concept Art Cover',
      uploadPoster: 'Upload Cover Poster',
      changePoster: 'Change Poster',
      removePoster: 'Remove Poster',
      goToScene1: 'Continue to Screenplay (Scene 1) →',
    },
    common: {
      save: 'Save', cancel: 'Cancel', close: 'Close', confirm: 'Confirm',
      search: 'Search...', lang: 'Language', or: 'or',
    },
  }
};

// ========================================
// Script Elements
// ========================================
CX.ELEMENTS = {
  SCENE_HEADING: { type: 'SCENE_HEADING', num: '1', css: 'script-scene-heading', next: 'ACTION',
    ph: { id: 'INT. GUDANG TERBENGKALAI - SIANG', en: 'INT. WAREHOUSE - DAY' }},
  ACTION: { type: 'ACTION', num: '2', css: 'script-action', next: 'CHARACTER',
    ph: { id: 'Deskripsi adegan, aksi karakter, dan suasana...', en: 'Describe the scene, character actions, atmosphere...' }},
  CHARACTER: { type: 'CHARACTER', num: '3', css: 'script-character', next: 'DIALOGUE',
    ph: { id: 'NAMA KARAKTER', en: 'CHARACTER NAME' }},
  PARENTHETICAL: { type: 'PARENTHETICAL', num: '4', css: 'script-parenthetical', next: 'DIALOGUE',
    ph: { id: '(emosi atau petunjuk aksi)', en: '(emotion or action cue)' }},
  DIALOGUE: { type: 'DIALOGUE', num: '5', css: 'script-dialogue', next: 'ACTION',
    ph: { id: 'Tulis dialog karakter...', en: 'Write character dialogue...' }},
  TRANSITION: { type: 'TRANSITION', num: '6', css: 'script-transition', next: 'SCENE_HEADING',
    ph: { id: 'CUT TO:', en: 'CUT TO:' }},
};

// ========================================
// Options
// ========================================
CX.SHOT_TYPES = [
  'Extreme Close Up (ECU)', 'Close Up (CU)', 'Medium Close Up (MCU)',
  'Medium Shot (MS)', 'Medium Wide Shot (MWS)', 'Wide Shot (WS)',
  'Extreme Wide Shot (EWS)', 'Over The Shoulder (OTS)', 'Point of View (POV)',
  'Low Angle (LA)', 'High Angle (HA)', 'Dutch Angle', 'Bird\'s Eye View',
  'Two Shot', 'Insert Shot', 'Establishing Shot', 'Tracking Shot'
];
CX.CAMERAS = [
  'Sony FX3', 'Sony FX6', 'Sony A7S III', 'Canon R5 C', 'Canon C70',
  'Blackmagic 6K Pro', 'RED Komodo', 'ARRI Alexa Mini LF', 'DJI Ronin 4D',
  'Panasonic S5 II', 'iPhone 15 Pro Max'
];
CX.LENSES = [
  '14mm f/1.8', '16mm f/1.4', '24mm f/1.4', '24mm f/2.8', '28mm f/2',
  '35mm f/1.4', '35mm f/1.8', '50mm f/1.2', '50mm f/1.4', '50mm f/1.8',
  '85mm f/1.4', '100mm f/2.8 Macro', '135mm f/1.8', '24-70mm f/2.8',
  '70-200mm f/2.8', '16-35mm f/2.8'
];
CX.GENRES = ['Drama', 'Thriller', 'Horror', 'Comedy', 'Romance', 'Sci-Fi', 'Action', 'Documentary', 'Animation', 'Musical', 'Neo-Noir', 'Slice of Life'];
CX.FORMATS = ['Feature Film (2.39:1)', 'Short Film (16:9)', 'Web Series (16:9)', 'Vertical (9:16)', 'Commercial (16:9)', 'Concept Teaser', 'Music Video'];

// ========================================
// Templates
// ========================================
CX.TEMPLATES = [
  {
    id: 'short_film', icon: 'fa-film',
    name: { id: 'Film Pendek', en: 'Short Film' },
    desc: { id: 'Template 3 scene film pendek 5-15 menit', en: '3-scene short film template' },
    genre: 'Drama', format: 'Short Film (16:9)', category: 'film',
    scenes: [
      { title: 'INT. RUANG TAMU APARTEMEN - MALAM', pages: [[
        { type: 'SCENE_HEADING', content: 'INT. RUANG TAMU APARTEMEN - MALAM' },
        { type: 'ACTION', content: 'Ruangan gelap hanya diterangi cahaya monitor laptop. Piring kotor bertumpuk di meja. JAM DINDING menunjukkan pukul 02:15.' },
        { type: 'ACTION', content: 'RIAN (25), rambut berantakan dan mata merah, duduk membungkuk di depan laptop. Jari-jarinya berhenti mengetik.' },
        { type: 'CHARACTER', content: 'RIAN' },
        { type: 'PARENTHETICAL', content: '(menggumam)' },
        { type: 'DIALOGUE', content: 'Tiga bulan. Tiga bulan dan aku bahkan belum menemukan satu lead pun.' },
        { type: 'ACTION', content: 'Ponsel bergetar. Layar menampilkan: "NADIA - Missed Call (7)". Rian menatapnya sejenak, lalu membalikkannya.' },
      ]], shots: [
        { number: 'Shot 1A', type: 'Wide Shot (WS)', camera: 'Sony FX3', lens: '24mm f/1.4', location: 'Apartemen Set', description: 'Establishing - ruangan gelap, cahaya monitor satu-satunya.' },
        { number: 'Shot 1B', type: 'Close Up (CU)', camera: 'Sony FX3', lens: '50mm f/1.4', location: 'Apartemen Set', description: 'CU wajah Rian, pantulan monitor di matanya.' },
      ]},
      { title: 'EXT. TAMAN KOTA - PAGI', pages: [[
        { type: 'SCENE_HEADING', content: 'EXT. TAMAN KOTA - PAGI' },
        { type: 'ACTION', content: 'Matahari pagi menyinari taman yang sepi. Embun menetes dari daun.' },
        { type: 'ACTION', content: 'Rian duduk di bangku taman, dua cangkir kopi. Dia gelisah memeriksa jam.' },
        { type: 'ACTION', content: 'NADIA (24), rambut dikuncir, jaket denim, berjalan mendekat. Langkahnya ragu.' },
        { type: 'CHARACTER', content: 'NADIA' },
        { type: 'DIALOGUE', content: 'Aku hampir tidak datang.' },
        { type: 'CHARACTER', content: 'RIAN' },
        { type: 'PARENTHETICAL', content: '(berdiri, gugup)' },
        { type: 'DIALOGUE', content: 'Tapi kamu datang. Itu yang penting.' },
      ]], shots: [
        { number: 'Shot 2A', type: 'Establishing Shot', camera: 'Sony FX3', lens: '16mm f/1.4', location: 'Taman Kota', description: 'Wide establishing taman pagi, atmosfer tenang.' },
      ]},
      { title: 'INT. RUANG TAMU - MALAM (FLASHBACK)', pages: [[
        { type: 'SCENE_HEADING', content: 'INT. RUANG TAMU APARTEMEN - MALAM (FLASHBACK)' },
        { type: 'ACTION', content: 'Ruangan sama tapi bersih dan terang. Lilin di meja makan. Dua piring pasta. Jazz mengalun.' },
        { type: 'CHARACTER', content: 'NADIA' },
        { type: 'PARENTHETICAL', content: '(tertawa)' },
        { type: 'DIALOGUE', content: 'Kamu serius mau jadi jurnalis investigasi? Yang gajinya setengah dari software engineer?' },
        { type: 'CHARACTER', content: 'RIAN' },
        { type: 'DIALOGUE', content: 'Ada hal-hal yang lebih penting dari gaji, Nad.' },
        { type: 'TRANSITION', content: 'SMASH CUT TO:' },
      ]], shots: [] },
    ]
  },
  {
    id: 'commercial', icon: 'fa-bullhorn',
    name: { id: 'Iklan / Commercial', en: 'Commercial / Ad' },
    desc: { id: 'Template iklan produk 30-60 detik', en: '30-60 second product ad' },
    genre: 'Commercial', format: 'Commercial (16:9)', category: 'film',
    scenes: [
      { title: 'INT. DAPUR MODERN - PAGI', pages: [[
        { type: 'SCENE_HEADING', content: 'INT. DAPUR MODERN - PAGI' },
        { type: 'ACTION', content: 'Dapur minimalis putih. Cahaya golden hour dari jendela besar. TALENT (25-30), casual chic, tersenyum membuka lemari.' },
        { type: 'ACTION', content: 'Dia mengambil PRODUK dari rak — kemasan terlihat jelas. Insert shot detail kemasan.' },
        { type: 'CHARACTER', content: 'VO (NARRATOR)' },
        { type: 'DIALOGUE', content: 'Pagi yang sempurna dimulai dari pilihan yang tepat.' },
      ]], shots: [
        { number: 'Shot 1A', type: 'Wide Shot (WS)', camera: 'Sony A7S III', lens: '35mm f/1.4', location: 'Kitchen Set', description: 'Establishing dapur, golden hour dari kiri.' },
        { number: 'Shot 1B', type: 'Insert Shot', camera: 'Sony A7S III', lens: '100mm f/2.8 Macro', location: 'Kitchen Set', description: 'Macro hero shot packaging produk.' },
      ]},
      { title: 'PRODUCT MONTAGE', pages: [[
        { type: 'SCENE_HEADING', content: 'PRODUCT MONTAGE (B-ROLL SEQUENCE)' },
        { type: 'ACTION', content: '— Detail tangan membuka kemasan (slow motion 120fps)' },
        { type: 'ACTION', content: '— Pour shot / penggunaan produk (beauty shot)' },
        { type: 'ACTION', content: '— Reaksi talent (senyum puas, close up)' },
        { type: 'CHARACTER', content: 'VO (NARRATOR)' },
        { type: 'DIALOGUE', content: '[Nama Produk]. Karena kamu layak mendapatkan yang terbaik.' },
        { type: 'ACTION', content: 'SUPER: Logo Brand + Tagline + QR Code' },
        { type: 'TRANSITION', content: 'FADE TO BLACK.' },
      ]], shots: [
        { number: 'Shot 2A', type: 'Extreme Close Up (ECU)', camera: 'Sony A7S III', lens: '100mm f/2.8 Macro', location: 'Tabletop', description: 'Macro slow-mo unboxing.' },
      ]},
    ]
  },
  {
    id: 'web_series', icon: 'fa-clapperboard',
    name: { id: 'Web Series', en: 'Web Series' },
    desc: { id: 'Template episode web series 8-12 menit', en: '8-12 min web series episode' },
    genre: 'Thriller', format: 'Web Series (16:9)', category: 'film',
    scenes: [
      { title: 'TEASER - EXT. ATAP GEDUNG - MALAM', pages: [[
        { type: 'SCENE_HEADING', content: 'TEASER - EXT. ATAP GEDUNG PERKANTORAN - MALAM' },
        { type: 'ACTION', content: 'Pemandangan kota dari atap 30 lantai. Angin kencang.' },
        { type: 'ACTION', content: 'MAYA (22), rambut berkibar, berdiri di tepi memeluk amplop cokelat. Air mata mengalir, ekspresi kosong.' },
        { type: 'CHARACTER', content: 'MAYA (V.O.)' },
        { type: 'DIALOGUE', content: 'Mereka bilang kebenaran akan membebaskanmu. Tapi tidak ada yang bilang berapa harganya.' },
        { type: 'ACTION', content: 'TITLE CARD: Episode 1 — "Amplop Cokelat"' },
        { type: 'TRANSITION', content: 'SMASH CUT TO:' },
      ]], shots: [
        { number: 'T-1', type: 'Extreme Wide Shot (EWS)', camera: 'DJI Ronin 4D', lens: '24mm f/1.4', location: 'Rooftop', description: 'Drone shot wide kota malam, reveal Maya.' },
      ]},
      { title: 'INT. RUANG REDAKSI - SIANG', pages: [[
        { type: 'SCENE_HEADING', content: 'INT. RUANG REDAKSI MEDIA ONLINE - SIANG' },
        { type: 'ACTION', content: 'TITLE: "12 JAM SEBELUMNYA"' },
        { type: 'ACTION', content: 'Ruang redaksi ramai. MAYA di pojok menulis dengan earphone.' },
        { type: 'ACTION', content: 'ARMAN (35), Pemimpin Redaksi, menghampiri dengan folder.' },
        { type: 'CHARACTER', content: 'ARMAN' },
        { type: 'DIALOGUE', content: 'Maya, aku butuh kamu di ruanganku. Sekarang.' },
        { type: 'CHARACTER', content: 'MAYA' },
        { type: 'PARENTHETICAL', content: '(tanpa mengangkat kepala)' },
        { type: 'DIALOGUE', content: 'Deadline tinggal tiga jam, Mas.' },
        { type: 'CHARACTER', content: 'ARMAN' },
        { type: 'PARENTHETICAL', content: '(menjatuhkan folder)' },
        { type: 'DIALOGUE', content: 'Artikel itu ditarik. Perintah dari atas.' },
      ]], shots: [
        { number: 'S2-1', type: 'Wide Shot (WS)', camera: 'Sony FX6', lens: '24mm f/1.4', location: 'Kantor', description: 'Establishing redaksi sibuk.' },
        { number: 'S2-2', type: 'Over The Shoulder (OTS)', camera: 'Sony FX6', lens: '50mm f/1.4', location: 'Kantor', description: 'OTS Arman ke Maya, folder di-drop.' },
      ]},
    ]
  },
];
