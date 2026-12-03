/**
 * Cinexity v3.0 — Main React Application
 * Hash Router + Dashboard + Workspace (Script + Storyboard Grouped by Scene)
 */
const { useState, useEffect, useRef, useCallback, useMemo } = React;
const T = CX.T, EL = CX.ELEMENTS, Store = CX.Store;

// ===== Translation Hook =====
function useT() {
  const [lang, setLang] = useState(() => Store.getSettings().lang || 'id');
  const t = useCallback((path) => {
    const keys = path.split('.');
    let obj = T[lang];
    for (const k of keys) { obj = obj?.[k]; }
    return obj || path;
  }, [lang]);
  const switchLang = useCallback(() => {
    const next = lang === 'id' ? 'en' : 'id';
    setLang(next);
    Store.saveSettings({ ...Store.getSettings(), lang: next });
  }, [lang]);
  return { t, lang, switchLang };
}

// ===== Hash Router Hook =====
function useRouter() {
  const [route, setRoute] = useState(() => window.location.hash || '#/');
  useEffect(() => {
    const handler = () => setRoute(window.location.hash || '#/');
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  const navigate = useCallback((hash) => { window.location.hash = hash; }, []);
  const params = useMemo(() => {
    const parts = route.replace('#/', '').split('/');
    return { view: parts[0] || 'dashboard', projectId: parts[1] || null };
  }, [route]);
  return { route, navigate, params };
}

// ===== TIMECODE =====
function useTimecode() {
  const [tc, setTc] = useState('00:00:00:00');
  useEffect(() => {
    const iv = setInterval(() => {
      const n = new Date();
      setTc(
        String(n.getHours()).padStart(2,'0') + ':' +
        String(n.getMinutes()).padStart(2,'0') + ':' +
        String(n.getSeconds()).padStart(2,'0') + ':' +
        String(Math.floor(n.getMilliseconds()/1000*24)).padStart(2,'0')
      );
    }, 42);
    return () => clearInterval(iv);
  }, []);
  return tc;
}

// ========================================================================
// MODAL COMPONENT
// ========================================================================
function Modal({ open, onClose, title, width, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal-content ${width || 'w-[480px]'} max-w-[95vw]`} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#25252f]">
          <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200 transition-colors">
            <i className="fas fa-times text-xs"></i>
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ========================================================================
// ROOT APP
// ========================================================================
function CinexityApp() {
  const { t, lang, switchLang } = useT();
  const { navigate, params } = useRouter();
  const timecode = useTimecode();

  // ===== GLOBAL STATE =====
  const [projects, setProjects] = useState(() => Store.getProjects());
  const [trash, setTrash] = useState(() => Store.getTrash());
  const [syncStatus, setSyncStatus] = useState('syncing');

  // Initial Sync with MySQL Database
  useEffect(() => {
    CX.API.subscribe((event, data) => {
      if (event === 'sync_complete') {
        setProjects(Store.getProjects());
        setTrash(Store.getTrash());
        setSyncStatus('synced');
      }
    });

    Store.syncWithServer()
      .then(merged => {
        setProjects(Store.getProjects());
        setTrash(Store.getTrash());
        setSyncStatus('synced');
      })
      .catch(err => {
        console.warn('Backend sync failed, using local fallback:', err);
        setSyncStatus('offline');
      });
  }, []);

  // Persist projects + trash locally
  useEffect(() => { Store.saveProjects(projects); }, [projects]);
  useEffect(() => { Store.saveTrash(trash); }, [trash]);

  // ===== PROJECT CRUD =====
  const createProject = useCallback((templateId, title) => {
    const proj = Store.createProjectFromTemplate(templateId, title);
    setProjects(Store.getProjects());
    navigate('#/workspace/' + proj.id);
  }, [navigate]);

  const deleteProject = useCallback((projId) => {
    setProjects(prevProjects => {
      const proj = prevProjects.find(p => p.id === projId);
      if (!proj) return prevProjects;
      const nextProjects = prevProjects.filter(p => p.id !== projId);
      Store.saveProjects(nextProjects);

      setTrash(prevTrash => {
        const nextTrash = [{ ...proj, deletedAt: Date.now() }, ...prevTrash.filter(p => p.id !== projId)];
        Store.saveTrash(nextTrash);
        return nextTrash;
      });

      Store.deleteProject(projId);
      return nextProjects;
    });
  }, []);

  const restoreProject = useCallback((projId) => {
    setTrash(prevTrash => {
      const proj = prevTrash.find(p => p.id === projId);
      if (!proj) return prevTrash;
      const nextTrash = prevTrash.filter(p => p.id !== projId);
      Store.saveTrash(nextTrash);

      setProjects(prevProjects => {
        const restored = { ...proj };
        delete restored.deletedAt;
        const nextProjects = [restored, ...prevProjects.filter(p => p.id !== projId)];
        Store.saveProjects(nextProjects);
        return nextProjects;
      });

      Store.restoreProject(projId);
      return nextTrash;
    });
  }, []);

  const permanentDelete = useCallback((projId) => {
    setTrash(prevTrash => {
      const nextTrash = prevTrash.filter(p => p.id !== projId);
      Store.saveTrash(nextTrash);
      return nextTrash;
    });
    Store.permanentDelete(projId);
  }, []);

  const duplicateProject = useCallback((projId) => {
    const orig = projects.find(p => p.id === projId);
    if (!orig) return;
    const newId = CX.id('proj');
    const now = Date.now();
    const dup = { ...orig, id: newId, title: orig.title + ' (Copy)', createdAt: now, updatedAt: now };
    // Copy scenes
    const origScenes = Store.getScenes(projId);
    const newScenes = origScenes.map(s => ({
      ...s, id: CX.id('scene'), projectId: newId,
      pages: s.pages.map(pg => pg.map(b => ({ ...b, id: CX.id('b') }))),
      shots: s.shots.map(sh => ({ ...sh, id: CX.id('shot') })),
    }));
    Store.saveScenes(newId, newScenes);
    Store.saveLogs(newId, []);
    setProjects(prev => [dup, ...prev]);
  }, [projects]);

  const renameProject = useCallback((projId, newTitle) => {
    setProjects(prev => prev.map(p => p.id === projId ? { ...p, title: newTitle, updatedAt: Date.now() } : p));
  }, []);

  const togglePin = useCallback((projId) => {
    setProjects(prev => prev.map(p => p.id === projId ? { ...p, pinned: !p.pinned } : p));
  }, []);

  // ===== ROUTING =====
  if (params.view === 'workspace' && params.projectId) {
    const proj = projects.find(p => p.id === params.projectId);
    if (!proj) { navigate('#/dashboard'); return null; }
    return (
      <WorkspacePage
        project={proj} projects={projects} t={t} lang={lang} switchLang={switchLang}
        navigate={navigate} timecode={timecode}
        onRename={renameProject} onDelete={deleteProject}
        onUpdateProject={(id, updates) => {
          setProjects(prev => prev.map(p => p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p));
        }}
      />
    );
  }

  return (
    <DashboardPage
      projects={projects} trash={trash} t={t} lang={lang} switchLang={switchLang}
      navigate={navigate}
      syncStatus={syncStatus}
      onSync={() => {
        setSyncStatus('syncing');
        Store.syncWithServer().then(() => {
          setProjects(Store.getProjects());
          setTrash(Store.getTrash());
          setSyncStatus('synced');
        }).catch(() => setSyncStatus('offline'));
      }}
      onCreate={createProject} onDelete={deleteProject} onDuplicate={duplicateProject}
      onRename={renameProject} onTogglePin={togglePin}
      onRestore={restoreProject} onPermanentDelete={permanentDelete}
    />
  );
}

// ========================================================================
// DASHBOARD PAGE
// ========================================================================
function DashboardPage(props) {
  const {
    projects = [], trash = [], t, lang, switchLang, navigate,
    syncStatus = 'synced', onSync,
    onCreate, onDelete, onDuplicate, onRename, onTogglePin, onRestore, onPermanentDelete
  } = props;
  const [showNewModal, setShowNewModal] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [projectToPermanentDelete, setProjectToPermanentDelete] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [newTemplate, setNewTemplate] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameVal, setRenameVal] = useState('');
  const [contextMenu, setContextMenu] = useState(null);
  const [filter, setFilter] = useState('all');

  const sortedProjects = useMemo(() => {
    let list = [...projects];
    if (filter === 'film') list = list.filter(p => p.category === 'film');
    else if (filter === 'content') list = list.filter(p => p.category !== 'film');
    const pinned = list.filter(p => p.pinned).sort((a,b) => b.updatedAt - a.updatedAt);
    const rest = list.filter(p => !p.pinned).sort((a,b) => b.updatedAt - a.updatedAt);
    return [...pinned, ...rest];
  }, [projects, filter]);

  const stats = useMemo(() => {
    let pages = 0, shots = 0, scenes = 0;
    projects.forEach(p => {
      const sc = Store.getScenes(p.id);
      scenes += sc.length;
      pages += CX.util.totalPages(sc);
      shots += CX.util.totalShots(sc);
    });
    return { projects: projects.length, pages, shots, scenes };
  }, [projects]);

  const handleCreate = () => {
    if (!newTitle.trim() && !newTemplate) return;
    onCreate(newTemplate || null, newTitle.trim() || (newTemplate ? CX.TEMPLATES.find(t=>t.id===newTemplate)?.name[lang] : 'Untitled'));
    setShowNewModal(false); setNewTitle(''); setNewTemplate(null);
  };

  return (
    <div className="flex h-screen w-screen bg-[#09090b] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] bg-[#0f0f12] border-r border-[#1c1c24] flex flex-col flex-shrink-0">
        <div className="h-14 border-b border-[#1c1c24] flex items-center px-4 bg-[#0b0b0e]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#18182a] border border-[#2a2a3a] flex items-center justify-center font-mono font-bold text-[10px] text-zinc-100">CX</div>
            <div className="font-semibold text-sm text-zinc-100 tracking-tight flex items-center gap-1.5">
              Cinexity
              <span className="text-[9px] font-mono text-zinc-500 bg-zinc-800/60 px-1.5 py-0.5 rounded">PRO</span>
            </div>
          </div>
        </div>

        <div className="flex-1 p-3 space-y-1 overflow-y-auto">
          <button onClick={() => setFilter('all')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors ${filter === 'all' ? 'bg-[#18182a] text-zinc-100 border border-[#2a2a3a]' : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15151e]'}`}>
            <i className="fas fa-th-large text-xs w-4 text-center"></i>{t('dash.allProjects')}
            <span className="ml-auto text-[10px] font-mono text-zinc-500">{projects.length}</span>
          </button>
          <button onClick={() => setFilter('film')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors ${filter === 'film' ? 'bg-[#18182a] text-zinc-100 border border-[#2a2a3a]' : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15151e]'}`}>
            <i className="fas fa-film text-xs w-4 text-center"></i>{t('dash.film')}
          </button>
          <button onClick={() => setFilter('content')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors ${filter === 'content' ? 'bg-[#18182a] text-zinc-100 border border-[#2a2a3a]' : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#15151e]'}`}>
            <i className="fas fa-video text-xs w-4 text-center"></i>{t('dash.content')}
          </button>

          <div className="h-px bg-[#1c1c24] my-3"></div>

          <button onClick={() => setShowTrash(true)}
            className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 text-zinc-500 hover:text-zinc-300 hover:bg-[#15151e] transition-colors">
            <i className="fas fa-trash text-xs w-4 text-center"></i>{t('dash.trash')}
            {trash.length > 0 && <span className="ml-auto text-[10px] font-mono bg-rose-500/20 text-rose-400 px-1.5 rounded">{trash.length}</span>}
          </button>
        </div>

        {/* Language Toggle */}
        <div className="p-3 border-t border-[#1c1c24] bg-[#0b0b0e]">
          <button onClick={switchLang}
            className="w-full py-1.5 px-3 rounded-lg bg-[#15151e] hover:bg-[#1a1a28] text-zinc-400 hover:text-zinc-200 text-[11px] font-mono flex items-center justify-center gap-2 border border-[#25252f] transition-colors">
            <i className="fas fa-globe text-[10px]"></i>
            {lang === 'id' ? '🇮🇩 Indonesia → 🇬🇧 EN' : '🇬🇧 English → 🇮🇩 ID'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-[#09090b] p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">{t('dash.title')}</h1>
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono tracking-tight border ${
                syncStatus === 'synced'
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                  : syncStatus === 'syncing'
                  ? 'bg-amber-500/10 border-amber-500/25 text-amber-400'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-400'
              }`} title={lang === 'id' ? 'Tersinkron otomatis dengan Database MySQL Laragon (Port 3306)' : 'Synced with MySQL Database'}>
                <span className={`w-1.5 h-1.5 rounded-full ${syncStatus === 'synced' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}></span>
                <span>{syncStatus === 'synced' ? 'MySQL Synced' : syncStatus === 'syncing' ? 'Menyinkronkan...' : 'Offline (Local)'}</span>
              </div>
            </div>
            <p className="text-xs text-zinc-500 mt-1">{t('dash.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onSync}
              className="px-3 py-2 rounded-lg bg-[#15151e] hover:bg-[#1f1f2e] text-zinc-300 text-xs font-medium border border-[#25252f] flex items-center gap-1.5 transition-all"
              title={lang === 'id' ? 'Sinkronkan ulang data dengan database MySQL Laragon' : 'Re-sync with MySQL Database'}>
              <i className={`fas fa-arrows-rotate text-xs ${syncStatus === 'syncing' ? 'fa-spin text-amber-400' : 'text-emerald-400'}`}></i>
              <span>Sync</span>
            </button>
            <button onClick={() => setShowNewModal(true)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/20 flex items-center gap-2 transition-all">
              <i className="fas fa-plus text-xs"></i>{t('dash.newProject')}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3 mb-8">
          {[
            { label: t('dash.totalProjects'), val: stats.projects, icon: 'fa-folder', color: 'text-blue-400' },
            { label: t('dash.totalScenes'), val: stats.scenes, icon: 'fa-clapperboard', color: 'text-emerald-400' },
            { label: t('dash.totalPages'), val: stats.pages, icon: 'fa-file-lines', color: 'text-amber-400' },
            { label: t('dash.totalShots'), val: stats.shots, icon: 'fa-camera', color: 'text-rose-400' },
          ].map((s,i) => (
            <div key={i} className="bg-[#0f0f12] border border-[#1c1c24] rounded-xl p-4 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg bg-[#15151e] flex items-center justify-center ${s.color}`}>
                <i className={`fas ${s.icon} text-sm`}></i>
              </div>
              <div>
                <div className="text-xl font-bold text-zinc-100">{s.val}</div>
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Project Grid */}
        {sortedProjects.length === 0 ? (
          <div className="text-center py-20">
            <i className="fas fa-film text-4xl text-zinc-700 mb-4"></i>
            <p className="text-zinc-400 text-sm mb-1">{t('dash.noProjects')}</p>
            <p className="text-zinc-600 text-xs mb-5">{lang === 'id' ? 'Buat proyek baru dari awal atau muat 3 proyek contoh lengkap dengan naskah & storyboard' : 'Create a fresh project or load the 3 starter sample projects complete with script & storyboard'}</p>
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => setShowNewModal(true)}
                className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2">
                <i className="fas fa-plus"></i>{t('dash.newProject')}
              </button>
              <button onClick={() => {
                const seeded = Store.seedDefaultProjects(true);
                setProjects(seeded);
              }}
                className="px-4 py-2.5 rounded-lg bg-[#18182a] hover:bg-[#222235] text-zinc-200 text-xs font-medium border border-[#2a2a3a] hover:border-indigo-500/40 transition-all flex items-center gap-2">
                <i className="fas fa-rotate-right text-indigo-400"></i>{lang === 'id' ? 'Muat Proyek Bawaan (3 Proyek)' : 'Load Starter Projects'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {sortedProjects.map(proj => {
              const sc = Store.getScenes(proj.id);
              const sceneCount = sc.length;
              const pageCount = CX.util.totalPages(sc);
              const shotCount = CX.util.totalShots(sc);
              return (
                <div key={proj.id} className="project-card p-5 flex flex-col group"
                  onClick={() => navigate('#/workspace/' + proj.id)}
                  onContextMenu={(e) => { e.preventDefault(); setContextMenu({ id: proj.id, x: e.clientX, y: e.clientY }); }}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {proj.pinned && <i className="fas fa-thumbtack text-[10px] text-amber-400"></i>}
                      <span className="text-[10px] font-mono bg-[#18182a] text-zinc-400 px-2 py-0.5 rounded border border-[#25252f]">{proj.genre}</span>
                    </div>
                    {/* Action buttons on card: Delete + Menu */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectToDelete(proj);
                        }}
                        className="w-7 h-7 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center text-xs transition-colors"
                        title={lang === 'id' ? 'Hapus Proyek' : 'Delete Project'}>
                        <i className="fas fa-trash"></i>
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); setContextMenu({ id: proj.id, x: e.clientX, y: e.clientY }); }}
                        className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-[#1a1a24] flex items-center justify-center text-xs transition-colors"
                        title="Menu">
                        <i className="fas fa-ellipsis-v"></i>
                      </button>
                    </div>
                  </div>

                  {renamingId === proj.id ? (
                    <input autoFocus value={renameVal}
                      onChange={e => setRenameVal(e.target.value)}
                      onBlur={() => { if(renameVal.trim()) onRename(proj.id, renameVal.trim()); setRenamingId(null); }}
                      onKeyDown={e => { if(e.key==='Enter') { if(renameVal.trim()) onRename(proj.id, renameVal.trim()); setRenamingId(null); } if(e.key==='Escape') setRenamingId(null); }}
                      onClick={e => e.stopPropagation()}
                      className="bg-[#15151e] border border-[#38384a] rounded px-2 py-1 text-sm text-zinc-100 font-bold outline-none mb-1" />
                  ) : (
                    <h3 className="font-bold text-base text-zinc-100 group-hover:text-white transition-colors mb-1 truncate">{proj.title}</h3>
                  )}
                  <p className="text-[11px] text-zinc-500">{proj.format}</p>

                  <div className="mt-auto pt-4 border-t border-[#1c1c24] flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-3 text-zinc-500 font-mono">
                      <span><i className="fas fa-clapperboard mr-1"></i>{sceneCount}</span>
                      <span><i className="fas fa-file-lines mr-1"></i>{pageCount}</span>
                      <span><i className="fas fa-camera mr-1"></i>{shotCount}</span>
                    </div>
                    <span className="text-zinc-500">{CX.util.timeAgo(proj.updatedAt, lang)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Context Menu */}
        {contextMenu && (
          <div className="fixed inset-0 z-50" onClick={() => setContextMenu(null)}>
            <div className="absolute bg-[#131318] border border-[#25252f] rounded-lg py-1 shadow-2xl w-44 text-xs animate-scale-in"
              style={{ left: contextMenu.x, top: contextMenu.y }}>
              {[
                { icon: 'fa-arrow-up-right-from-square', label: t('proj.open'), action: () => navigate('#/workspace/' + contextMenu.id) },
                { icon: 'fa-pen', label: t('proj.rename'), action: () => { const p = projects.find(x=>x.id===contextMenu.id); setRenamingId(contextMenu.id); setRenameVal(p?.title||''); }},
                { icon: 'fa-copy', label: t('proj.duplicate'), action: () => onDuplicate(contextMenu.id) },
                { icon: 'fa-thumbtack', label: t('proj.pin'), action: () => onTogglePin(contextMenu.id) },
                null,
                { icon: 'fa-trash', label: t('proj.del'), action: () => { const p = projects.find(x => x.id === contextMenu.id); if (p) setProjectToDelete(p); }, danger: true },
              ].map((item, i) => item === null ? (
                <div key={i} className="h-px bg-[#25252f] my-1"></div>
              ) : (
                <button key={i} onClick={(e) => { e.stopPropagation(); item.action(); setContextMenu(null); }}
                  className={`w-full text-left px-3 py-1.5 flex items-center gap-2 transition-colors ${item.danger ? 'text-rose-400 hover:bg-rose-500/10' : 'text-zinc-300 hover:bg-[#1a1a24]'}`}>
                  <i className={`fas ${item.icon} text-[10px] w-4 text-center`}></i>{item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* New Project Modal */}
      <Modal open={showNewModal} onClose={() => setShowNewModal(false)} title={t('proj.create')} width="w-[520px]">
        <div className="space-y-4">
          <div>
            <label className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono mb-1.5 block">{t('proj.title')}</label>
            <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="My Film Project"
              onKeyDown={e => { if(e.key === 'Enter') handleCreate(); }}
              className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#38384a] transition-colors" />
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 uppercase tracking-wider font-mono mb-2 block">{t('proj.useTemplate')}</label>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setNewTemplate(null)}
                className={`p-3 rounded-lg border text-left transition-all ${!newTemplate ? 'border-blue-500/50 bg-blue-500/5' : 'border-[#25252f] hover:border-[#38384a]'}`}>
                <i className="fas fa-file text-zinc-400 text-sm mb-1"></i>
                <div className="text-xs font-semibold text-zinc-200">{t('proj.blank')}</div>
              </button>
              {CX.TEMPLATES.map(tmpl => (
                <button key={tmpl.id} onClick={() => setNewTemplate(tmpl.id)}
                  className={`p-3 rounded-lg border text-left transition-all ${newTemplate === tmpl.id ? 'border-blue-500/50 bg-blue-500/5' : 'border-[#25252f] hover:border-[#38384a]'}`}>
                  <i className={`fas ${tmpl.icon} text-zinc-400 text-sm mb-1`}></i>
                  <div className="text-xs font-semibold text-zinc-200">{tmpl.name[lang]}</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">{tmpl.desc[lang]}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowNewModal(false)} className="px-4 py-2 text-xs text-zinc-400 hover:text-zinc-200">{t('common.cancel')}</button>
            <button onClick={handleCreate}
              className="px-5 py-2 rounded-lg bg-[#222235] hover:bg-[#2a2a40] text-zinc-100 text-xs font-semibold border border-[#3a3a4e] transition-colors">
              <i className="fas fa-plus mr-1.5"></i>{t('proj.create')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={!!projectToDelete} onClose={() => setProjectToDelete(null)} title={lang === 'id' ? 'Hapus Proyek' : 'Delete Project'} width="w-[420px]">
        {projectToDelete && (
          <div className="space-y-4">
            <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300">
              <div className="w-9 h-9 rounded-lg bg-rose-500/20 flex items-center justify-center flex-shrink-0 text-rose-400 text-base">
                <i className="fas fa-trash"></i>
              </div>
              <div className="text-xs space-y-1">
                <div className="font-semibold text-rose-200 text-sm">
                  {lang === 'id' ? 'Pindahkan ke Tong Sampah?' : 'Move to Trash?'}
                </div>
                <div className="text-zinc-400 leading-relaxed">
                  {lang === 'id' ? 'Proyek' : 'Project'} <b className="text-zinc-200">"{projectToDelete.title}"</b> {lang === 'id' ? 'akan dipindahkan ke tong sampah. Anda dapat memulihkannya kapan saja dari menu Sampah.' : 'will be moved to trash. You can restore it anytime from the Trash menu.'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1c1c24]">
              <button
                type="button"
                onClick={() => setProjectToDelete(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#181824] transition-colors">
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = projectToDelete.id;
                  setProjectToDelete(null);
                  onDelete(id);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-rose-900/30 transition-all cursor-pointer">
                <i className="fas fa-trash text-[11px]"></i>
                <span>{lang === 'id' ? 'Ya, Pindahkan ke Sampah' : 'Yes, Move to Trash'}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Permanent Delete Modal */}
      <Modal open={!!projectToPermanentDelete} onClose={() => setProjectToPermanentDelete(null)} title={lang === 'id' ? 'Hapus Permanen' : 'Permanent Delete'} width="w-[420px]">
        {projectToPermanentDelete && (
          <div className="space-y-4">
            <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300">
              <div className="w-9 h-9 rounded-lg bg-rose-500/20 flex items-center justify-center flex-shrink-0 text-rose-400 text-base">
                <i className="fas fa-triangle-exclamation"></i>
              </div>
              <div className="text-xs space-y-1">
                <div className="font-semibold text-rose-200 text-sm">
                  {lang === 'id' ? 'Hapus Permanen Proyek?' : 'Delete Project Permanently?'}
                </div>
                <div className="text-zinc-400 leading-relaxed">
                  {lang === 'id' ? 'Data naskah, shot, dan storyboard untuk' : 'All script and storyboard data for'} <b className="text-zinc-200">"{projectToPermanentDelete.title}"</b> {lang === 'id' ? 'akan dihapus selamanya dan TIDAK BISA dikembalikan lagi.' : 'will be permanently deleted and CANNOT be recovered.'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1c1c24]">
              <button
                type="button"
                onClick={() => setProjectToPermanentDelete(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#181824] transition-colors">
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = projectToPermanentDelete.id;
                  setProjectToPermanentDelete(null);
                  onPermanentDelete(id);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-rose-900/30 transition-all cursor-pointer">
                <i className="fas fa-trash-can text-[11px]"></i>
                <span>{lang === 'id' ? 'Ya, Hapus Permanen' : 'Yes, Delete Permanently'}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Trash Modal */}
      <Modal open={showTrash} onClose={() => setShowTrash(false)} title={t('dash.trash')} width="w-[500px]">
        {trash.length === 0 ? (
          <p className="text-center text-zinc-500 text-sm py-8"><i className="fas fa-trash text-2xl mb-3 block text-zinc-700"></i>{lang === 'id' ? 'Tong sampah kosong' : 'Trash is empty'}</p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-zinc-400">{trash.length} {lang === 'id' ? 'proyek di tong sampah' : 'projects in trash'}</span>
              <button
                onClick={() => {
                  if (trash.length > 0) {
                    trash.forEach(p => onPermanentDelete(p.id));
                  }
                }}
                className="text-[11px] text-rose-400 hover:text-rose-300 hover:underline flex items-center gap-1 cursor-pointer">
                <i className="fas fa-trash-can text-[10px]"></i>
                <span>{t('dash.emptyTrash')}</span>
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {trash.map(p => (
                <div key={p.id} className="flex items-center justify-between bg-[#0f0f12] border border-[#1c1c24] rounded-lg px-3.5 py-3 hover:border-[#282836] transition-colors">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">{p.title}</div>
                    <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{CX.util.timeAgo(p.deletedAt, lang)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => { onRestore(p.id); }}
                      className="px-2.5 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer">
                      <i className="fas fa-rotate-left text-[9px]"></i>
                      <span>{t('dash.restore')}</span>
                    </button>
                    <button onClick={() => { setProjectToPermanentDelete(p); }}
                      className="px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer">
                      <i className="fas fa-trash text-[9px]"></i>
                      <span>{t('dash.deletePerm')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ========================================================================
// COVER / TITLE PAGE COMPONENT
// ========================================================================
function CoverPageSheet({ cover, onUpdate, onUploadPoster, onProceed, t, lang }) {
  const fileInputRef = useRef(null);

  return (
    <div className="flex-1 overflow-y-auto px-6 py-6 animate-fade-in">
      <div className="a4-cover-sheet">
        {/* Top Header / Badge */}
        <div>
          <div className="cover-badge">{t('cover.badge')}</div>

          {/* Title Input */}
          <div className="text-center mt-4 mb-2">
            <textarea
              value={cover.title || ''}
              onChange={e => onUpdate({ title: e.target.value.toUpperCase() })}
              placeholder={t('cover.scriptTitle')}
              rows={2}
              className="cover-title-input"
            />
          </div>

          {/* By line */}
          <div className="cover-by-text">{t('cover.writtenBy')}</div>

          {/* Author Name */}
          <div className="text-center mb-2">
            <input
              type="text"
              value={cover.author || ''}
              onChange={e => onUpdate({ author: e.target.value })}
              placeholder={t('cover.author')}
              className="cover-author-input"
            />
          </div>

          {/* Based on (optional) */}
          <div className="text-center max-w-md mx-auto">
            <input
              type="text"
              value={cover.basedOn || ''}
              onChange={e => onUpdate({ basedOn: e.target.value })}
              placeholder={t('cover.basedOnPh')}
              className="cover-basedon-input"
            />
          </div>
        </div>

        {/* Center: Poster / Concept Art (Optional) + Logline */}
        <div className="my-auto py-2">
          <div className="cover-poster-container">
            {cover.image ? (
              <div className="relative group">
                <img src={cover.image} alt="Poster Cover" className="cover-poster-img" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                  <button onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#18182a] text-zinc-200 text-[10px] font-semibold border border-[#3a3a4e] hover:bg-[#222238]">
                    <i className="fas fa-camera mr-1"></i>{t('cover.changePoster')}
                  </button>
                  <button onClick={() => onUpdate({ image: null })}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-semibold border border-rose-500/30 hover:bg-rose-500/30">
                    <i className="fas fa-trash"></i>
                  </button>
                </div>
              </div>
            ) : (
              <div onClick={() => fileInputRef.current?.click()} className="cover-poster-empty">
                <i className="fas fa-image text-2xl text-zinc-500 mb-1"></i>
                <span className="text-[11px] font-medium text-zinc-400">{t('cover.poster')}</span>
                <span className="text-[9px] text-zinc-600 font-mono">PNG / JPG / WebP</span>
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onUploadPoster} />
          </div>

          {/* Logline Box */}
          <div className="max-w-lg mx-auto mt-2 px-4">
            <textarea
              value={cover.logline || ''}
              onChange={e => onUpdate({ logline: e.target.value })}
              placeholder={t('cover.loglinePh')}
              rows={2}
              className="w-full bg-transparent border border-dashed border-[#25252f] rounded-lg p-2.5 text-xs text-center text-zinc-400 placeholder-zinc-600 outline-none focus:border-[#38384a] resize-none"
            />
          </div>
        </div>

        {/* Bottom Metadata Grid */}
        <div>
          <div className="cover-bottom-grid">
            {/* Left: Draft & Date */}
            <div className="space-y-1 max-w-[280px]">
              <div>
                <input
                  type="text"
                  value={cover.draft || ''}
                  onChange={e => onUpdate({ draft: e.target.value })}
                  placeholder={t('cover.draftPh')}
                  className="cover-meta-textarea font-bold text-zinc-300"
                />
              </div>
              <div>
                <input
                  type="text"
                  value={cover.date || ''}
                  onChange={e => onUpdate({ date: e.target.value })}
                  placeholder={t('cover.date')}
                  className="cover-meta-textarea text-zinc-500"
                />
              </div>
            </div>

            {/* Right: Contact & Rights */}
            <div className="text-right max-w-[300px]">
              <textarea
                value={cover.contact || ''}
                onChange={e => onUpdate({ contact: e.target.value })}
                placeholder={t('cover.contactPh')}
                rows={3}
                className="cover-meta-textarea text-right text-zinc-500"
              />
            </div>
          </div>

          {/* Quick proceed button */}
          <div className="mt-6 flex justify-center">
            <button onClick={onProceed}
              className="px-5 py-2 rounded-lg bg-[#18182a] hover:bg-[#222238] text-zinc-200 text-xs font-semibold border border-[#3a3a4e] flex items-center gap-2 transition-all shadow-lg hover:shadow-xl">
              <span>{t('cover.goToScene1')}</span>
              <i className="fas fa-arrow-right text-[10px] text-blue-400"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ========================================================================
// WORKSPACE PAGE
// ========================================================================
function WorkspacePage({ project, projects, t, lang, switchLang, navigate, timecode, onRename, onDelete, onUpdateProject }) {
  // Scene data per project
  const [scenes, setScenes] = useState(() => Store.getScenes(project.id));
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [showStoryboard, setShowStoryboard] = useState(true);
  const [saveStatus, setSaveStatus] = useState('saved');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Cover Page State
  const [isCoverActive, setIsCoverActive] = useState(false);
  const [coverData, setCoverData] = useState(() => Store.getProjectCover(project));

  const updateCover = (updates) => {
    setCoverData(prev => {
      const next = { ...prev, ...updates };
      onUpdateProject(project.id, { cover: next });
      return next;
    });
  };

  const uploadCoverPoster = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      updateCover({ image: ev.target.result });
    };
    reader.readAsDataURL(file);
  };

  // Script state
  const [activeBlockId, setActiveBlockId] = useState(null);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [highlightedShotId, setHighlightedShotId] = useState(null);
  const [highlightedBlockId, setHighlightedBlockId] = useState(null);
  const [linkPopoverBlockId, setLinkPopoverBlockId] = useState(null);
  const [addTextDropdown, setAddTextDropdown] = useState(false);

  // Modals
  const [showAddShot, setShowAddShot] = useState(false);
  const [editingShot, setEditingShot] = useState(null);
  const [showClapper, setShowClapper] = useState(false);
  const [clapperShot, setClapperShot] = useState(null);
  const [clapTake, setClapTake] = useState(1);
  const [clapFlash, setClapFlash] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [shotDrawer, setShotDrawer] = useState(null);
  const [newShotForm, setNewShotForm] = useState({ number: '', type: 'Close Up (CU)', camera: 'Sony FX3', lens: '35mm f/1.4', location: '', description: '' });

  const textRefs = useRef({});
  const cardRefs = useRef({});

  // Active scene
  const scene = scenes[activeSceneIdx] || scenes[0];
  const scenePages = scene?.pages || [[]];
  const sceneShots = scene?.shots || [];

  // Auto-resize all textareas when scene/blocks load or change
  const updateAllTextHeights = useCallback(() => {
    requestAnimationFrame(() => {
      Object.values(textRefs.current).forEach(el => {
        if (el) {
          el.style.height = 'auto';
          el.style.height = el.scrollHeight + 'px';
        }
      });
    });
  }, []);

  useEffect(() => {
    updateAllTextHeights();
  }, [scenePages, activeSceneIdx, updateAllTextHeights]);

  // Set initial active block
  useEffect(() => {
    if (!activeBlockId && scenePages[0]?.[0]) {
      setActiveBlockId(scenePages[0][0].id);
    }
  }, [activeSceneIdx]);

  // Auto-save
  useEffect(() => {
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      Store.saveScenes(project.id, scenes);
      onUpdateProject(project.id, { updatedAt: Date.now() });
      setSaveStatus('saved');
    }, 500);
    return () => clearTimeout(timer);
  }, [scenes]);

  // ===== SCENE CRUD =====
  const addScene = () => {
    const newScene = {
      id: CX.id('scene'), projectId: project.id,
      title: (lang === 'id' ? 'Scene Baru' : 'New Scene'),
      sortOrder: scenes.length,
      pages: [[{ id: CX.id('b'), type: 'SCENE_HEADING', content: '', linkedShotId: null }]],
      shots: [],
    };
    setScenes(prev => [...prev, newScene]);
    setActiveSceneIdx(scenes.length);
    setActiveBlockId(newScene.pages[0][0].id);
    setActivePageIdx(0);
  };

  const deleteScene = (idx) => {
    if (scenes.length <= 1) return;
    setScenes(prev => prev.filter((_, i) => i !== idx));
    setActiveSceneIdx(Math.max(0, idx - 1));
  };

  const renameScene = (idx, title) => {
    setScenes(prev => prev.map((s, i) => i === idx ? { ...s, title } : s));
  };

  // ===== Auto-detect scene title from first SCENE_HEADING =====
  useEffect(() => {
    if (!scene) return;
    const firstHeading = scene.pages.flat().find(b => b.type === 'SCENE_HEADING' && b.content.trim());
    if (firstHeading && scene.title !== firstHeading.content) {
      setScenes(prev => prev.map((s, i) => i === activeSceneIdx ? { ...s, title: firstHeading.content } : s));
    }
  }, [scene?.pages]);

  // ===== SCRIPT BLOCK OPERATIONS =====
  const updateBlock = (pageIdx, blockId, updates) => {
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return { ...s, pages: s.pages.map((pg, pi) => {
        if (pi !== pageIdx) return pg;
        return pg.map(b => b.id === blockId ? { ...b, ...updates } : b);
      })};
    }));
  };

  const changeBlockType = (pageIdx, blockId, newType) => {
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return { ...s, pages: s.pages.map((pg, pi) => {
        if (pi !== pageIdx) return pg;
        return pg.map(b => {
          if (b.id !== blockId) return b;
          let content = b.content;
          if (newType === 'SCENE_HEADING' || newType === 'CHARACTER' || newType === 'TRANSITION') content = content.toUpperCase();
          else if (newType === 'PARENTHETICAL' && !content.startsWith('(')) content = `(${content})`;
          return { ...b, type: newType, content };
        });
      })};
    }));
  };

  const insertBlock = (pageIdx, afterId, specType) => {
    const page = scenePages[pageIdx];
    const afterIdx = afterId ? page.findIndex(b => b.id === afterId) : page.length - 1;
    const curr = afterIdx >= 0 ? page[afterIdx] : null;

    let nextType = specType;
    if (!nextType && curr) {
      nextType = EL[curr.type]?.next || 'ACTION';
    }

    const newBlock = {
      id: CX.id('b'), type: nextType || 'ACTION',
      content: nextType === 'PARENTHETICAL' ? '()' : '',
      linkedShotId: null,
    };

    // Overflow → new page
    if (page.length >= 14 && afterIdx === page.length - 1) {
      setScenes(prev => prev.map((s, si) => {
        if (si !== activeSceneIdx) return s;
        const newPages = [...s.pages];
        newPages.splice(pageIdx + 1, 0, [newBlock]);
        return { ...s, pages: newPages };
      }));
      setActivePageIdx(pageIdx + 1);
    } else {
      setScenes(prev => prev.map((s, si) => {
        if (si !== activeSceneIdx) return s;
        return { ...s, pages: s.pages.map((pg, pi) => {
          if (pi !== pageIdx) return pg;
          const arr = [...pg]; arr.splice(afterIdx + 1, 0, newBlock); return arr;
        })};
      }));
    }

    setActiveBlockId(newBlock.id);
    setHighlightedBlockId(newBlock.id);
    setAddTextDropdown(false);
    setTimeout(() => { textRefs.current[newBlock.id]?.focus(); }, 50);
  };

  const addPage = () => {
    const newBlock = { id: CX.id('b'), type: 'SCENE_HEADING', content: '', linkedShotId: null };
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return { ...s, pages: [...s.pages, [newBlock]] };
    }));
    setActivePageIdx(scenePages.length);
    setActiveBlockId(newBlock.id);
    setTimeout(() => { textRefs.current[newBlock.id]?.focus(); }, 50);
  };

  const deleteBlock = (pageIdx, blockId) => {
    const page = scenePages[pageIdx];
    if (page.length === 1 && scenePages.length === 1) {
      updateBlock(pageIdx, blockId, { content: '' });
      return;
    }
    if (page.length === 1) {
      setScenes(prev => prev.map((s, si) => {
        if (si !== activeSceneIdx) return s;
        return { ...s, pages: s.pages.filter((_, pi) => pi !== pageIdx) };
      }));
      const target = scenePages[Math.max(0, pageIdx - 1)];
      if (target?.[0]) setActiveBlockId(target[0].id);
      return;
    }
    const idx = page.findIndex(b => b.id === blockId);
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return { ...s, pages: s.pages.map((pg, pi) => pi === pageIdx ? pg.filter(b => b.id !== blockId) : pg) };
    }));
    const next = page[Math.max(0, idx - 1)];
    if (next) setActiveBlockId(next.id);
  };

  const moveBlock = (pageIdx, blockId, dir) => {
    const page = scenePages[pageIdx];
    const idx = page.findIndex(b => b.id === blockId);
    if ((dir === -1 && idx === 0) || (dir === 1 && idx === page.length - 1)) return;
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return { ...s, pages: s.pages.map((pg, pi) => {
        if (pi !== pageIdx) return pg;
        const arr = [...pg]; [arr[idx], arr[idx+dir]] = [arr[idx+dir], arr[idx]]; return arr;
      })};
    }));
  };

  const linkShot = (blockId, shotId) => {
    scenePages.forEach((pg, pi) => {
      pg.forEach(b => { if (b.id === blockId) updateBlock(pi, blockId, { linkedShotId: shotId }); });
    });
    setLinkPopoverBlockId(null);
    if (shotId) setHighlightedShotId(shotId);
  };

  // Keyboard handler
  const handleKey = (e, pageIdx, block) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const types = Object.keys(EL);
      const cur = types.indexOf(block.type);
      changeBlockType(pageIdx, block.id, types[(cur + 1) % types.length]);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      insertBlock(pageIdx, block.id, EL[block.type]?.next);
    } else if (e.key === 'Backspace' && block.content === '') {
      e.preventDefault();
      deleteBlock(pageIdx, block.id);
    } else if (e.key === 'ArrowUp' && e.target.selectionStart === 0 && e.target.selectionEnd === 0) {
      const page = scenePages[pageIdx];
      const idx = page.findIndex(b => b.id === block.id);
      if (idx > 0) {
        e.preventDefault();
        const prevB = page[idx - 1];
        setActiveBlockId(prevB.id);
        const prevEl = textRefs.current[prevB.id];
        if (prevEl) {
          prevEl.focus();
          prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
        }
      } else if (pageIdx > 0) {
        const prevPage = scenePages[pageIdx - 1];
        if (prevPage?.length > 0) {
          e.preventDefault();
          const prevB = prevPage[prevPage.length - 1];
          setActivePageIdx(pageIdx - 1);
          setActiveBlockId(prevB.id);
          const prevEl = textRefs.current[prevB.id];
          if (prevEl) {
            prevEl.focus();
            prevEl.setSelectionRange(prevEl.value.length, prevEl.value.length);
          }
        }
      }
    } else if (e.key === 'ArrowDown' && e.target.selectionStart === e.target.value.length && e.target.selectionEnd === e.target.value.length) {
      const page = scenePages[pageIdx];
      const idx = page.findIndex(b => b.id === block.id);
      if (idx < page.length - 1) {
        e.preventDefault();
        const nextB = page[idx + 1];
        setActiveBlockId(nextB.id);
        const nextEl = textRefs.current[nextB.id];
        if (nextEl) {
          nextEl.focus();
          nextEl.setSelectionRange(0, 0);
        }
      } else if (pageIdx < scenePages.length - 1) {
        const nextPage = scenePages[pageIdx + 1];
        if (nextPage?.length > 0) {
          e.preventDefault();
          const nextB = nextPage[0];
          setActivePageIdx(pageIdx + 1);
          setActiveBlockId(nextB.id);
          const nextEl = textRefs.current[nextB.id];
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(0, 0);
          }
        }
      }
    }
  };

  const adjustHeight = (e) => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; };

  // ===== STORYBOARD CRUD =====
  const addShot = (e) => {
    e.preventDefault();
    if (!newShotForm.number) return;
    const shot = {
      id: CX.id('shot'), number: newShotForm.number, type: newShotForm.type,
      camera: newShotForm.camera, lens: newShotForm.lens,
      location: newShotForm.location || '', image: null,
      description: newShotForm.description || '',
      specs: { resolution: '4K DCI', fps: '24fps', shutter: '180°', iso: '800', wb: '4300K' },
      peripherals: [],
    };
    setScenes(prev => prev.map((s, si) => si === activeSceneIdx ? { ...s, shots: [...s.shots, shot] } : s));
    setShowAddShot(false);
    setNewShotForm({ number: '', type: 'Close Up (CU)', camera: 'Sony FX3', lens: '35mm f/1.4', location: '', description: '' });
  };

  const saveEditShot = () => {
    if (!editingShot) return;
    setScenes(prev => prev.map((s, si) => si === activeSceneIdx
      ? { ...s, shots: s.shots.map(sh => sh.id === editingShot.id ? editingShot : sh) } : s));
    if (shotDrawer?.id === editingShot.id) setShotDrawer(editingShot);
    setEditingShot(null);
  };

  const deleteShot = (shotId) => {
    setScenes(prev => prev.map((s, si) => {
      if (si !== activeSceneIdx) return s;
      return {
        ...s,
        shots: s.shots.filter(sh => sh.id !== shotId),
        pages: s.pages.map(pg => pg.map(b => b.linkedShotId === shotId ? { ...b, linkedShotId: null } : b)),
      };
    }));
    if (shotDrawer?.id === shotId) setShotDrawer(null);
  };

  const uploadImage = (shotId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setScenes(prev => prev.map((s, si) => si === activeSceneIdx
        ? { ...s, shots: s.shots.map(sh => sh.id === shotId ? { ...sh, image: ev.target.result } : sh) } : s));
      if (shotDrawer?.id === shotId) setShotDrawer(prev => ({ ...prev, image: ev.target.result }));
    };
    reader.readAsDataURL(file);
  };

  // 2-way sync: card click → scroll to script
  const handleCardClick = (shot) => {
    setHighlightedShotId(shot.id);
    setShotDrawer(shot);
    for (const pg of scenePages) {
      const found = pg.find(b => b.linkedShotId === shot.id);
      if (found) {
        setActiveBlockId(found.id);
        setHighlightedBlockId(found.id);
        setTimeout(() => { textRefs.current[found.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
        break;
      }
    }
  };

  // Stats
  const wordCount = useMemo(() => {
    let c = 0;
    scenePages.forEach(pg => pg.forEach(b => { c += CX.util.words(b.content); }));
    return c;
  }, [scenePages]);

  // Clapperboard handlers
  const openClapper = (shot) => { setClapperShot(shot); setClapTake(1); setShowClapper(true); };
  const doClap = () => { setClapFlash(true); setTimeout(() => setClapFlash(false), 200); };

  // ===== PRINT / EXPORT =====
  const handleExport = (mode) => {
    const w = window.open('', '_blank');
    if (!w) return;

    const cov = coverData || Store.getProjectCover(project);
    const modeLabels = {
      scriptOnly: lang === 'id' ? 'Naskah Standar Hollywood' : 'Screenplay (Standard)',
      avScript: lang === 'id' ? 'AV Script & Log Kamera' : 'AV Script & Camera Log',
      storyBook: lang === 'id' ? 'Buku Storyboard Sutradara' : 'Director Visual Storyboard Book'
    };

    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${cov.title || project.title} — Export (${mode})</title>
    <link href="https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: 'Courier Prime', monospace; color: #111; background: #fff; padding: 40px 60px; line-height: 1.6; font-size: 12pt; }
      .cover-print-page { min-height: 86vh; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; padding: 30px 10px; font-family: 'Courier Prime', monospace; box-sizing: border-box; }
      .scene-title { font-weight: 700; text-transform: uppercase; margin-top: 24px; margin-bottom: 8px; border-bottom: 1.5px solid #222; padding-bottom: 4px; }
      .action { margin-bottom: 12px; }
      .character { font-weight: 700; text-transform: uppercase; margin-top: 16px; margin-left: 37%; }
      .parenthetical { margin-left: 24%; color: #555; max-width: 240px; }
      .dialogue { max-width: 360px; margin: 0 auto 12px; }
      .transition { text-align: right; font-weight: 700; text-transform: uppercase; color: #555; margin: 16px 0; }
      .page-break { page-break-before: always; }
      .shot-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0; }
      .shot-card-print { border: 1px solid #ccc; border-radius: 6px; padding: 8px; font-family: 'Inter', sans-serif; font-size: 9pt; }
      .shot-card-print img { width: 100%; height: 75px; object-fit: cover; border-radius: 4px; margin-bottom: 6px; background: #eee; }
      .shot-card-print h4 { font-size: 10.5pt; font-weight: 700; margin-bottom: 2px; }
      table { width: 100%; border-collapse: collapse; margin: 14px 0; font-family: 'Inter', sans-serif; font-size: 9pt; }
      th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
      th { background: #f0f0f4; font-weight: 600; font-size: 8.5pt; text-transform: uppercase; }
      .linked-label { font-family: 'Inter', sans-serif; font-size: 8.5pt; color: #2563eb; margin-top: 4px; margin-bottom: 8px; font-weight: 600; }
      .section-divider { border-top: 2px solid #222; margin: 32px 0 16px; padding-top: 10px; font-family: 'Inter', sans-serif; font-size: 12pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #111; }
      
      /* Storyboard Book Layout (Mode 3) */
      .story-book-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin: 20px 0; }
      .story-book-card { border: 1.5px solid #222; border-radius: 8px; overflow: hidden; page-break-inside: avoid; font-family: 'Inter', sans-serif; background: #fafafa; }
      .story-book-frame { width: 100%; aspect-ratio: 16/9; background: #1a1a1e; display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; border-bottom: 1.5px solid #222; }
      .story-book-frame img { width: 100%; height: 100%; object-fit: cover; }
      .story-book-ph { color: #888; font-family: 'JetBrains Mono', monospace; font-size: 11pt; display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .story-book-meta { padding: 12px; }
      .story-book-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
      .story-book-num { font-size: 12pt; font-weight: 800; color: #111; }
      .story-book-type { font-family: 'JetBrains Mono', monospace; font-size: 9pt; font-weight: 600; background: #222; color: #fff; padding: 2px 7px; border-radius: 4px; }
      .story-book-specs { font-size: 8.5pt; color: #555; margin-bottom: 8px; font-family: 'JetBrains Mono', monospace; }
      .story-book-desc { font-size: 9.5pt; color: #333; line-height: 1.45; margin-bottom: 10px; }
      .story-book-dialogue { background: #f0f4ff; border-left: 3px solid #3b82f6; padding: 6px 10px; font-family: 'Courier Prime', monospace; font-size: 9pt; color: #1e3a8a; }
      
      @media print { body { padding: 12mm 15mm; } .cover-print-page { min-height: 94vh; } }
    </style></head><body>`;

    // Cover Page / Title Page (Hollywood Standard Page 1)
    html += `
    <div class="cover-print-page">
      <div style="font-size: 9pt; color: #888; text-align: right; text-transform: uppercase; font-family: 'Inter', sans-serif; letter-spacing: 0.1em;">
        CINEXITY • ${modeLabels[mode]}
      </div>
      
      <div style="margin: auto 0; text-align: center; padding: 20px 0;">
        ${cov.image ? `<div style="margin-bottom: 22px;"><img src="${cov.image}" style="max-height: 220px; max-width: 170px; object-fit: cover; border: 1.5px solid #222; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.12);" /></div>` : ''}
        <div style="font-size: 26pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 20px; line-height: 1.25;">
          ${cov.title || project.title}
        </div>
        <div style="font-size: 11pt; color: #555; margin-bottom: 10px; font-style: italic;">
          ${cov.byline || (lang === 'id' ? 'ditulis oleh' : 'written by')}
        </div>
        <div style="font-size: 14pt; font-weight: 700; text-transform: uppercase; margin-bottom: 18px;">
          ${cov.author || project.author || 'PENULIS'}
        </div>
        ${cov.basedOn ? `<div style="font-size: 10pt; color: #666; margin-top: 8px; max-width: 500px; margin-left: auto; margin-right: auto; line-height: 1.4;">${cov.basedOn}</div>` : ''}
        ${cov.logline ? `<div style="margin-top: 26px; padding: 12px 20px; background: #f8f9fa; border: 1px dashed #ccc; border-radius: 6px; font-family: Inter, sans-serif; font-size: 9.5pt; color: #444; max-width: 540px; margin-left: auto; margin-right: auto; text-align: left; line-height: 1.5;"><b style="font-size: 8.5pt; text-transform: uppercase; color: #888; display: block; margin-bottom: 4px;">Logline:</b>${cov.logline}</div>` : ''}
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-end; font-size: 10pt; line-height: 1.5; border-top: 1px solid #ddd; padding-top: 18px; font-family: 'Courier Prime', monospace;">
        <div>
          <div style="font-weight: 700;">${cov.draft || 'Draft 1'}</div>
          <div style="color: #666;">${cov.date || new Date().toLocaleDateString()}</div>
          <div style="color: #888; font-size: 8.5pt; font-family: Inter, sans-serif; margin-top: 4px;">${project.genre || 'Drama'} • ${project.format || 'Feature Film'}</div>
        </div>
        <div style="text-align: right; color: #555; white-space: pre-line; max-width: 340px; font-size: 9pt;">
          ${cov.contact || `Hak Cipta © ${new Date().getFullYear()} ${cov.author || project.author}.\nSeluruh Hak Dilindungi.`}
        </div>
      </div>
    </div>
    `;

    if (mode === 'storyBook') {
      // Mode 3: Storyboard Book
      scenes.forEach((sc, si) => {
        if (si > 0) html += '<div class="page-break"></div>';
        html += `<div class="scene-title">SCENE ${si + 1}: ${sc.title}</div>`;

        if (sc.shots.length === 0) {
          html += '<p style="font-family:Inter,sans-serif;color:#888;font-size:10pt;padding:20px 0;">(Belum ada shot storyboard di scene ini)</p>';
        } else {
          html += '<div class="story-book-grid">';
          sc.shots.forEach(sh => {
            const linkedLines = [];
            sc.pages.forEach(pg => pg.forEach(b => {
              if (b.linkedShotId === sh.id) linkedLines.push(b);
            }));

            html += `<div class="story-book-card">`;
            html += `<div class="story-book-frame">`;
            if (sh.image) {
              html += `<img src="${sh.image}" alt="${sh.number}">`;
            } else {
              html += `<div class="story-book-ph"><span>📷</span><span>${sh.number} VIEWPORT</span></div>`;
            }
            html += `</div>`;
            html += `<div class="story-book-meta">`;
            html += `<div class="story-book-header"><span class="story-book-num">${sh.number}</span><span class="story-book-type">${sh.type}</span></div>`;
            html += `<div class="story-book-specs">CAM: ${sh.camera} | LENS: ${sh.lens} ${sh.location ? '| LOC: ' + sh.location : ''}</div>`;
            if (sh.description) html += `<div class="story-book-desc"><b>Visual:</b> ${sh.description}</div>`;
            if (linkedLines.length > 0) {
              html += `<div class="story-book-dialogue">`;
              linkedLines.forEach(l => {
                html += `<div><b>${l.type}:</b> ${l.content}</div>`;
              });
              html += `</div>`;
            }
            html += `</div></div>`;
          });
          html += '</div>';
        }
      });
    } else {
      // Mode 1 and Mode 2
      scenes.forEach((sc, si) => {
        if (si > 0) html += '<div class="page-break"></div>';

        // Script lines
        sc.pages.forEach(pg => {
          pg.forEach(b => {
            const linkedShot = sc.shots.find(s => s.id === b.linkedShotId);
            if (b.type === 'SCENE_HEADING') html += `<div class="scene-title">${b.content}</div>`;
            else if (b.type === 'ACTION') html += `<div class="action">${b.content}</div>`;
            else if (b.type === 'CHARACTER') html += `<div class="character">${b.content}</div>`;
            else if (b.type === 'PARENTHETICAL') html += `<div class="parenthetical">${b.content}</div>`;
            else if (b.type === 'DIALOGUE') html += `<div class="dialogue">${b.content}</div>`;
            else if (b.type === 'TRANSITION') html += `<div class="transition">${b.content}</div>`;
            if (mode === 'avScript' && linkedShot) {
              html += `<div class="linked-label">🔗 [${linkedShot.number} — ${linkedShot.type}]</div>`;
            }
          });
        });

        // Mode 2: AV Script Storyboard Gallery + Camera Log Table
        if (mode === 'avScript' && sc.shots.length > 0) {
          html += `<div class="section-divider">📸 Storyboard Visual — Scene ${si + 1}</div>`;
          html += '<div class="shot-grid">';
          sc.shots.forEach(sh => {
            html += `<div class="shot-card-print">`;
            if (sh.image) html += `<img src="${sh.image}" alt="${sh.number}">`;
            else html += `<div style="width:100%;height:75px;background:#eee;border-radius:4px;margin-bottom:6px;display:flex;align-items:center;justify-content:center;color:#888;font-size:16px;">📷 ${sh.number}</div>`;
            html += `<h4>${sh.number} — ${sh.type}</h4><div style="color:#666;">${sh.camera} • ${sh.lens}</div>`;
            if (sh.description) html += `<div style="color:#777;margin-top:4px;">${sh.description}</div>`;
            html += `</div>`;
          });
          html += '</div>';

          // Camera & Supervisor Log Table
          html += `<div class="section-divider">🎬 Camera & Production Log — Scene ${si + 1}</div>`;
          html += '<table><tr><th>Shot #</th><th>Type</th><th>Camera & Lens</th><th>Resolution / FPS</th><th>Take / Status</th><th>Supervisor Notes</th></tr>';
          sc.shots.forEach((sh) => {
            html += `<tr>
              <td><b>${sh.number}</b></td>
              <td>${sh.type}</td>
              <td>${sh.camera} (${sh.lens})</td>
              <td>${sh.specs?.resolution || '4K DCI'} @ ${sh.specs?.fps || '24fps'}</td>
              <td>Take 01 — <span style="color:#059669;font-weight:700;">OK</span></td>
              <td>${sh.description || 'Pilihan utama sutradara.'}</td>
            </tr>`;
          });
          html += '</table>';
        }
      });
    }

    html += `<div style="margin-top:40px;text-align:center;font-family:Inter,sans-serif;font-size:9pt;color:#999;border-top:1px solid #eee;padding-top:16px;">Generated by Cinexity — Professional Film Pre-Production Studio • ${new Date().toLocaleDateString()}</div>`;
    html += '</body></html>';
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 500);
    setShowExport(false);
  };

  // ===== RENDER =====
  return (
    <div className="flex h-screen w-screen bg-[#09090b] text-zinc-300 overflow-hidden">

      {/* Scene Navigator Sidebar */}
      <aside className="w-[200px] bg-[#0f0f12] border-r border-[#1c1c24] flex flex-col flex-shrink-0 scene-navigator">
        {/* Brand */}
        <div className="h-12 border-b border-[#1c1c24] flex items-center justify-between px-3 bg-[#0b0b0e]">
          <button onClick={() => navigate('#/dashboard')} className="flex items-center gap-2 text-zinc-400 hover:text-zinc-200 text-xs transition-colors">
            <i className="fas fa-arrow-left text-[10px]"></i>
            <span className="font-mono text-[10px]">CX</span>
            <span>{t('nav.dashboard')}</span>
          </button>
          <button onClick={switchLang} className="text-zinc-500 hover:text-zinc-200 text-[10px] font-mono" title={t('common.lang')}>
            {lang === 'id' ? 'EN' : 'ID'}
          </button>
        </div>

        {/* Scene List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {/* Cover Page Navigation Card */}
          <div
            onClick={() => setIsCoverActive(true)}
            className={`scene-nav-item group mb-2 border cursor-pointer transition-all ${
              isCoverActive ? 'active-scene border-amber-500/40 bg-amber-500/10 shadow-md' : 'border-[#22222f] hover:border-[#333344] bg-[#121217]'
            }`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-amber-400 font-bold flex items-center gap-1.5">
                <i className="fas fa-book-open text-[9px]"></i>
                <span>{t('cover.navTitle')}</span>
              </span>
              <span className="text-[8px] font-mono uppercase bg-[#1a1a24] text-amber-400/80 px-1 py-0.5 rounded border border-amber-500/20">COVER</span>
            </div>
            <div className="text-[11px] text-zinc-200 font-semibold mt-1 truncate leading-tight">
              {coverData.title || project.title}
            </div>
            <div className="text-[9px] text-zinc-400 mt-0.5 truncate flex items-center gap-1">
              <span className="text-zinc-600">by</span>
              <span>{coverData.author || project.author || t('cover.authorPh')}</span>
            </div>
          </div>

          <div className="h-px bg-[#1c1c24] my-2"></div>

          <div className="flex items-center justify-between px-1.5 mb-2">
            <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono font-semibold">{t('ws.scenes')}</span>
            <button onClick={addScene} className="text-zinc-500 hover:text-emerald-400 text-[11px] transition-colors" title={t('ws.addScene')}>
              <i className="fas fa-plus"></i>
            </button>
          </div>

          {scenes.map((sc, idx) => (
            <div key={sc.id}
              onClick={() => { setIsCoverActive(false); setActiveSceneIdx(idx); setActiveBlockId(sc.pages[0]?.[0]?.id); setActivePageIdx(0); }}
              className={`scene-nav-item group ${!isCoverActive && activeSceneIdx === idx ? 'active-scene' : ''}`}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-zinc-400 font-semibold">{idx + 1}</span>
                {scenes.length > 1 && (
                  <button onClick={(e) => { e.stopPropagation(); if(confirm(t('ws.delScene') + '?')) deleteScene(idx); }}
                    className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-rose-400 text-[9px] transition-opacity">
                    <i className="fas fa-times"></i>
                  </button>
                )}
              </div>
              <div className="text-[11px] text-zinc-300 font-medium mt-0.5 truncate leading-tight">
                {sc.title || (lang === 'id' ? 'Scene Kosong' : 'Empty Scene')}
              </div>
              <div className="flex items-center gap-2 mt-1 text-[9px] text-zinc-500 font-mono">
                <span>{sc.pages.length} {t('ws.pages')}</span>
                <span>•</span>
                <span>{sc.shots.length} shots</span>
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar Footer */}
        <div className="p-2.5 border-t border-[#1c1c24] bg-[#0b0b0e] space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${saveStatus === 'saved' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse-subtle'}`}></span>
              <span className="text-[10px] text-zinc-500">{saveStatus === 'saved' ? t('ws.saved') : t('ws.saving')}</span>
            </span>
            <span className="text-[9px] font-mono text-zinc-600">v{CX.VERSION}</span>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top Header */}
        <header className="h-12 border-b border-[#1c1c24] bg-[#0f0f12] px-5 flex items-center justify-between flex-shrink-0 z-10">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-zinc-100 truncate max-w-[240px]">{project.title}</span>
            <span className="text-zinc-500 text-xs font-mono">
              {isCoverActive ? `/ ${t('cover.navTitle')}` : `/ ${scene?.title?.substring(0, 30) || 'Scene'}`}
            </span>
            {onDelete && (
              <button
                onClick={() => setShowDeleteModal(true)}
                className="w-7 h-7 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center text-xs transition-colors ml-1 cursor-pointer"
                title={lang === 'id' ? 'Hapus Proyek Ini' : 'Delete This Project'}>
                <i className="fas fa-trash"></i>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isCoverActive ? (
              <div className="hidden lg:flex items-center gap-4 text-[11px] text-zinc-500 font-mono mr-4">
                <span>{t('ws.words')}: <b className="text-zinc-300">{wordCount}</b></span>
                <span>{t('ws.pages')}: <b className="text-zinc-300">{scenePages.length}</b></span>
              </div>
            ) : (
              <button
                onClick={() => {
                  setIsCoverActive(false);
                  setActiveSceneIdx(0);
                  setActiveBlockId(scenes[0]?.pages[0]?.[0]?.id);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-[11px] font-semibold border border-blue-500/30 flex items-center gap-1.5 transition-colors mr-2">
                <span>{t('cover.goToScene1')}</span>
                <i className="fas fa-arrow-right text-[10px]"></i>
              </button>
            )}

            <button onClick={() => setShowExport(true)}
              className="px-3 py-1.5 rounded-lg bg-[#15151e] hover:bg-[#1a1a28] text-zinc-200 text-[11px] font-semibold border border-[#25252f] flex items-center gap-1.5 transition-colors">
              <i className="fas fa-file-pdf text-rose-400 text-[10px]"></i>{t('ws.export')}
            </button>

            <button onClick={() => setShowStoryboard(!showStoryboard)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 transition-colors ${
                showStoryboard ? 'bg-[#15151e] text-zinc-300 border-[#25252f]' : 'bg-[#18182a] text-zinc-100 border-[#2a2a3a]'}`}>
              <i className={`fas fa-${showStoryboard ? 'eye-slash' : 'eye'} text-[10px]`}></i>
              {showStoryboard ? t('ws.hideStory') : t('ws.showStory')}
            </button>
          </div>
        </header>

        {/* Split Workspace */}
        <div className="flex-1 flex min-h-0 overflow-hidden">

          {/* LEFT: Script Editor */}
          <section className={`${showStoryboard ? 'w-[60%]' : 'w-full'} border-r border-[#1c1c24] bg-[#0a0a0d] flex flex-col min-h-0 transition-all duration-300`}>

            {/* Script Toolbar */}
            {isCoverActive ? (
              <div className="h-11 border-b border-[#1c1c24] bg-[#0f0f12] px-4 flex items-center justify-between flex-shrink-0 relative z-20">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <i className="fas fa-book-open text-amber-400 text-sm"></i>
                  <span>{t('cover.pageTitle')} — {lang === 'id' ? 'Standar Industri Hollywood' : 'Hollywood Industry Standard'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 bg-[#151520] px-2 py-1 rounded border border-[#232332]">
                    Page 0 / Cover Sheet
                  </span>
                  <button
                    onClick={() => {
                      setIsCoverActive(false);
                      setActiveSceneIdx(0);
                      setActiveBlockId(scenes[0]?.pages[0]?.[0]?.id);
                    }}
                    className="px-3 h-7 rounded-lg bg-[#18182a] hover:bg-[#222238] text-zinc-200 text-[11px] font-semibold border border-[#303046] flex items-center gap-1.5 transition-colors">
                    <span>{t('cover.goToScene1')}</span>
                    <i className="fas fa-arrow-right text-[9px] text-blue-400"></i>
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-11 border-b border-[#1c1c24] bg-[#0f0f12] px-4 flex items-center justify-between flex-shrink-0 relative z-20">
                {/* Left: Format + Link */}
                <div className="flex items-center gap-1">
                  {['bold', 'italic', 'underline'].map(fmt => (
                    <button key={fmt} onClick={() => {
                      const el = textRefs.current[activeBlockId]; if (!el) return;
                      const s = el.selectionStart, e = el.selectionEnd, txt = el.value;
                      const sel = txt.substring(s, e);
                      const wrap = fmt === 'bold' ? '**' : fmt === 'italic' ? '*' : '_';
                      const rep = sel ? `${wrap}${sel}${wrap}` : `${wrap}text${wrap}`;
                      const pageIdx = scenePages.findIndex(pg => pg.find(b => b.id === activeBlockId));
                      if (pageIdx >= 0) updateBlock(pageIdx, activeBlockId, { content: txt.substring(0, s) + rep + txt.substring(e) });
                    }}
                      className={`w-7 h-7 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#1a1a24] flex items-center justify-center text-xs transition-colors ${fmt === 'bold' ? 'font-bold' : fmt === 'italic' ? 'italic' : 'underline'}`}
                      title={fmt}>
                      <i className={`fas fa-${fmt}`}></i>
                    </button>
                  ))}
                  <div className="w-px h-4 bg-[#1c1c24] mx-1"></div>
                  <button onClick={() => setLinkPopoverBlockId(linkPopoverBlockId ? null : activeBlockId)}
                    className="px-2 h-7 rounded bg-[#15151e] hover:bg-[#1a1a28] text-zinc-300 border border-[#25252f] text-[11px] font-medium flex items-center gap-1.5 transition-colors">
                    <i className="fas fa-link text-[9px] text-zinc-500"></i>{t('ws.linkShot')}
                  </button>
                </div>

                {/* Center: Add Text */}
                <div className="relative">
                  <div className="flex items-center bg-[#12121a] border border-[#25252f] rounded-lg overflow-hidden">
                    <button onClick={() => insertBlock(activePageIdx, activeBlockId)}
                      className="px-3 h-7 bg-[#18182a] hover:bg-[#222235] text-zinc-100 text-[11px] font-semibold flex items-center gap-1.5 transition-colors">
                      <i className="fas fa-plus text-[9px] text-emerald-400"></i>{t('ws.addText')}
                    </button>
                    <button onClick={() => setAddTextDropdown(!addTextDropdown)}
                      className="w-7 h-7 text-zinc-400 hover:text-zinc-100 hover:bg-[#1a1a28] flex items-center justify-center text-[9px] border-l border-[#25252f]">
                      <i className={`fas fa-chevron-${addTextDropdown ? 'up' : 'down'}`}></i>
                    </button>
                  </div>
                  {addTextDropdown && (
                    <div className="absolute top-9 left-0 z-30 bg-[#131318] border border-[#25252f] rounded-lg p-1.5 shadow-2xl w-48 text-xs animate-scale-in">
                      <div className="text-[9px] font-mono uppercase text-zinc-500 px-2 py-1">{t('ws.pickType')}</div>
                      {Object.values(EL).map(el => (
                        <button key={el.type} onClick={() => insertBlock(activePageIdx, activeBlockId, el.type)}
                          className="w-full text-left px-2.5 py-1.5 rounded hover:bg-[#1a1a24] text-zinc-300 flex items-center justify-between">
                          <span>{t('el.' + el.type)}</span>
                          <span className="font-mono text-[10px] text-zinc-500">{el.num}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right: Element Switcher + Add Page */}
                <div className="flex items-center gap-1">
                  <div className="hidden xl:flex items-center gap-0.5">
                    {Object.values(EL).map(el => {
                      const block = scenePages.flat().find(b => b.id === activeBlockId);
                      const isActive = block?.type === el.type;
                      return (
                        <button key={el.type}
                          onClick={() => {
                            const pi = scenePages.findIndex(pg => pg.find(b => b.id === activeBlockId));
                            if (pi >= 0) changeBlockType(pi, activeBlockId, el.type);
                          }}
                          className={`px-1.5 py-1 rounded text-[10px] font-medium transition-colors ${isActive ? 'bg-[#222235] text-zinc-100 border border-[#3a3a4e]' : 'text-zinc-500 hover:text-zinc-300 hover:bg-[#15151e]'}`}>
                          {t('el.' + el.type)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="w-px h-4 bg-[#1c1c24] mx-1 hidden xl:block"></div>
                  <button onClick={addPage} className="px-2 h-7 rounded bg-[#12121a] hover:bg-[#1a1a24] text-zinc-400 text-[11px] font-mono flex items-center gap-1 border border-[#1c1c24]">
                    <i className="fas fa-plus text-[8px]"></i>{t('ws.addPage')}
                  </button>
                </div>
              </div>
            )}

            {/* Script Editor Area / Cover Page */}
            {isCoverActive ? (
              <CoverPageSheet
                cover={coverData}
                onUpdate={updateCover}
                onUploadPoster={uploadCoverPoster}
                onProceed={() => {
                  setIsCoverActive(false);
                  setActiveSceneIdx(0);
                  setActiveBlockId(scenes[0]?.pages[0]?.[0]?.id);
                }}
                t={t}
                lang={lang}
              />
            ) : (
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6" onClick={() => { setLinkPopoverBlockId(null); setAddTextDropdown(false); }}>
                {scenePages.map((pageBlocks, pageIdx) => (
                  <div key={pageIdx} className="a4-page-sheet animate-fade-in">
                    <div className="a4-page-header">
                      <span>{project.title} — {scene?.title?.substring(0, 40)}</span>
                      <span className="font-bold">{pageIdx + 1}.</span>
                    </div>

                    <div className="space-y-0.5">
                      {pageBlocks.map((block) => {
                        const isActive = activeBlockId === block.id;
                        const isHighlit = highlightedBlockId === block.id;
                        const isLinked = !!block.linkedShotId;
                        const linkedShot = sceneShots.find(s => s.id === block.linkedShotId);
                        const elDef = EL[block.type] || EL.ACTION;

                        return (
                          <div key={block.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveBlockId(block.id);
                              setActivePageIdx(pageIdx);
                              if (block.linkedShotId) {
                                setHighlightedShotId(block.linkedShotId);
                                cardRefs.current[block.linkedShotId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              }
                            }}
                            className={`script-block-wrapper ${isActive ? 'script-block-active' : ''} ${isHighlit ? 'linked-highlight' : isLinked ? 'linked-indicator' : ''}`}>

                            {/* Left Gutter Quick Add Button on Hover */}
                            <div className="absolute -left-6 top-1.5 z-10 script-gutter-add">
                              <button onClick={(e) => { e.stopPropagation(); insertBlock(pageIdx, block.id); }}
                                className="w-4 h-4 rounded-full bg-[#1c1c24] hover:bg-emerald-600/80 text-zinc-400 hover:text-white flex items-center justify-center text-[7px] border border-[#2a2a38] transition-colors"
                                title={lang === 'id' ? 'Sisipkan baris di bawah' : 'Insert line below'}>
                                <i className="fas fa-plus"></i>
                              </button>
                            </div>

                            {/* Active Block Controls */}
                            {isActive && (
                              <div className="absolute -top-3 right-1 z-10 flex items-center gap-1 bg-[#131318] border border-[#25252f] px-1.5 py-0.5 rounded shadow-lg text-[9px] font-mono text-zinc-500 select-none animate-fade-in">
                                <span className="text-zinc-300 font-bold">{t('el.' + block.type)}</span>
                                <span className="text-zinc-700">|</span>
                                <button onClick={(e) => { e.stopPropagation(); insertBlock(pageIdx, block.id); }}
                                  className="hover:text-emerald-400 flex items-center gap-0.5 px-1 rounded bg-[#18182a]">
                                  <i className="fas fa-plus text-[7px]"></i>{t('ws.insertBelow')}
                                </button>
                                <span className="text-zinc-700">|</span>
                                <button onClick={(e) => { e.stopPropagation(); moveBlock(pageIdx, block.id, -1); }} className="hover:text-zinc-100 px-0.5">▲</button>
                                <button onClick={(e) => { e.stopPropagation(); moveBlock(pageIdx, block.id, 1); }} className="hover:text-zinc-100 px-0.5">▼</button>
                                <span className="text-zinc-700">|</span>
                                <button onClick={(e) => { e.stopPropagation(); setLinkPopoverBlockId(linkPopoverBlockId === block.id ? null : block.id); }}
                                  className={`flex items-center gap-0.5 ${block.linkedShotId ? 'text-blue-400 font-bold' : 'hover:text-zinc-100'}`}>
                                  <i className="fas fa-link text-[8px]"></i>
                                  {block.linkedShotId ? linkedShot?.number || '?' : t('ws.linkShot')}
                                </button>
                                <span className="text-zinc-700">|</span>
                                <button onClick={(e) => { e.stopPropagation(); deleteBlock(pageIdx, block.id); }} className="hover:text-rose-400 px-0.5">✕</button>
                              </div>
                            )}

                            {/* Link Popover */}
                            {linkPopoverBlockId === block.id && (
                              <div className="absolute top-6 right-1 z-30 bg-[#131318] border border-[#25252f] rounded-lg p-2 shadow-2xl w-60 text-xs animate-scale-in"
                                onClick={e => e.stopPropagation()}>
                                <div className="flex items-center justify-between mb-1.5">
                                  <span className="text-[9px] font-mono uppercase text-zinc-500">{t('ws.linkShot')}</span>
                                  {block.linkedShotId && (
                                    <button onClick={() => linkShot(block.id, null)} className="text-[9px] text-rose-400 hover:underline">{t('ws.unlinkShot')}</button>
                                  )}
                                </div>
                                <div className="space-y-1 max-h-40 overflow-y-auto">
                                  {sceneShots.length === 0 ? (
                                    <p className="text-zinc-600 text-[10px] py-2 text-center">{t('ws.noShots')}</p>
                                  ) : sceneShots.map(s => (
                                    <button key={s.id} onClick={() => linkShot(block.id, s.id)}
                                      className={`w-full text-left p-1.5 rounded flex items-center gap-2 hover:bg-[#1a1a24] ${block.linkedShotId === s.id ? 'bg-[#18182a] text-zinc-100 border border-[#2a2a3a]' : 'text-zinc-400'}`}>
                                      <div className="w-8 h-5 rounded bg-[#1a1a24] flex items-center justify-center text-[9px] overflow-hidden flex-shrink-0">
                                        {s.image ? <img src={s.image} className="w-full h-full object-cover" /> : <i className="fas fa-camera text-zinc-600"></i>}
                                      </div>
                                      <div className="truncate">
                                        <div className="font-bold text-[10px]">{s.number}</div>
                                        <div className="text-[9px] text-zinc-500">{s.type}</div>
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Script Element Rendering */}
                            <div className={elDef.css}>
                              <textarea
                                ref={el => {
                                  textRefs.current[block.id] = el;
                                  if (el) {
                                    el.style.height = 'auto';
                                    el.style.height = el.scrollHeight + 'px';
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => {
                                  let val = e.target.value;
                                  if (block.type === 'SCENE_HEADING' || block.type === 'CHARACTER' || block.type === 'TRANSITION') val = val.toUpperCase();
                                  updateBlock(pageIdx, block.id, { content: val });
                                  adjustHeight(e);
                                }}
                                onFocus={() => { setActiveBlockId(block.id); setActivePageIdx(pageIdx); }}
                                onKeyDown={(e) => handleKey(e, pageIdx, block)}
                                placeholder={elDef.ph?.[lang] || ''}
                                rows={1}
                                className="script-editable-input"
                                spellCheck={false}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Multi-Element Quick Add Bar */}
                    <div className="script-quick-bar">
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id)}
                        className="script-quick-btn primary">
                        <i className="fas fa-plus text-[9px] text-emerald-400"></i>
                        <span>{lang === 'id' ? '+ Tambah Teks' : '+ Add Text'}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'ACTION')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">2</span>
                        <span>+ {t('el.ACTION')}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'CHARACTER')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">3</span>
                        <span>+ {t('el.CHARACTER')}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'DIALOGUE')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">5</span>
                        <span>+ {t('el.DIALOGUE')}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'SCENE_HEADING')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">1</span>
                        <span>+ {t('el.SCENE_HEADING')}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'PARENTHETICAL')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">4</span>
                        <span>+ {t('el.PARENTHETICAL')}</span>
                      </button>
                      <button onClick={() => insertBlock(pageIdx, pageBlocks[pageBlocks.length-1]?.id, 'TRANSITION')}
                        className="script-quick-btn">
                        <span className="text-zinc-500 font-mono text-[9px]">6</span>
                        <span>+ {t('el.TRANSITION')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* RIGHT: Storyboard Panel (Grouped by Scene) */}
          {showStoryboard && (
            <section className="w-[40%] bg-[#0a0a0d] flex flex-col min-h-0 overflow-hidden storyboard-panel animate-slide-in">
              {/* Storyboard Header */}
              <div className="h-11 border-b border-[#1c1c24] bg-[#0f0f12] px-4 flex items-center justify-between flex-shrink-0">
                <span className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <i className="fas fa-images text-zinc-500 text-[10px]"></i>
                  {t('ws.storyboard')}
                  <span className="text-[10px] font-mono text-zinc-500 bg-[#18182a] px-1.5 py-0.5 rounded">{sceneShots.length}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setShowAddShot(true)}
                    className="px-2.5 h-7 rounded-lg bg-[#18182a] hover:bg-[#222235] text-zinc-200 text-[11px] font-semibold border border-[#2a2a3a] flex items-center gap-1.5 transition-colors">
                    <i className="fas fa-plus text-[9px] text-emerald-400"></i>{t('ws.addShot')}
                  </button>
                </div>
              </div>

              {/* Storyboard Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Scene Group */}
                <div className="storyboard-group active-group p-3">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono bg-[#18182a] text-zinc-400 px-1.5 py-0.5 rounded border border-[#25252f]">
                        Scene {activeSceneIdx + 1}
                      </span>
                      <span className="text-[11px] text-zinc-400 truncate max-w-[200px]">{scene?.title?.substring(0, 30)}</span>
                    </div>
                    <button onClick={() => { if (sceneShots.length > 0) openClapper(sceneShots[0]); }}
                      className="text-[10px] text-zinc-500 hover:text-zinc-200 flex items-center gap-1 transition-colors"
                      title={t('ws.clapper')} disabled={sceneShots.length === 0}>
                      <i className="fas fa-clapperboard"></i>
                    </button>
                  </div>

                  {sceneShots.length === 0 ? (
                    <div className="text-center py-8">
                      <i className="fas fa-camera text-2xl text-zinc-700 mb-2"></i>
                      <p className="text-zinc-600 text-[11px]">{t('ws.noShots')}</p>
                      <button onClick={() => setShowAddShot(true)}
                        className="mt-2 text-[11px] text-zinc-400 hover:text-zinc-200 underline">{t('ws.addShot')}</button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {sceneShots.map(shot => (
                        <div key={shot.id} ref={el => cardRefs.current[shot.id] = el}
                          onClick={() => handleCardClick(shot)}
                          className={`shot-card group ${highlightedShotId === shot.id ? 'active-shot' : ''}`}>
                          <div className="relative">
                            {shot.image ? (
                              <img src={shot.image} alt={shot.number} className="shot-card-image" />
                            ) : (
                              <div className="shot-card-image flex items-center justify-center text-zinc-600">
                                <i className="fas fa-image text-lg"></i>
                              </div>
                            )}
                            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={(e) => { e.stopPropagation(); setEditingShot({...shot}); }}
                                className="w-5 h-5 rounded bg-black/60 text-zinc-200 flex items-center justify-center text-[9px] hover:bg-black/80">
                                <i className="fas fa-pen"></i>
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); if(confirm(t('ws.delShot') + '?')) deleteShot(shot.id); }}
                                className="w-5 h-5 rounded bg-black/60 text-rose-400 flex items-center justify-center text-[9px] hover:bg-black/80">
                                <i className="fas fa-trash"></i>
                              </button>
                            </div>
                            <label className="absolute bottom-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                              <div className="w-5 h-5 rounded bg-black/60 text-zinc-200 flex items-center justify-center text-[9px] hover:bg-black/80">
                                <i className="fas fa-camera"></i>
                              </div>
                              <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadImage(shot.id, e)} />
                            </label>
                          </div>
                          <div className="p-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-zinc-200">{shot.number}</span>
                              <span className="text-[9px] text-zinc-500 font-mono">{shot.type.split(' ')[0]}</span>
                            </div>
                            <div className="text-[9px] text-zinc-500 mt-0.5 truncate">{shot.camera} • {shot.lens}</div>
                            {(() => {
                              const count = scenePages.reduce((acc, pg) => acc + pg.filter(b => b.linkedShotId === shot.id).length, 0);
                              return (
                                <div className="mt-1 flex items-center gap-1 text-[9px] font-mono">
                                  <i className="fas fa-link text-[7px] text-zinc-600"></i>
                                  <span className={count > 0 ? "text-blue-400" : "text-zinc-600"}>
                                    {count > 0 ? `${count} ${lang === 'id' ? 'baris naskah' : 'linked lines'}` : (lang === 'id' ? 'Belum ditautkan' : 'No links')}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Linked Lines Summary (Interactive) */}
                  {sceneShots.length > 0 && (() => {
                    const links = [];
                    scenePages.forEach(pg => pg.forEach(b => {
                      if (b.linkedShotId) {
                        const sh = sceneShots.find(s => s.id === b.linkedShotId);
                        if (sh) links.push({ blockId: b.id, shotId: sh.id, shotNum: sh.number, text: b.content.substring(0, 55), type: b.type });
                      }
                    }));
                    if (links.length === 0) {
                      return (
                        <div className="mt-3 pt-3 border-t border-[#1c1c24] text-center py-2">
                          <div className="text-[10px] text-zinc-500">
                            💡 <span className="text-zinc-400 font-medium">{lang === 'id' ? 'Tips:' : 'Tip:'}</span> {lang === 'id' ? 'Pilih teks di editor lalu klik "Tautkan" untuk menghubungkan naskah ke shot.' : 'Select script text and click "Link" to connect it with a shot.'}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="mt-3 pt-3 border-t border-[#1c1c24]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[9px] font-mono uppercase text-zinc-500 font-semibold">{t('ws.linkedLines')}</span>
                          <span className="text-[9px] font-mono text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{links.length}</span>
                        </div>
                        <div className="space-y-1 max-h-36 overflow-y-auto">
                          {links.map((l, i) => (
                            <div key={i}
                              onClick={() => {
                                setActiveBlockId(l.blockId);
                                setHighlightedBlockId(l.blockId);
                                setHighlightedShotId(l.shotId);
                                setTimeout(() => {
                                  textRefs.current[l.blockId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  textRefs.current[l.blockId]?.focus();
                                }, 50);
                              }}
                              className="flex items-start gap-2 text-[10px] p-1.5 rounded hover:bg-[#15151e] cursor-pointer transition-colors group border border-transparent hover:border-[#25252f]"
                              title={lang === 'id' ? 'Klik untuk lompat ke baris ini di naskah' : 'Click to jump to this script line'}>
                              <span className="text-blue-400 font-mono font-bold flex-shrink-0 group-hover:underline">{l.shotNum}</span>
                              <span className="text-zinc-600">←</span>
                              <span className="text-zinc-300 truncate">
                                <span className="text-[8px] font-mono text-zinc-500 uppercase mr-1">[{t('el.' + l.type)}]</span>
                                "{l.text}..."
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Clapperboard Button */}
                {sceneShots.length > 0 && (
                  <button onClick={() => openClapper(sceneShots[0])}
                    className="w-full py-2.5 rounded-lg bg-[#0f0f12] hover:bg-[#15151e] border border-[#1c1c24] text-zinc-400 text-[11px] font-semibold flex items-center justify-center gap-2 transition-colors">
                    <i className="fas fa-clapperboard"></i>{t('ws.clapper')}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Shot Drawer */}
      {shotDrawer && (
        <div className="fixed right-0 top-0 bottom-0 w-[340px] bg-[#0f0f12] border-l border-[#1c1c24] z-40 shadow-2xl animate-slide-in overflow-y-auto">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#1c1c24] bg-[#0b0b0e] sticky top-0 z-10">
            <span className="text-sm font-semibold text-zinc-100">{shotDrawer.number} — {t('ws.shotDetail')}</span>
            <button onClick={() => setShotDrawer(null)} className="text-zinc-500 hover:text-zinc-200"><i className="fas fa-times text-xs"></i></button>
          </div>
          <div className="p-4 space-y-4">
            {shotDrawer.image ? (
              <img src={shotDrawer.image} className="w-full h-40 object-cover rounded-lg border border-[#1c1c24]" />
            ) : (
              <div className="w-full h-40 bg-[#15151e] rounded-lg border border-[#1c1c24] flex items-center justify-center text-zinc-600"><i className="fas fa-image text-3xl"></i></div>
            )}
            {[
              ['Shot', shotDrawer.number], ['Type', shotDrawer.type], ['Camera', shotDrawer.camera],
              ['Lens', shotDrawer.lens], ['Location', shotDrawer.location], ['Description', shotDrawer.description],
            ].map(([label, val]) => (
              <div key={label}>
                <div className="text-[9px] font-mono uppercase text-zinc-500 mb-0.5">{label}</div>
                <div className="text-xs text-zinc-300">{val || '—'}</div>
              </div>
            ))}
            {shotDrawer.specs && (
              <div>
                <div className="text-[9px] font-mono uppercase text-zinc-500 mb-1">Specs</div>
                <div className="grid grid-cols-2 gap-1">
                  {Object.entries(shotDrawer.specs).map(([k,v]) => (
                    <div key={k} className="text-[10px] bg-[#15151e] rounded px-2 py-1 border border-[#1c1c24]">
                      <span className="text-zinc-500">{k}: </span><span className="text-zinc-300">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button onClick={() => { setEditingShot({...shotDrawer}); }}
                className="flex-1 py-2 rounded-lg bg-[#18182a] hover:bg-[#222235] text-zinc-200 text-[11px] font-semibold border border-[#2a2a3a] transition-colors">
                <i className="fas fa-pen mr-1.5"></i>{t('ws.editShot')}
              </button>
              <button onClick={() => openClapper(shotDrawer)}
                className="flex-1 py-2 rounded-lg bg-[#18182a] hover:bg-[#222235] text-zinc-200 text-[11px] font-semibold border border-[#2a2a3a] transition-colors">
                <i className="fas fa-clapperboard mr-1.5"></i>{t('ws.clapper')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Shot Modal */}
      <Modal open={showAddShot} onClose={() => setShowAddShot(false)} title={t('ws.addShot')}>
        <form onSubmit={addShot} className="space-y-3">
          {[
            { key: 'number', label: 'Shot #', ph: 'Shot 1A' },
            { key: 'location', label: 'Location', ph: 'Studio / Lokasi' },
            { key: 'description', label: 'Description', ph: 'Deskripsi komposisi shot...', textarea: true },
          ].map(f => (
            <div key={f.key}>
              <label className="text-[10px] text-zinc-500 uppercase font-mono mb-1 block">{f.label}</label>
              {f.textarea ? (
                <textarea value={newShotForm[f.key]} onChange={e => setNewShotForm(p => ({...p, [f.key]: e.target.value}))} placeholder={f.ph} rows={2}
                  className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#38384a] resize-none" />
              ) : (
                <input value={newShotForm[f.key]} onChange={e => setNewShotForm(p => ({...p, [f.key]: e.target.value}))} placeholder={f.ph}
                  className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#38384a]" />
              )}
            </div>
          ))}
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'type', label: 'Shot Type', options: CX.SHOT_TYPES },
              { key: 'camera', label: 'Camera', options: CX.CAMERAS },
              { key: 'lens', label: 'Lens', options: CX.LENSES },
            ].map(f => (
              <div key={f.key}>
                <label className="text-[10px] text-zinc-500 uppercase font-mono mb-1 block">{f.label}</label>
                <select value={newShotForm[f.key]} onChange={e => setNewShotForm(p => ({...p, [f.key]: e.target.value}))}
                  className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-2 py-2 text-xs text-zinc-100 outline-none">
                  {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddShot(false)} className="px-4 py-2 text-xs text-zinc-400">{t('common.cancel')}</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#222235] hover:bg-[#2a2a40] text-zinc-100 text-xs font-semibold border border-[#3a3a4e]">
              <i className="fas fa-plus mr-1.5"></i>{t('ws.addShot')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Shot Modal */}
      <Modal open={!!editingShot} onClose={() => setEditingShot(null)} title={t('ws.editShot')}>
        {editingShot && (
          <div className="space-y-3">
            {[
              { key: 'number', label: 'Shot #' },
              { key: 'location', label: 'Location' },
              { key: 'description', label: 'Description', textarea: true },
            ].map(f => (
              <div key={f.key}>
                <label className="text-[10px] text-zinc-500 uppercase font-mono mb-1 block">{f.label}</label>
                {f.textarea ? (
                  <textarea value={editingShot[f.key] || ''} onChange={e => setEditingShot(p => ({...p, [f.key]: e.target.value}))} rows={2}
                    className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#38384a] resize-none" />
                ) : (
                  <input value={editingShot[f.key] || ''} onChange={e => setEditingShot(p => ({...p, [f.key]: e.target.value}))}
                    className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-3 py-2 text-xs text-zinc-100 outline-none focus:border-[#38384a]" />
                )}
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'type', options: CX.SHOT_TYPES },
                { key: 'camera', options: CX.CAMERAS },
                { key: 'lens', options: CX.LENSES },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-[10px] text-zinc-500 uppercase font-mono mb-1 block">{f.key}</label>
                  <select value={editingShot[f.key] || ''} onChange={e => setEditingShot(p => ({...p, [f.key]: e.target.value}))}
                    className="w-full bg-[#0f0f12] border border-[#25252f] rounded-lg px-2 py-2 text-xs text-zinc-100 outline-none">
                    {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditingShot(null)} className="px-4 py-2 text-xs text-zinc-400">{t('common.cancel')}</button>
              <button onClick={saveEditShot}
                className="px-5 py-2 rounded-lg bg-[#222235] hover:bg-[#2a2a40] text-zinc-100 text-xs font-semibold border border-[#3a3a4e]">
                <i className="fas fa-check mr-1.5"></i>{t('common.save')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Export Modal */}
      <Modal open={showExport} onClose={() => setShowExport(false)} title={t('ws.export')} width="w-[460px]">
        <div className="space-y-2">
          {[
            { mode: 'scriptOnly', icon: 'fa-file-lines', label: t('ws.scriptOnly'), desc: lang === 'id' ? 'Naskah format Hollywood standard murni (Aktor & Produser)' : 'Hollywood standard script format (Actors & Producers)' },
            { mode: 'avScript', icon: 'fa-film', label: t('ws.avScript'), desc: lang === 'id' ? 'Naskah + Storyboard Gallery + Camera & Supervisor Log' : 'Script + Storyboard Gallery + Camera & Supervisor Log' },
            { mode: 'storyBook', icon: 'fa-images', label: t('ws.storyBook'), desc: lang === 'id' ? 'Buku visual storyboard sutradara per shot, specs kamera & kutipan dialog' : 'Director visual storyboard book with camera specs & linked dialogues' },
          ].map(opt => (
            <button key={opt.mode} onClick={() => handleExport(opt.mode)}
              className="w-full p-3.5 rounded-lg bg-[#0f0f12] hover:bg-[#15151e] border border-[#1c1c24] hover:border-[#25252f] text-left transition-all flex items-start gap-3 group">
              <div className="w-8 h-8 rounded-lg bg-[#181824] border border-[#252535] flex items-center justify-center flex-shrink-0 text-zinc-400 group-hover:text-blue-400 transition-colors">
                <i className={`fas ${opt.icon} text-sm`}></i>
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors">{opt.label}</div>
                <div className="text-[10px] text-zinc-500 mt-0.5 leading-snug">{opt.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </Modal>

      {/* Delete Project Modal in Workspace */}
      <Modal open={showDeleteModal} onClose={() => setShowDeleteModal(false)} title={lang === 'id' ? 'Hapus Proyek' : 'Delete Project'} width="w-[420px]">
        <div className="space-y-4">
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300">
            <div className="w-9 h-9 rounded-lg bg-rose-500/20 flex items-center justify-center flex-shrink-0 text-rose-400 text-base">
              <i className="fas fa-trash"></i>
            </div>
            <div className="text-xs space-y-1">
              <div className="font-semibold text-rose-200 text-sm">
                {lang === 'id' ? 'Pindahkan proyek ke Tong Sampah?' : 'Move project to Trash?'}
              </div>
              <div className="text-zinc-400 leading-relaxed">
                {lang === 'id' ? 'Proyek' : 'Project'} <b className="text-zinc-200">"{project.title}"</b> {lang === 'id' ? 'akan dipindahkan ke tong sampah dan Anda akan dialihkan kembali ke Dashboard.' : 'will be moved to trash and you will be redirected to the Dashboard.'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1c1c24]">
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#181824] transition-colors">
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDeleteModal(false);
                if (onDelete) onDelete(project.id);
                navigate('#/dashboard');
              }}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg shadow-rose-900/30 transition-all cursor-pointer">
              <i className="fas fa-trash text-[11px]"></i>
              <span>{lang === 'id' ? 'Ya, Pindahkan ke Sampah' : 'Yes, Move to Trash'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Clapperboard Modal */}
      {showClapper && (
        <div className="modal-backdrop" onClick={() => setShowClapper(false)}>
          <div className="w-[600px] max-w-[95vw] animate-scale-in" onClick={e => e.stopPropagation()}>
            {/* Clapper Bar */}
            <div className="clapper-bar h-10 rounded-t-xl"></div>

            <div className={`bg-[#0a0a0d] border border-[#1c1c24] border-t-0 rounded-b-xl p-6 transition-all ${clapFlash ? 'bg-white' : ''}`}>
              {/* Title */}
              <div className="text-center mb-5">
                <h2 className="text-lg font-bold text-zinc-100">{t('clap.title')}</h2>
                <div className="timecode-display text-2xl font-mono text-rose-400 mt-1">{timecode}</div>
              </div>

              {/* Fields */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                {[
                  { label: t('clap.scene'), value: scene?.title?.substring(0, 20) || 'Scene 1' },
                  { label: t('clap.shot'), value: clapperShot?.number || 'Shot 1A' },
                  { label: t('clap.take'), value: 'Take ' + String(clapTake).padStart(2, '0') },
                  { label: t('clap.camera'), value: clapperShot?.camera || 'Sony FX3' },
                  { label: 'Lens', value: clapperShot?.lens || '35mm f/1.4' },
                  { label: t('clap.date'), value: new Date().toLocaleDateString() },
                ].map((f, i) => (
                  <div key={i} className="bg-[#131318] rounded-lg p-3 border border-[#1c1c24]">
                    <div className="text-[9px] font-mono uppercase text-zinc-500">{f.label}</div>
                    <div className="text-sm font-bold text-zinc-100 mt-0.5 truncate">{f.value}</div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <button onClick={() => setClapTake(p => p + 1)}
                  className="flex-1 py-3 rounded-lg bg-[#18182a] hover:bg-[#222235] border border-[#2a2a3a] text-zinc-200 text-sm font-semibold transition-colors">
                  {t('clap.nextTake')}
                </button>
                <button onClick={doClap}
                  className="flex-[2] py-3 rounded-lg bg-zinc-100 hover:bg-white text-black text-sm font-bold transition-all active:scale-95">
                  {t('clap.tap')}
                </button>
              </div>

              {/* Shot Selector */}
              <div className="mt-4 flex gap-1.5 overflow-x-auto py-1">
                {sceneShots.map(sh => (
                  <button key={sh.id} onClick={() => { setClapperShot(sh); setClapTake(1); }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-mono flex-shrink-0 border transition-colors ${
                      clapperShot?.id === sh.id ? 'bg-[#222235] text-zinc-100 border-[#3a3a4e]' : 'bg-[#0f0f12] text-zinc-500 border-[#1c1c24] hover:text-zinc-300'
                    }`}>
                    {sh.number}
                  </button>
                ))}
              </div>

              <button onClick={() => setShowClapper(false)} className="w-full mt-4 py-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors">{t('common.close')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ========================================================================
// MOUNT
// ========================================================================
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<CinexityApp />);
