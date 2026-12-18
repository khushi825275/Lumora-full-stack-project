import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Aperture, Archive, ArrowDown, ArrowRight, Brush, Check, ChevronDown, ChevronRight,
  Clock3, Download, Edit3, Eraser, Flame, Heart, HelpCircle, ImagePlus, Info, Layers,
  Maximize2, Menu, Orbit, Palette, Plus, Save, Search, Settings2, SlidersHorizontal,
  Sparkles, Sun, Trash2, Wand, X,
} from 'lucide-react';
import './styles.css';

const STORAGE_KEY = 'lumora_scrapbook_fallback_v1';
const DB_NAME = 'lumora_memory_scrapbook_v1';
const DAY = 86400000;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const ago = (days) => Date.now() - days * DAY;

const starterMemories = [
  {
    id: 'sample-01', title: 'The last light of August', date: '2023-08-19', place: 'Somewhere by the sea', category: 'Places', note: 'The sky stayed gold long after we thought the day was over.', tags: ['summer', 'golden hour'], image: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1200&q=84', lastOpenedAt: ago(190), damage: 0, repair: 0, burn: 0, favorite: true, demo: true, brightness: 100, saturation: 100, contrast: 100, warmth: 0, rotation: -1.2,
  },
  {
    id: 'sample-02', title: 'A room full of Sunday', date: '2022-11-06', place: 'Home', category: 'Little things', note: 'Coffee going cold. Dust in the window. Nothing to rush towards.', tags: ['slow days', 'home'], image: 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1200&q=84', lastOpenedAt: ago(540), damage: 0, repair: 0, burn: 0, favorite: false, demo: true, brightness: 100, saturation: 100, contrast: 100, warmth: 0, rotation: 1.4,
  },
  {
    id: 'sample-03', title: 'Somewhere above the clouds', date: '2021-04-23', place: 'Window seat 14A', category: 'Dreams', note: 'A tiny blue world below us, and nowhere else we needed to be.', tags: ['in transit', 'blue'], image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=84', lastOpenedAt: ago(810), damage: 0, repair: 0, burn: 0, favorite: false, demo: true, brightness: 100, saturation: 100, contrast: 100, warmth: 0, rotation: -0.8,
  },
  {
    id: 'sample-04', title: 'The little things we kept', date: '2024-02-14', place: 'Old neighbourhood', category: 'People', note: 'No big occasion. Just all of us in one frame, by accident.', tags: ['friends', 'everyday'], image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=84', lastOpenedAt: ago(75), damage: 0, repair: 0, burn: 0, favorite: true, demo: true, brightness: 100, saturation: 100, contrast: 100, warmth: 0, rotation: 1.1,
  },
  {
    id: 'sample-05', title: 'After the rain', date: '2020-09-02', place: 'The old bridge', category: 'Milestones', note: 'We walked home in wet shoes and laughed the whole way.', tags: ['monsoon', 'walk'], image: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=84', lastOpenedAt: ago(1150), damage: 0, repair: 0, burn: 0, favorite: false, demo: true, brightness: 100, saturation: 100, contrast: 100, warmth: 0, rotation: 0.6,
  },
];

const defaultSettings = { decayRate: 0.12, timeScale: 1, heatRate: 3.6, showDust: true, filmGrain: true };

function openArchiveDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB is not available')); return; }
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('archive')) database.createObjectStore('archive', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open the local archive'));
  });
}

async function readArchiveFromDB() {
  const database = await openArchiveDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('archive', 'readonly');
    const request = transaction.objectStore('archive').get('current');
    request.onsuccess = () => { const payload = request.result?.payload || null; database.close(); resolve(payload); };
    request.onerror = () => { database.close(); reject(request.error || new Error('Could not read the local archive')); };
  });
}

async function writeArchiveToDB(payload) {
  const database = await openArchiveDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('archive', 'readwrite');
    transaction.objectStore('archive').put({ id: 'current', payload });
    transaction.oncomplete = () => { database.close(); resolve(); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error('Could not save the local archive')); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error('Archive save was interrupted')); };
  });
}

function readInitial() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return { memories: parsed.memories || starterMemories, settings: { ...defaultSettings, ...(parsed.settings || {}) } };
    }
  } catch (error) { console.warn('Could not read the local archive.', error); }
  return { memories: starterMemories, settings: defaultSettings };
}

function daysSince(timestamp, now = Date.now()) {
  return Math.max(0, (now - (timestamp || now)) / DAY);
}

function memoryHealth(memory, settings, now = Date.now()) {
  const aged = Math.max(0, daysSince(memory.lastOpenedAt, now) * settings.timeScale * settings.decayRate);
  return clamp(100 - (memory.damage || 0) - aged + (memory.repair || 0), 0, 100);
}

function memoryAge(memory) {
  return Math.floor(daysSince(memory.lastOpenedAt));
}

