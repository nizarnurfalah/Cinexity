/**
 * Cinexity v3.0 - Storage Service & Utilities
 * Abstraction layer for data persistence (localStorage now, Supabase later)
 */

(function() {
  const CX = window.CX;

  // ========================================
  // ID Generator
  // ========================================
  CX.id = function(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  };

  // ========================================
  // Centralized Backend API Client (MySQL / Laragon)
  // ========================================
  CX.API = {
    url: 'api.php',
    subscribers: [],
    subscribe: function(fn) {
      if (typeof fn === 'function') this.subscribers.push(fn);
    },
    notify: function(event, data) {
      this.subscribers.forEach(function(fn) {
        try { fn(event, data); } catch(e) { console.error('Listener err:', e); }
      });
    },
    post: function(action, data) {
      return fetch(this.url + '?action=' + encodeURIComponent(action), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data)
      }).then(function(r) { return r.json(); });
    }
  };

  // ========================================
  // Storage Service (Local Cache + MySQL Sync)
  // ========================================
  CX.Store = {
    _get: function(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
      catch(e) { return fallback; }
    },
    _set: function(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) { console.error('Storage error:', e); }
    },
    _del: function(key) { localStorage.removeItem(key); },

    // Sync with MySQL Database
    syncWithServer: function() {
      const self = this;
      return fetch('api.php?action=bootstrap')
        .then(function(res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function(payload) {
          if (payload.status !== 'ok' || !payload.data) {
            throw new Error(payload.message || 'Invalid server response');
          }
          const serverProjects = payload.data.projects || [];
          const serverTrash = payload.data.trash || [];
          const localProjects = self._get('cx_projects_v3', []);

          // Check if local has projects not on server yet (e.g. created on a different Chrome profile)
          const serverIds = new Set(serverProjects.map(function(p) { return p.id; }));
          const localOnly = localProjects.filter(function(p) { return !serverIds.has(p.id); });

          if (localOnly.length > 0) {
            const scenesMap = {};
            localOnly.forEach(function(p) {
              scenesMap[p.id] = self.getScenes(p.id);
            });
            return CX.API.post('sync_all', { projects: localOnly, scenes: scenesMap })
              .then(function() {
                return fetch('api.php?action=bootstrap').then(function(r) { return r.json(); });
              })
              .then(function(fresh) {
                const merged = (fresh.data && fresh.data.projects) || [];
                self._set('cx_projects_v3', merged);
                self._set('cx_trash', (fresh.data && fresh.data.trash) || serverTrash);
                localStorage.setItem('cx_has_seeded_v3', 'true');
                CX.API.notify('sync_complete', { projects: merged, count: merged.length });
                return merged;
              });
          }

          // Update local cache from MySQL
          self._set('cx_projects_v3', serverProjects);
          self._set('cx_trash', serverTrash);
          localStorage.setItem('cx_has_seeded_v3', 'true');
          CX.API.notify('sync_complete', { projects: serverProjects, count: serverProjects.length });
          return serverProjects;
        });
    },

    // Settings
    getSettings: function() { return this._get('cx_settings', { lang: 'id' }); },
    saveSettings: function(s) {
      this._set('cx_settings', s);
      CX.API.post('save_settings', s).catch(function(){});
    },

    // Projects (metadata only)
    getProjects: function() {
      const p = this._get('cx_projects_v3', null);
      if (Array.isArray(p) && p.length > 0) {
        return p;
      }

      // Check legacy migration from cx_projects
      const legacy = this._get('cx_projects', null);
      if (Array.isArray(legacy) && legacy.length > 0) {
        const migrated = legacy.map((lp, idx) => {
          const pid = lp.id ? String(lp.id) : ('proj-legacy-' + (idx + 1));
          if (lp.scenes && Array.isArray(lp.scenes) && lp.scenes.length > 0) {
            this.saveScenes(pid, lp.scenes);
          }
          return {
            id: pid,
            title: lp.title || 'Untitled Project',
            category: lp.category || 'film',
            genre: lp.genre || 'Drama',
            format: lp.format || 'Short Film (16:9)',
            status: lp.status || 'draft',
            pinned: !!lp.pinned,
            createdAt: lp.createdAt || (Date.now() - (idx * 3600000)),
            updatedAt: lp.updatedAt || Date.now(),
            cover: this.getProjectCover(lp)
          };
        });
        this.saveProjects(migrated);
        try { localStorage.setItem('cx_has_seeded_v3', 'true'); } catch(e) {}
        return migrated;
      }

      // If user has explicitly seeded and subsequently emptied everything, return empty
      if (localStorage.getItem('cx_has_seeded_v3') === 'true' && Array.isArray(p) && p.length === 0) {
        return [];
      }

      // Otherwise, auto-seed default starter projects so dashboard is never blank
      return this.seedDefaultProjects(false);
    },
    saveProjects: function(p) { this._set('cx_projects_v3', p); },

    // Default starter projects seeder
    seedDefaultProjects: function(force) {
      if (!force && localStorage.getItem('cx_has_seeded_v3') === 'true') {
        const existing = this._get('cx_projects_v3', null);
        if (Array.isArray(existing) && existing.length > 0) return existing;
      }

      // 1. Film Pendek (Contoh Lengkap)
      const p1Id = 'proj-film-pendek';
      const p1 = {
        id: p1Id,
        title: 'Film Pendek',
        category: 'film',
        genre: 'Drama',
        format: 'Short Film (16:9)',
        status: 'draft',
        pinned: true,
        createdAt: Date.now() - 3600000 * 4,
        updatedAt: Date.now() - 3600000 * 2,
        cover: {
          title: 'FILM PENDEK',
          author: 'PENULIS NASKAH',
          basedOn: '',
          draft: 'Draft 1.0 (First Draft)',
          date: new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
          contact: 'Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi',
          logline: 'Seorang jurnalis muda mempertaruhkan segalanya untuk mengungkap rahasia yang terkubur di masa lalu.',
          image: null,
        }
      };

      const p1Scenes = [
        {
          id: 'sc-101',
          projectId: p1Id,
          title: 'INT. RUANG TAMU APARTEMEN - MALAM',
          sortOrder: 0,
          pages: [[
            { id: 'b-101', type: 'SCENE_HEADING', content: 'INT. RUANG TAMU APARTEMEN - MALAM', linkedShotId: null },
            { id: 'b-102', type: 'ACTION', content: 'Ruangan gelap hanya diterangi cahaya monitor laptop. Piring kotor bertumpuk di meja. JAM DINDING menunjukkan pukul 02:15.', linkedShotId: null },
            { id: 'b-103', type: 'ACTION', content: 'RIAN (25), rambut berantakan dan mata merah, duduk membungkuk di depan laptop. Jari-jarinya berhenti mengetik.', linkedShotId: null },
            { id: 'b-104', type: 'CHARACTER', content: 'RIAN', linkedShotId: null },
            { id: 'b-105', type: 'PARENTHETICAL', content: '(menggumam)', linkedShotId: null },
            { id: 'b-106', type: 'DIALOGUE', content: 'Tiga bulan. Tiga bulan dan aku bahkan belum menemukan satu lead pun.', linkedShotId: null },
            { id: 'b-107', type: 'ACTION', content: 'Ponsel bergetar. Layar menampilkan: "NADIA - Missed Call (7)". Rian menatapnya sejenak, lalu membalikkannya.', linkedShotId: null }
          ]],
          shots: [
            {
              id: 'sh-101', number: 'Shot 1A', type: 'Wide Shot (WS)',
              camera: 'Sony FX3', lens: '24mm f/1.4', location: 'Apartemen Set',
              image: 'assets/images/shot4_silhouette.jpg',
              description: 'Establishing - ruangan gelap, cahaya monitor satu-satunya.',
              specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
              peripherals: []
            },
            {
              id: 'sh-102', number: 'Shot 1B', type: 'Close Up (CU)',
              camera: 'Sony FX3', lens: '50mm f/1.4', location: 'Apartemen Set',
              image: 'assets/images/shot1_closeup.jpg',
              description: 'CU wajah Rian, pantulan monitor di matanya.',
              specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
              peripherals: []
            }
          ]
        },
        {
          id: 'sc-102',
          projectId: p1Id,
          title: 'EXT. TAMAN KOTA - PAGI',
          sortOrder: 1,
          pages: [[
            { id: 'b-108', type: 'SCENE_HEADING', content: 'EXT. TAMAN KOTA - PAGI', linkedShotId: null },
            { id: 'b-109', type: 'ACTION', content: 'Matahari pagi menyinari taman yang sepi. Embun menetes dari daun pepohonan rindang.', linkedShotId: null },
            { id: 'b-110', type: 'ACTION', content: 'Rian duduk di bangku taman, memegang dua cangkir kopi. Dia gelisah memeriksa jam tangannya.', linkedShotId: null },
            { id: 'b-111', type: 'ACTION', content: 'NADIA (24), mengenakan jaket denim dengan tas selempang, berjalan mendekat. Langkahnya ragu.', linkedShotId: null },
            { id: 'b-112', type: 'CHARACTER', content: 'NADIA', linkedShotId: null },
            { id: 'b-113', type: 'DIALOGUE', content: 'Aku hampir tidak datang.', linkedShotId: null },
            { id: 'b-114', type: 'CHARACTER', content: 'RIAN', linkedShotId: null },
            { id: 'b-115', type: 'PARENTHETICAL', content: '(berdiri, gugup)', linkedShotId: null },
            { id: 'b-116', type: 'DIALOGUE', content: 'Tapi kamu datang. Itu yang paling penting buatku, Nad.', linkedShotId: null }
          ]],
          shots: [
            {
              id: 'sh-103', number: 'Shot 2A', type: 'Establishing Shot',
              camera: 'Sony FX3', lens: '16mm f/1.4', location: 'Taman Kota',
              image: 'assets/images/shot2_sketch.jpg',
              description: 'Wide establishing taman pagi, atmosfer tenang dengan cahaya lembut.',
              specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
              peripherals: []
            }
          ]
        },
        {
          id: 'sc-103',
          projectId: p1Id,
          title: 'INT. RUANG TAMU - MALAM (FLASHBACK)',
          sortOrder: 2,
          pages: [[
            { id: 'b-117', type: 'SCENE_HEADING', content: 'INT. RUANG TAMU APARTEMEN - MALAM (FLASHBACK)', linkedShotId: null },
            { id: 'b-118', type: 'ACTION', content: 'Ruangan sama tapi bersih dan terang. Lilin menyala di meja makan. Dua piring pasta. Musik jazz hangat mengalun.', linkedShotId: null },
            { id: 'b-119', type: 'CHARACTER', content: 'NADIA', linkedShotId: null },
            { id: 'b-120', type: 'PARENTHETICAL', content: '(tertawa lepas)', linkedShotId: null },
            { id: 'b-121', type: 'DIALOGUE', content: 'Kamu serius mau jadi jurnalis investigasi? Yang gajinya setengah dari software engineer?', linkedShotId: null },
            { id: 'b-122', type: 'CHARACTER', content: 'RIAN', linkedShotId: null },
            { id: 'b-123', type: 'DIALOGUE', content: 'Ada hal-hal yang lebih penting dari sekadar angka di rekening, Nad.', linkedShotId: null },
            { id: 'b-124', type: 'TRANSITION', content: 'SMASH CUT TO:', linkedShotId: null }
          ]],
          shots: []
        }
      ];

      // 2. film pendek nihh
      const p2Id = 'proj-film-pendek-nihh';
      const p2 = {
        id: p2Id,
        title: 'film pendek nihh',
        category: 'film',
        genre: 'Drama',
        format: 'Short Film (16:9)',
        status: 'draft',
        pinned: false,
        createdAt: Date.now() - 3600000 * 5,
        updatedAt: Date.now() - 3600000 * 3,
        cover: {
          title: 'FILM PENDEK NIHH',
          author: 'NIZAR NURFALAH',
          basedOn: '',
          draft: 'Draft 1.0 (First Draft)',
          date: new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
          contact: 'Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi',
          logline: 'Sebuah eksplorasi visual tentang pertemuan tak terduga di sudut kota Bandung.',
          image: null,
        }
      };

      const p2Scenes = [
        {
          id: 'sc-201',
          projectId: p2Id,
          title: 'EXT. SUDUT JALAN KOTA - SORE',
          sortOrder: 0,
          pages: [[
            { id: 'b-201', type: 'SCENE_HEADING', content: 'EXT. SUDUT JALAN KOTA - SORE', linkedShotId: null },
            { id: 'b-202', type: 'ACTION', content: 'Langit sore keemasan memayungi trotoar yang mulai ramai orang pulang kerja.', linkedShotId: null },
            { id: 'b-203', type: 'CHARACTER', content: 'DIMAS', linkedShotId: null },
            { id: 'b-204', type: 'DIALOGUE', content: 'Kadang kita cuma butuh berhenti sebentar buat ngeliat apa yang udah kita lewati.', linkedShotId: null }
          ]],
          shots: [
            {
              id: 'sh-201', number: 'Shot 1A', type: 'Medium Shot (MS)',
              camera: 'Sony FX3', lens: '35mm f/1.4', location: 'Trotoar Kota',
              image: 'assets/images/shot1_closeup.jpg',
              description: 'Dimas bersandar di tiang lampu, memandangi hiruk pikuk kota.',
              specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '5600K' },
              peripherals: []
            }
          ]
        },
        {
          id: 'sc-202',
          projectId: p2Id,
          title: 'INT. KEDAI KOPI TUA - MALAM',
          sortOrder: 1,
          pages: [[
            { id: 'b-205', type: 'SCENE_HEADING', content: 'INT. KEDAI KOPI TUA - MALAM', linkedShotId: null },
            { id: 'b-206', type: 'ACTION', content: 'Aroma kopi robusta pekat memenuhi ruangan berdinding kayu tua.', linkedShotId: null }
          ]],
          shots: []
        }
      ];

      // 3. nizar
      const p3Id = 'proj-nizar-project';
      const p3 = {
        id: p3Id,
        title: 'nizar',
        category: 'film',
        genre: 'Drama',
        format: 'Short Film (16:9)',
        status: 'draft',
        pinned: false,
        createdAt: Date.now() - 3600000 * 6,
        updatedAt: Date.now() - 3600000 * 4,
        cover: {
          title: 'NIZAR',
          author: 'NIZAR NURFALAH',
          basedOn: '',
          draft: 'Director\'s Cut v1.0',
          date: new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
          contact: 'Rumah Produksi Cinexity\nnizar@cinexity.com\nHak Cipta Dilindungi',
          logline: 'Perjalanan kreatif sutradara muda menyatukan visi artistik dalam sinema kontemporer.',
          image: null,
        }
      };

      const p3Scenes = [
        {
          id: 'sc-301',
          projectId: p3Id,
          title: 'INT. STUDIO EDITING - MALAM',
          sortOrder: 0,
          pages: [[
            { id: 'b-301', type: 'SCENE_HEADING', content: 'INT. STUDIO EDITING - MALAM', linkedShotId: null },
            { id: 'b-302', type: 'ACTION', content: 'Timeline video berputar di layar preview. Gelombang audio bergerak harmonis.', linkedShotId: null },
            { id: 'b-303', type: 'CHARACTER', content: 'NIZAR', linkedShotId: null },
            { id: 'b-304', type: 'DIALOGUE', content: 'Potongan adegan ini harus tepat jatuh di ketukan bass kedua.', linkedShotId: null }
          ]],
          shots: [
            {
              id: 'sh-301', number: 'Shot 1A', type: 'Close Up (CU)',
              camera: 'Sony FX3', lens: '50mm f/1.4', location: 'Studio Editing',
              image: 'assets/images/shot4_silhouette.jpg',
              description: 'Tangan menggerakkan mouse dan shortcut keyboard mekanikal.',
              specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
              peripherals: []
            }
          ]
        },
        {
          id: 'sc-302',
          projectId: p3Id,
          title: 'EXT. ROOFTOP GEDUNG - SUBUH',
          sortOrder: 1,
          pages: [[
            { id: 'b-305', type: 'SCENE_HEADING', content: 'EXT. ROOFTOP GEDUNG - SUBUH', linkedShotId: null },
            { id: 'b-306', type: 'ACTION', content: 'Gradasi langit biru tua perlahan tersapu jingga hangat mentari pagi.', linkedShotId: null }
          ]],
          shots: []
        },
        {
          id: 'sc-303',
          projectId: p3Id,
          title: 'INT. AUDITORIUM BIOSKOP - SIANG',
          sortOrder: 2,
          pages: [[
            { id: 'b-307', type: 'SCENE_HEADING', content: 'INT. AUDITORIUM BIOSKOP - SIANG', linkedShotId: null },
            { id: 'b-308', type: 'ACTION', content: 'Layar bioskop raksasa menyala. Tepuk tangan penonton bergemuruh memenuhi ruangan.', linkedShotId: null }
          ]],
          shots: []
        }
      ];

      const all = [p2, p1, p3]; // "film pendek nihh", "Film Pendek", "nizar"
      this.saveProjects(all);
      this.saveScenes(p1Id, p1Scenes);
      this.saveScenes(p2Id, p2Scenes);
      this.saveScenes(p3Id, p3Scenes);
      try { localStorage.setItem('cx_has_seeded_v3', 'true'); } catch(e) {}
      return all;
    },

    // Scenes per project (contains pages + shots)
    getScenes: function(projId) {
      const local = this._get('cx_scenes_' + projId, null);
      if (local && Array.isArray(local) && local.length > 0) {
        return local;
      }
      // Trigger background sync from MySQL if not found locally
      fetch('api.php?action=get_scenes&project_id=' + encodeURIComponent(projId))
        .then(function(r) { return r.json(); })
        .then(function(res) {
          if (res.status === 'ok' && Array.isArray(res.data) && res.data.length > 0) {
            CX.Store._set('cx_scenes_' + projId, res.data);
            CX.API.notify('scenes_loaded_' + projId, res.data);
          }
        }).catch(function(){});
      return local || [];
    },

    _sceneTimers: {},
    saveScenes: function(projId, scenes) {
      this._set('cx_scenes_' + projId, scenes);
      // Debounced push to MySQL (400ms)
      if (this._sceneTimers[projId]) clearTimeout(this._sceneTimers[projId]);
      this._sceneTimers[projId] = setTimeout(function() {
        CX.API.post('save_scenes', { project_id: projId, scenes: scenes }).catch(function(e){
          console.warn('MySQL save_scenes background sync failed:', e);
        });
      }, 400);
    },

    // Camera logs per project
    getLogs: function(projId) { return this._get('cx_logs_' + projId, []); },
    saveLogs: function(projId, logs) { this._set('cx_logs_' + projId, logs); },

    // Trash
    getTrash: function() { return this._get('cx_trash', []); },
    saveTrash: function(t) { this._set('cx_trash', t); },

    // Project Deletions & Restorations (with MySQL sync)
    deleteProjectData: function(projId) {
      this._del('cx_scenes_' + projId);
      this._del('cx_logs_' + projId);
      CX.API.post('permanent_delete', { project_id: projId }).catch(function(){});
    },

    deleteProject: function(projId) {
      CX.API.post('delete_project', { project_id: projId }).catch(function(){});
    },

    restoreProject: function(projId) {
      CX.API.post('restore_project', { project_id: projId }).catch(function(){});
    },

    permanentDelete: function(projId) {
      this.deleteProjectData(projId);
    },

    // Get or initialize project cover page
    getProjectCover: function(project) {
      if (!project) return null;
      if (project.cover) return project.cover;
      return {
        title: (project.title || 'UNTITLED').toUpperCase(),
        author: 'PENULIS NASKAH',
        basedOn: '',
        draft: 'Draft 1.0 (First Draft)',
        date: new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
        contact: 'Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi',
        logline: '',
        image: null,
      };
    },

    // Create project from template
    createProjectFromTemplate: function(templateId, title) {
      const tmpl = CX.TEMPLATES.find(t => t.id === templateId);
      const projId = CX.id('proj');
      const now = Date.now();
      const projTitle = title || (tmpl ? tmpl.name.id : 'Untitled');

      const project = {
        id: projId, title: projTitle,
        category: tmpl ? tmpl.category : 'film',
        genre: tmpl ? tmpl.genre : 'Drama',
        format: tmpl ? tmpl.format : 'Short Film (16:9)',
        status: 'draft', pinned: false,
        createdAt: now, updatedAt: now,
        cover: {
          title: projTitle.toUpperCase(),
          author: 'PENULIS NASKAH',
          basedOn: '',
          draft: 'Draft 1.0 (First Draft)',
          date: new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }),
          contact: 'Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi',
          logline: tmpl ? (tmpl.desc?.id || '') : '',
          image: null,
        }
      };

      let scenes = [];
      if (tmpl && tmpl.scenes) {
        scenes = tmpl.scenes.map(function(s, i) {
          return {
            id: CX.id('scene'),
            projectId: projId,
            title: s.title || ('Scene ' + (i + 1)),
            sortOrder: i,
            pages: s.pages.map(function(page) {
              return page.map(function(b) {
                return { id: CX.id('b'), type: b.type, content: b.content || '', linkedShotId: null };
              });
            }),
            shots: (s.shots || []).map(function(sh) {
              return {
                id: CX.id('shot'), number: sh.number, type: sh.type,
                camera: sh.camera, lens: sh.lens, location: sh.location || '',
                image: null, description: sh.description || '',
                specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
                peripherals: [],
              };
            }),
          };
        });
      } else {
        scenes = [{
          id: CX.id('scene'), projectId: projId,
          title: 'Scene 1', sortOrder: 0,
          pages: [[{ id: CX.id('b'), type: 'SCENE_HEADING', content: '', linkedShotId: null }]],
          shots: [],
        }];
      }

      // Save locally
      const projects = this.getProjects();
      projects.unshift(project);
      this.saveProjects(projects);
      this.saveScenes(projId, scenes);
      this.saveLogs(projId, []);

      // Background sync to MySQL database
      CX.API.post('save_project', Object.assign({}, project, { scenes: scenes })).catch(function(e) {
        console.warn('MySQL save_project failed:', e);
      });

      return project;
    },
  };

  // ========================================
  // Utilities
  // ========================================
  CX.util = {
    words: function(text) {
      if (!text || !text.trim()) return 0;
      return text.trim().split(/\s+/).length;
    },
    timeAgo: function(ts, lang) {
      if (!ts) return '';
      var diff = Date.now() - ts;
      if (lang === 'en') {
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
        if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
        if (diff < 604800000) return Math.floor(diff / 86400000) + 'd ago';
        return new Date(ts).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
      }
      if (diff < 60000) return 'Baru saja';
      if (diff < 3600000) return Math.floor(diff / 60000) + ' menit lalu';
      if (diff < 86400000) return Math.floor(diff / 3600000) + ' jam lalu';
      if (diff < 604800000) return Math.floor(diff / 86400000) + ' hari lalu';
      return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    },
    characters: function(scenes) {
      var chars = {};
      (scenes || []).forEach(function(sc) {
        (sc.pages || []).forEach(function(pg) {
          pg.forEach(function(b) {
            if (b.type === 'CHARACTER' && b.content.trim()) {
              var name = b.content.trim().replace(/\s*\(.*?\)\s*$/, '').toUpperCase();
              chars[name] = (chars[name] || 0) + 1;
            }
          });
        });
      });
      return Object.keys(chars).sort().map(function(n) { return { name: n, count: chars[n] }; });
    },
    locations: function(scenes) {
      var locs = new Set();
      (scenes || []).forEach(function(sc) {
        (sc.pages || []).forEach(function(pg) {
          pg.forEach(function(b) {
            if (b.type === 'SCENE_HEADING' && b.content.trim()) locs.add(b.content.trim());
          });
        });
      });
      return Array.from(locs);
    },
    totalWords: function(scenes) {
      var count = 0;
      (scenes || []).forEach(function(sc) {
        (sc.pages || []).forEach(function(pg) {
          pg.forEach(function(b) { count += CX.util.words(b.content); });
        });
      });
      return count;
    },
    totalPages: function(scenes) {
      var count = 0;
      (scenes || []).forEach(function(sc) { count += (sc.pages || []).length; });
      return count;
    },
    totalShots: function(scenes) {
      var count = 0;
      (scenes || []).forEach(function(sc) { count += (sc.shots || []).length; });
      return count;
    },
  };
})();