function formatAge(days) {
  if (days < 1) return 'just now';
  if (days < 30) return `${Math.round(days)} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  const years = days / 365;
  return `${years < 2 ? years.toFixed(1) : Math.floor(years)} years ago`;
}

function filterForHealth(health, memory) {
  const fade = 1 - health / 100;
  const brightness = (memory.brightness ?? 100) - fade * 17;
  const saturation = (memory.saturation ?? 100) - fade * 75;
  const sepia = Math.round(fade * 58 + (memory.warmth || 0));
  const contrast = (memory.contrast ?? 100) - fade * 13;
  return `brightness(${brightness}%) saturate(${saturation}%) sepia(${sepia}%) contrast(${contrast}%)`;
}

function App() {
  const initial = useMemo(readInitial, []);
  const [memories, setMemories] = useState(initial.memories);
  const [settings, setSettings] = useState(initial.settings);
  const [storageReady, setStorageReady] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All memories');
  const [sortBy, setSortBy] = useState('fading');
  const [search, setSearch] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [lightboxId, setLightboxId] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [now, setNow] = useState(Date.now());
  const [lightboxStarted, setLightboxStarted] = useState(null);
  const [lightboxBurn, setLightboxBurn] = useState(0);
  const [lightboxBaseBurn, setLightboxBaseBurn] = useState(0);
  const [brushMode, setBrushMode] = useState(false);
  const [brushSize, setBrushSize] = useState(34);
  const [colorStrength, setColorStrength] = useState(18);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await readArchiveFromDB();
        if (!cancelled && stored) {
          setMemories(Array.isArray(stored.memories) ? stored.memories : initial.memories);
          setSettings({ ...defaultSettings, ...(stored.settings || {}) });
        }
      } catch (error) {
        console.warn('Using browser storage fallback for this archive.', error);
      } finally {
        if (!cancelled) setStorageReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [initial]);

  useEffect(() => {
    if (!storageReady) return undefined;
    const snapshot = { memories, settings };
    const timer = window.setTimeout(() => {
      writeArchiveToDB(snapshot).catch((error) => {
        console.warn('IndexedDB save failed; trying local storage fallback.', error);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot)); }
        catch (fallbackError) { console.warn('Could not save the local archive.', fallbackError); }
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [memories, settings, storageReady]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!lightboxId || !lightboxStarted) return undefined;
    const timer = window.setInterval(() => {
      const elapsedMinutes = (Date.now() - lightboxStarted) / 60000;
      setLightboxBurn(clamp(lightboxBaseBurn + elapsedMinutes * settings.heatRate, 0, 95));
      setNow(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [lightboxId, lightboxStarted, lightboxBaseBurn, settings.heatRate]);

  const selectedMemory = memories.find((memory) => memory.id === lightboxId) || null;

  const visibleMemories = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    let list = memories.filter((memory) => {
      const matchesFilter = activeFilter === 'All memories' || (activeFilter === 'Favourites' ? memory.favorite : memory.category === activeFilter);
      const text = `${memory.title} ${memory.place || ''} ${memory.note || ''} ${(memory.tags || []).join(' ')} ${memory.category}`.toLowerCase();
      return matchesFilter && (!normalized || text.includes(normalized));
    });
    list = [...list];
    if (sortBy === 'fading') list.sort((a, b) => memoryHealth(a, settings, now) - memoryHealth(b, settings, now));
    if (sortBy === 'forgotten') list.sort((a, b) => memoryAge(b) - memoryAge(a));
    if (sortBy === 'oldest') list.sort((a, b) => new Date(a.date) - new Date(b.date));
    if (sortBy === 'newest') list.sort((a, b) => new Date(b.date) - new Date(a.date));
    if (sortBy === 'recent') list.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
    return list;
  }, [memories, activeFilter, search, sortBy, settings, now]);

  const averageHealth = memories.length ? Math.round(memories.reduce((sum, item) => sum + memoryHealth(item, settings, now), 0) / memories.length) : 100;
  const forgottenCount = memories.filter((item) => memoryAge(item) > 365).length;

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2400);
  };

  const persistMemory = (memory) => {
    setMemories((current) => {
      const exists = current.some((item) => item.id === memory.id);
      return exists ? current.map((item) => item.id === memory.id ? memory : item) : [memory, ...current];
    });
  };

  const openMemory = (memory) => {
    const health = memoryHealth(memory, settings, Date.now());
    const updated = { ...memory, damage: 100 - health, repair: 0, lastOpenedAt: Date.now() };
    persistMemory(updated);
    setLightboxId(memory.id);
    setLightboxStarted(Date.now());
    setLightboxBurn(memory.burn || 0);
    setLightboxBaseBurn(memory.burn || 0);
    setBrushMode(false);
  };

  const closeLightbox = () => {
    if (selectedMemory) {
      const heatDamage = clamp(lightboxBurn, 0, 95);
      persistMemory({ ...selectedMemory, burn: heatDamage, damage: clamp((selectedMemory.damage || 0) + heatDamage * 0.18, 0, 100), lastOpenedAt: Date.now() });
    }
    setLightboxId(null);
    setLightboxStarted(null);
    setLightboxBurn(0);
    setLightboxBaseBurn(0);
    setBrushMode(false);
  };

  const updateSelected = (patch) => {
    if (!selectedMemory) return;
    persistMemory({ ...selectedMemory, ...patch });
  };

  const toggleFavorite = (memory, event) => {
    event?.stopPropagation();
    persistMemory({ ...memory, favorite: !memory.favorite });
  };

  const removeMemory = (memory) => {
    if (!window.confirm(`Remove “${memory.title}” from this archive?`)) return;
    setMemories((current) => current.filter((item) => item.id !== memory.id));
    if (lightboxId === memory.id) { setLightboxId(null); setLightboxStarted(null); setLightboxBurn(0); setLightboxBaseBurn(0); setBrushMode(false); }
    setEditingMemory(null);
    notify('Memory removed from the archive');
  };

  const restoreSelected = () => {
    if (!selectedMemory) return;
    updateSelected({ damage: 0, repair: 0, burn: 0, lastOpenedAt: Date.now() });
    setLightboxBurn(0);
    setLightboxBaseBurn(0);
    setLightboxStarted(Date.now());
    setColorStrength(18);
    notify('Photo restored to full clarity');
  };

  const restoreColor = () => {
    if (!selectedMemory) return;
    updateSelected({ repair: clamp((selectedMemory.repair || 0) + colorStrength, 0, 100) });
    notify('Colour gently brought back');
  };

  const handleBrushClean = () => {
    if (!selectedMemory) return;
    updateSelected({ repair: clamp((selectedMemory.repair || 0) + 1.5, 0, 100) });
  };

  const randomMemory = () => {
    if (!memories.length) return;
    const picked = memories[Math.floor(Math.random() * memories.length)];
    openMemory(picked);
  };

  const exportArchive = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), settings, memories }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'lumora-memory-archive.json';
    anchor.click();
    URL.revokeObjectURL(url);
    notify('Archive export prepared');
  };

  return (
    <div className={`app-shell ${settings.filmGrain ? 'grain-on' : ''}`}>
      <div className="space-backdrop" aria-hidden="true">
        <div className="nebula nebula-one" /><div className="nebula nebula-two" />
        <div className="planet-art"><div className="planet-core" /><div className="planet-ring ring-one" /><div className="planet-ring ring-two" /><span className="planet-glow" /></div>
        <div className="star-dust" />
      </div>

      <header className="topbar">
        <a className="brand" href="#top" aria-label="Lumora home">
          <span className="brand-mark"><Orbit size={19} strokeWidth={1.6} /></span>
          <span><strong>LUMORA</strong><small>THE MEMORY SCRAPBOOK</small></span>
        </a>
        <nav className={`top-nav ${mobileMenu ? 'open' : ''}`}>
          <button className="nav-link active" onClick={() => { setActiveFilter('All memories'); setMobileMenu(false); }}><Archive size={15} /> Archive</button>
          <button className="nav-link" onClick={() => { setActiveFilter('Favourites'); setMobileMenu(false); }}><Heart size={15} /> Keepsakes</button>
          <button className="nav-link" onClick={() => { setSortBy('oldest'); setMobileMenu(false); }}><Clock3 size={15} /> Time capsule</button>
        </nav>
        <div className="top-actions">
          <button className="icon-button help-button" title="How Lumora works" onClick={() => setShowHelp(true)}><HelpCircle size={17} /></button>
          <button className="icon-button settings-trigger" title="Decay settings" onClick={() => setShowSettings(true)}><Settings2 size={17} /></button>
          <button className="mobile-menu icon-button" onClick={() => setMobileMenu((open) => !open)} aria-label="Toggle menu"><Menu size={20} /></button>
          <button className="add-button" onClick={() => setShowAdd(true)}><Plus size={16} /> <span>New memory</span></button>
        </div>
      </header>

      <main className="main-content" id="top">
        <section className="intro-row">
          <div className="intro-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> A PLACE FOR THE ALMOST FORGOTTEN</div>
            <h1>Some things are<br /><em>worth keeping</em> close.</h1>
            <p className="intro-subtitle">A living scrapbook of moments, dust, and stardust.<br className="desktop-break" /> Time may soften the edges. You don't have to let it.</p>
            <div className="intro-actions">
              <button className="primary-button" onClick={() => setShowAdd(true)}><ImagePlus size={17} /> Add a memory</button>
              <button className="text-button" onClick={randomMemory}><Sparkles size={15} /> Surprise me</button>
            </div>
          </div>
          <div className="orbit-note" aria-label="Memory archive illustration">
            <div className="orbit-note-stars"><span>✦</span><span>·</span><span>✧</span><span>·</span></div>
            <div className="orbit-note-ring" />
            <div className="orbit-note-planet"><span /></div>
            <div className="orbit-note-caption">MEMORIES<br /><i>in orbit</i></div>
            <div className="orbit-note-stamp">EST.<br />ALWAYS</div>
          </div>
        </section>

        <section className="stats-strip" aria-label="Archive statistics">
          <div className="stat-block"><span className="stat-icon"><Layers size={16} /></span><div><strong>{memories.length.toString().padStart(2, '0')}</strong><small>KEPT MOMENTS</small></div></div>
          <div className="stat-divider" />
          <div className="stat-block"><span className="stat-icon warm"><Aperture size={16} /></span><div><strong>{averageHealth}%</strong><small>AVERAGE CLARITY</small></div></div>
          <div className="stat-divider" />
          <div className="stat-block"><span className="stat-icon soft"><Clock3 size={16} /></span><div><strong>{forgottenCount.toString().padStart(2, '0')}</strong><small>WAITING TO BE FOUND</small></div></div>
          <div className="stats-note"><span className="pulse-dot" /> THE ARCHIVE IS ALIVE</div>
        </section>

        <section className="archive-section">
          <div className="section-heading">
            <div><div className="eyebrow muted"><span className="eyebrow-line" /> YOUR PERSONAL COLLECTION</div><h2>The <em>scrapbook</em></h2></div>
            <button className="settings-pill" onClick={() => setShowSettings(true)}><SlidersHorizontal size={15} /> Decay engine <span className="engine-dot" /></button>
          </div>

          <div className="archive-controls">
            <div className="filter-tabs">
              {['All memories', 'People', 'Places', 'Milestones', 'Little things', 'Dreams', 'Favourites'].map((filter) => (
                <button key={filter} className={`filter-tab ${activeFilter === filter ? 'selected' : ''}`} onClick={() => setActiveFilter(filter)}>{filter === 'Favourites' && <Heart size={12} />}{filter}</button>
              ))}
            </div>
            <div className="control-right">
              <label className="search-box"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a memory..." /></label>
              <label className="sort-box"><ArrowDown size={15} /><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort memories"><option value="fading">Fading fastest</option><option value="forgotten">Most forgotten</option><option value="oldest">Oldest first</option><option value="newest">Newest first</option><option value="recent">Recently opened</option></select><ChevronDown size={13} /></label>
            </div>
          </div>

          <div className="scrapbook-board">
            <div className="board-corner corner-top">✳ &nbsp; KEEP THESE CLOSE</div>
            <div className="board-date">A COLLECTION OF SMALL FOREVER THINGS <span>—</span> VOL. 01</div>
            {visibleMemories.length ? (
              <div className="memory-grid">
                {visibleMemories.map((memory, index) => {
                  const health = memoryHealth(memory, settings, now);
                  const age = memoryAge(memory);
                  return (
                    <article className={`memory-card card-${index % 5}`} key={memory.id}>
                      <div className="photo-wrap" onClick={() => openMemory(memory)} role="button" tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && openMemory(memory)}>
                        {memory.image ? <img src={memory.image} alt={memory.title} style={{ filter: filterForHealth(health, memory) }} loading="lazy" /> : <div className="note-card-preview"><span>✧</span><p>{memory.note}</p></div>}
                        <div className="photo-vignette" />
                        <div className="photo-dust" style={{ opacity: settings.showDust ? (1 - health / 100) * 0.7 : 0 }} />
                        <span className="photo-number">{String(index + 1).padStart(2, '0')}</span>
                        <button className={`favorite-toggle ${memory.favorite ? 'is-favorite' : ''}`} onClick={(event) => toggleFavorite(memory, event)} aria-label={memory.favorite ? 'Remove favourite' : 'Add favourite'}><Heart size={15} fill={memory.favorite ? 'currentColor' : 'none'} /></button>
                        <span className="view-photo"><Maximize2 size={13} /> OPEN MEMORY</span>
                        <div className="photo-health"><span>{Math.round(health)}% clarity</span><i><b style={{ width: `${health}%` }} /></i></div>
                      </div>
                      <div className="card-caption">
                        <div className="card-meta"><span>{new Date(`${memory.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase()}</span><span className="meta-dot">✦</span><span>{memory.category.toUpperCase()}</span></div>
                        <h3 onClick={() => openMemory(memory)}>{memory.title}</h3>
                        <p>{memory.place || 'A place remembered'}</p>
                        <div className="card-foot"><span><Clock3 size={11} /> {formatAge(age)}</span><button onClick={() => setEditingMemory(memory)} aria-label="Edit memory"><Edit3 size={13} /></button></div>
                      </div>
                      <span className="tape tape-one" /><span className="tape tape-two" />
                    </article>
                  );
                })}
                <button className="add-scrap" onClick={() => setShowAdd(true)}><span className="add-scrap-icon"><Plus size={21} /></span><strong>Pin a new moment</strong><small>There is room for one more.</small></button>
              </div>
            ) : (
              <div className="empty-board"><div className="empty-star">✧</div><h3>{search ? 'No memory found.' : 'This page is waiting for you.'}</h3><p>{search ? 'Try another word or clear your search.' : 'Add a photograph, a tiny note, or both. The first page is yours to fill.'}</p><button className="primary-button" onClick={() => { setSearch(''); setShowAdd(true); }}><Plus size={16} /> Add your first memory</button></div>
            )}
            <div className="board-footer"><span>HAND-KEPT · NEVER PERFECT · ALWAYS YOURS</span><span>✦ &nbsp; LUMORA ARCHIVE &nbsp; ✦</span><span>PAGE {String(Math.max(1, Math.ceil(visibleMemories.length / 6))).padStart(2, '0')}</span></div>
          </div>
        </section>

        <section className="bottom-note">
          <div className="bottom-quote-mark">“</div><p>Memory is a photograph time keeps trying to take back.</p><span>— A NOTE TO YOUR FUTURE SELF</span>
          <div className="bottom-note-art"><span>✧</span><span>·</span><span>✦</span><span>·</span><span>✧</span></div>
        </section>
      </main>

      <footer className="site-footer"><span>© LUMORA · YOUR PRIVATE LITTLE UNIVERSE</span><button onClick={exportArchive}><Download size={13} /> EXPORT ARCHIVE</button><span>MADE OF MEMORY & MOONLIGHT</span></footer>

      {showSettings && <SettingsPanel settings={settings} setSettings={setSettings} onClose={() => setShowSettings(false)} />}
      {showAdd && <MemoryEditor onClose={() => setShowAdd(false)} onSave={(memory) => { persistMemory(memory); setShowAdd(false); notify('A new memory has been pinned'); }} />}
      {editingMemory && <MemoryEditor memory={editingMemory} onClose={() => setEditingMemory(null)} onDelete={removeMemory} onSave={(memory) => { persistMemory(memory); setEditingMemory(null); notify('Memory details saved'); }} />}
      {selectedMemory && <Lightbox memory={selectedMemory} health={memoryHealth(selectedMemory, settings, now)} age={memoryAge(selectedMemory)} burn={lightboxBurn} heatRate={settings.heatRate} brushMode={brushMode} setBrushMode={setBrushMode} brushSize={brushSize} setBrushSize={setBrushSize} onClose={closeLightbox} onEdit={() => { const edited = { ...selectedMemory, burn: lightboxBurn, damage: clamp((selectedMemory.damage || 0) + lightboxBurn * 0.18, 0, 100), lastOpenedAt: Date.now() }; closeLightbox(); setEditingMemory(edited); }} onRestore={restoreSelected} onColorRestore={restoreColor} colorStrength={colorStrength} setColorStrength={setColorStrength} showDust={settings.showDust} onBrushClean={handleBrushClean} onUpdate={updateSelected} onRemove={() => removeMemory(selectedMemory)} />}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {toast && <div className="toast"><Check size={15} /> {toast}</div>}
    </div>
  );
}

function SettingsPanel({ settings, setSettings, onClose }) {
  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  return (
    <div className="modal-backdrop settings-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="settings-panel">
        <div className="panel-heading"><div><div className="eyebrow muted"><span className="eyebrow-line" /> THE LITTLE SCIENCE OF TIME</div><h2>Decay <em>engine</em></h2></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <p className="panel-intro">Choose how quickly your photographs age. Changes are visual and stay inside this browser.</p>
        <div className="setting-card"><div className="setting-title"><span className="setting-icon"><Clock3 size={16} /></span><div><strong>Time passing</strong><small>How fast the archive ages</small></div><b>{settings.timeScale}×</b></div><input type="range" min="1" max="40" step="1" value={settings.timeScale} onChange={(event) => update('timeScale', Number(event.target.value))} /><div className="range-ends"><span>REAL TIME</span><span>40× FASTER</span></div><p className="setting-explain">At {settings.timeScale}×, one real day feels like {settings.timeScale} days in the scrapbook.</p></div>
        <div className="setting-card"><div className="setting-title"><span className="setting-icon amber"><Aperture size={16} /></span><div><strong>Rate of decay</strong><small>Clarity lost per simulated day</small></div><b>{settings.decayRate.toFixed(2)}%</b></div><input type="range" min="0" max="3" step="0.02" value={settings.decayRate} onChange={(event) => update('decayRate', Number(event.target.value))} /><div className="range-ends"><span>NO DECAY</span><span>3% / DAY</span></div><p className="setting-explain">A faster rate means forgotten photographs fade sooner.</p></div>
        <div className="setting-card"><div className="setting-title"><span className="setting-icon orange"><Flame size={16} /></span><div><strong>Projector heat</strong><small>Lightbox singe per minute</small></div><b>{settings.heatRate.toFixed(1)}%</b></div><input type="range" min="0" max="18" step="0.2" value={settings.heatRate} onChange={(event) => update('heatRate', Number(event.target.value))} /><div className="range-ends"><span>COOL BULB</span><span>HOT LAMP</span></div><p className="setting-explain">Leave a photo open and watch its edges warm under the projector.</p></div>
        <div className="setting-toggles"><label><span><Sparkles size={15} /> Dust and film texture</span><input type="checkbox" checked={settings.showDust} onChange={(event) => update('showDust', event.target.checked)} /></label><label><span><Sun size={15} /> Grainy atmosphere</span><input type="checkbox" checked={settings.filmGrain} onChange={(event) => update('filmGrain', event.target.checked)} /></label></div>
        <button className="panel-done" onClick={onClose}><Check size={15} /> Keep these settings</button>
      </aside>
    </div>
  );
}

async function imageToDataUrl(file) {
  if (!file) return '';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 1500 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function MemoryEditor({ memory, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(memory?.title || '');
  const [date, setDate] = useState(memory?.date || new Date().toISOString().slice(0, 10));
  const [place, setPlace] = useState(memory?.place || '');
  const [category, setCategory] = useState(memory?.category || 'Little things');
  const [note, setNote] = useState(memory?.note || '');
  const [tags, setTags] = useState((memory?.tags || []).join(', '));
  const [image, setImage] = useState(memory?.image || '');
  const [fileName, setFileName] = useState('');
  const [favorite, setFavorite] = useState(memory?.favorite || false);
  const [brightness, setBrightness] = useState(memory?.brightness ?? 100);
  const [saturation, setSaturation] = useState(memory?.saturation ?? 100);
  const [contrast, setContrast] = useState(memory?.contrast ?? 100);
  const [warmth, setWarmth] = useState(memory?.warmth ?? 0);
  const [rotation, setRotation] = useState(memory?.rotation ?? 0);
  const [showImageTools, setShowImageTools] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const onFile = async (file) => {
    if (!file) return;
    try { setImage(await imageToDataUrl(file)); setFileName(file.name); }
    catch (error) { alert('That photo could not be opened. Try a JPG, PNG, or WEBP image.'); }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    const nextMemory = {
      id: memory?.id || `memory-${Date.now()}`,
      title: title.trim() || 'Untitled moment', date, place: place.trim(), category, note: note.trim(),
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean), image,
      lastOpenedAt: memory?.lastOpenedAt || Date.now(), damage: memory?.damage || 0, repair: memory?.repair || 0,
      burn: memory?.burn || 0, favorite, demo: false, brightness, saturation, contrast, warmth, rotation,
    };
    if (!image && !note.trim()) { alert('Add a photo or write a note before saving.'); setSaving(false); return; }
    onSave(nextMemory);
  };

  return (
    <div className="modal-backdrop editor-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="editor-modal" onSubmit={save}>
        <div className="editor-top"><div><div className="eyebrow muted"><span className="eyebrow-line" /> {memory ? 'MAKE IT YOURS' : 'PIN A NEW MOMENT'}</div><h2>{memory ? <>Edit the <em>memory</em></> : <>Keep this <em>moment</em></>}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
        <div className="editor-layout">
          <div className="editor-photo-column">
            <button type="button" className={`upload-dropzone ${image ? 'has-image' : ''}`} onClick={() => fileRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); onFile(event.dataTransfer.files?.[0]); }}>
              {image ? <><img src={image} alt="Selected memory" /><span className="replace-photo"><ImagePlus size={14} /> Replace photograph</span></> : <><span className="upload-icon"><ImagePlus size={23} /></span><strong>Drop a photograph here</strong><small>or click to browse your files</small><span className="upload-formats">JPG · PNG · WEBP</span></>}
            </button>
            <input ref={fileRef} className="hidden-input" type="file" accept="image/*" onChange={(event) => onFile(event.target.files?.[0])} />
            {fileName && <span className="file-name"><Check size={12} /> {fileName}</span>}
            <button type="button" className="image-tools-toggle" onClick={() => setShowImageTools((value) => !value)}><SlidersHorizontal size={14} /> Photo adjustments <ChevronDown size={13} className={showImageTools ? 'turn' : ''} /></button>
            {showImageTools && <div className="inline-image-tools">
              <RangeLine label="Brightness" value={brightness} min={60} max={140} suffix="%" onChange={setBrightness} />
              <RangeLine label="Saturation" value={saturation} min={0} max={180} suffix="%" onChange={setSaturation} />
              <RangeLine label="Contrast" value={contrast} min={60} max={150} suffix="%" onChange={setContrast} />
              <RangeLine label="Warmth" value={warmth} min={0} max={40} suffix="" onChange={setWarmth} />
              <RangeLine label="Rotation" value={rotation} min={-8} max={8} suffix="°" onChange={setRotation} />
            </div>}
          </div>
          <div className="editor-fields">
            <label className="field-label">A title for this moment<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="The day we got lost..." maxLength={65} /></label>
            <div className="field-row"><label className="field-label">Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label className="field-label">Galaxy<select value={category} onChange={(event) => setCategory(event.target.value)}><option>People</option><option>Places</option><option>Milestones</option><option>Little things</option><option>Dreams</option></select></label></div>
            <label className="field-label">Where did it happen?<input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="A place, a city, a feeling..." /></label>
            <label className="field-label">A little note<textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Write down what you don't want time to blur..." rows={4} maxLength={420} /></label>
            <label className="field-label">Tags <small className="field-hint">Separate with commas</small><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="summer, friends, blue hour" /></label>
            <button type="button" className={`favorite-field ${favorite ? 'selected' : ''}`} onClick={() => setFavorite((value) => !value)}><Heart size={15} fill={favorite ? 'currentColor' : 'none'} /> Keep in favourites</button>
          </div>
        </div>
        <div className="editor-footer">{memory && onDelete && <button type="button" className="delete-button" onClick={() => onDelete(memory)}><Trash2 size={14} /> Remove memory</button>}<div className="editor-footer-right"><button type="button" className="cancel-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={saving}><Save size={15} /> {memory ? 'Save changes' : 'Pin to scrapbook'}</button></div></div>
      </form>
    </div>
  );
}

function RangeLine({ label, value, min, max, suffix, onChange }) {
  return <label className="mini-range"><span>{label}</span><input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} /><b>{value}{suffix}</b></label>;
}

function DustCanvas({ enabled, brushSize, brushMode, onClean }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const lastClean = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const context = canvas.getContext('2d');
    context.scale(dpr, dpr);
    context.clearRect(0, 0, rect.width, rect.height);
    if (!enabled) return;
    for (let i = 0; i < Math.floor(rect.width * rect.height / 1700); i++) {
      const x = Math.random() * rect.width;
      const y = Math.random() * rect.height;
      const radius = Math.random() * 1.8 + 0.35;
      context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = `rgba(35, 26, 18, ${Math.random() * 0.22 + 0.04})`; context.fill();
    }
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * rect.width; const y = Math.random() * rect.height;
      context.fillStyle = `rgba(224, 205, 162, ${Math.random() * 0.13})`;
      context.fillRect(x, y, Math.random() * 22 + 3, Math.random() * 2 + 0.5);
    }
  }, [enabled]);

  const eraseAt = (event) => {
    if (!brushMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / rect.width;
    const context = canvas.getContext('2d');
    context.save(); context.globalCompositeOperation = 'destination-out';
    context.beginPath();
    context.arc((event.clientX - rect.left), (event.clientY - rect.top), brushSize / 2, 0, Math.PI * 2);
    context.fill(); context.restore();
    const stamp = Date.now();
    if (stamp - lastClean.current > 250) { lastClean.current = stamp; onClean?.(); }
  };

  return <canvas ref={canvasRef} className={`dust-canvas ${brushMode ? 'brush-active' : ''}`} onPointerDown={(event) => { drawing.current = true; event.currentTarget.setPointerCapture(event.pointerId); eraseAt(event); }} onPointerMove={(event) => drawing.current && eraseAt(event)} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} />;
}

function Lightbox({ memory, health, age, burn, heatRate, brushMode, setBrushMode, brushSize, setBrushSize, onClose, onEdit, onRestore, onColorRestore, colorStrength, setColorStrength, showDust, onBrushClean, onUpdate, onRemove }) {
  const imageStyle = { filter: filterForHealth(health, memory), transform: `rotate(${memory.rotation || 0}deg) scale(0.98)` };
  return (
    <div className="lightbox-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="lightbox-shell">
        <div className="lightbox-topbar"><div className="lightbox-brand"><span className="brand-mark small"><Orbit size={16} /></span><span>LUMORA <i>/</i> MEMORY VIEWER</span></div><div className="viewer-status"><span className="pulse-dot" /> PROJECTOR ACTIVE</div><div className="lightbox-top-actions"><button className="icon-button" title="Edit details" onClick={onEdit}><Edit3 size={16} /></button><button className="icon-button" title="Remove memory" onClick={onRemove}><Trash2 size={15} /></button><button className="icon-button close-lightbox" onClick={onClose} title="Close viewer"><X size={18} /></button></div></div>
        <div className="lightbox-main">
          <div className="viewer-stage">
            <div className="viewer-frame" style={{ '--burn': `${burn}%` }}>
              {memory.image ? <img className="viewer-image" src={memory.image} alt={memory.title} style={imageStyle} /> : <div className="note-only"><span>✧</span><p>{memory.note}</p></div>}
              {memory.image && <DustCanvas enabled={showDust} brushSize={brushSize} brushMode={brushMode} onClean={onBrushClean} />}
              <div className="singe-overlay" style={{ opacity: burn / 100 }} />
              <div className="film-scratch" />
              {brushMode && <div className="brush-hint"><Brush size={13} /> MOVE YOUR BRUSH OVER THE PHOTO TO WIPE AWAY DUST</div>}
            </div>
            <div className="viewer-caption"><div><span className="caption-date">{new Date(`${memory.date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} · {memory.place || 'Somewhere remembered'}</span><h2>{memory.title}</h2><p>{memory.note || 'A moment kept safe inside the archive.'}</p><div className="viewer-tags">{(memory.tags || []).map((tag) => <span key={tag}>#{tag}</span>)}</div></div><div className="viewer-caption-right"><span className="health-number">{Math.round(health)}<small>%</small></span><span>PHOTO CLARITY</span><div className="health-bar"><i style={{ width: `${health}%` }} /></div><span className="forgotten-label">Last opened {formatAge(age)}</span></div></div>
          </div>
          <aside className="restoration-rail">
            <div className="rail-title"><span>RESTORATION DESK</span><span className="rail-star">✳</span></div>
            <p className="rail-description">Small careful touches can bring a moment back into focus.</p>
            <div className="tool-section"><span className="tool-heading">01 — DUST & SURFACE</span><button className={`tool-button ${brushMode ? 'active' : ''}`} onClick={() => { setBrushMode((value) => !value); }}><span className="tool-button-icon"><Brush size={16} /></span><span><strong>Dust brush</strong><small>{brushMode ? 'Brush is ready — move over photo' : 'Scrub the dust away'}</small></span><span className="tool-state">{brushMode ? 'ON' : 'OFF'}</span></button>{brushMode && <label className="brush-size"><span>Brush size</span><input type="range" min="12" max="90" value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} /><b>{brushSize}px</b></label>}<button className="tool-button" onClick={() => { setBrushMode(false); }}><span className="tool-button-icon"><Eraser size={16} /></span><span><strong>Soft eraser</strong><small>Switch off the dust brush</small></span><ChevronRight size={14} /></button></div>
            <div className="tool-section"><span className="tool-heading">02 — COLOUR & TONE</span><div className="color-restore"><div><strong>Colour recovery</strong><small>Return some of the lost saturation</small></div><b>+{colorStrength}%</b></div><input className="color-range" type="range" min="5" max="40" step="1" value={colorStrength} onChange={(event) => setColorStrength(Number(event.target.value))} /><button className="restore-color-button" onClick={onColorRestore}><Palette size={14} /> Restore colour</button></div>
            <div className="tool-section"><span className="tool-heading">03 — THE WHOLE PHOTOGRAPH</span><div className="clarity-info"><span>Current clarity</span><strong>{Math.round(health)}%</strong></div><div className="clarity-track"><i style={{ width: `${health}%` }} /></div><button className="full-restore-button" onClick={onRestore}><Wand size={15} /> Restore to 100% clarity</button></div>
            <div className="projector-card"><div className="projector-top"><Flame size={14} /><span>PROJECTOR TEMPERATURE</span></div><div className="projector-readout"><strong>{Math.round(burn)}%</strong><span>EDGE SINGE</span></div><div className="projector-meter"><i style={{ width: `${burn}%` }} /></div><small>+{heatRate.toFixed(1)}% per minute while open</small></div>
            <p className="rail-footnote"><Info size={12} /> Restoration changes are saved in this browser only.</p>
          </aside>
        </div>
        <div className="viewer-bottom"><span><span className="bottom-star">✦</span> HANDLE WITH A LITTLE CARE</span><span>MEMORY {memory.id.slice(-2).toUpperCase()} <i>·</i> ARCHIVE COPY</span><button onClick={onClose}>Done <Check size={14} /></button></div>
      </div>
    </div>
  );
}

function HelpModal({ onClose }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="help-modal"><button className="icon-button help-close" onClick={onClose}><X size={18} /></button><div className="eyebrow muted"><span className="eyebrow-line" /> A FIELD GUIDE TO LUMORA</div><h2>Time leaves a mark.<br /><em>You can leave one back.</em></h2><div className="help-grid"><div><span>01</span><strong>The decay engine</strong><p>Photos slowly fade when left unopened. Change the time scale and decay rate to shape how quickly that happens.</p></div><div><span>02</span><strong>The projector effect</strong><p>Keep a photo open in the lightbox and the edges begin to singe, like a slide under a warm bulb.</p></div><div><span>03</span><strong>Restoration desk</strong><p>Use the dust brush, colour recovery, and full restoration tools to bring your photograph back.</p></div><div><span>04</span><strong>Your private archive</strong><p>Photos and notes stay in this browser’s IndexedDB archive. Export a JSON copy from the footer to keep a backup.</p></div></div><button className="primary-button help-done" onClick={onClose}>Back to the scrapbook <ArrowRight size={15} /></button></div></div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
