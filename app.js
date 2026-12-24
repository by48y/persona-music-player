import { worlds, tracks, byId, moods, watch } from './catalog.js';
import { youtubePlayer } from './playback.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const view = $('#view'), shell = $('#shell'), dock = $('#dock');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const icons = {
  play: '<path fill="currentColor" stroke="none" d="M8 4.8a.8.8 0 0 0-1.2.7v13a.8.8 0 0 0 1.2.7l11-6.5a.8.8 0 0 0 0-1.4z"/>', pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  next: '<path d="m5 5 11 7-11 7zM19 5v14"/>', previous: '<path d="m19 5-11 7 11 7zM5 5v14"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  shuffle: '<path d="M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c4 0 6-12 10-12h5m-4-4 4 4-4 4"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4zm4 4a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  heart: '<path d="M20.8 8.5c0 5-8.8 10.1-8.8 10.1S3.2 13.5 3.2 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.8 1.5Z"/>',
  add: '<path d="M12 5v14M5 12h14"/>', remove: '<path d="m6 6 12 12m0-12L6 18"/>', arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>', back: '<path d="M20 12H5m6-6-6 6 6 6"/>', search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(`velvet:${key}`)) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(`velvet:${key}`, JSON.stringify(value)); } catch { /* optional storage */ } };
const knownIds = value => Array.isArray(value) ? value.filter(id => Object.hasOwn(byId, id)) : [];
const state = { track: null, queue: knownIds(read('queue', [])), favorites: new Set(knownIds(read('favorites', []))), shuffle: false, repeat: false, volume: Math.min(100, Math.max(0, Number(read('volume', 75)) || 0)), playing: false, status: '', history: [], query: '', mood: '' };
const persistQueue = () => { store('queue', state.queue); $('#queue-count').textContent = state.queue.length; };
persistQueue();

const player = youtubePlayer($('#youtube-frame'), {
  state(value) {
    if (!state.track) return;
    if (value === 0) {
      if (state.repeat) { player.seek(0); player.play(); } else advance();
      return;
    }
    state.playing = value === 1;
    state.status = ({1: 'Sedang diputar', 2: 'Dijeda', 3: 'Memuat lagu', 5: 'Siap diputar'})[value] || state.status;
    if (value === 1) message('');
    sync();
    tick();
  },
  error(code) {
    state.playing = false;
    state.status = 'Pemutaran bermasalah';
    message(code === 'api' ? 'YouTube tidak dapat dimuat. Periksa jaringan, lalu coba putar lagi.' : `YouTube tidak dapat memutar lagu ini di sini (${code}). Coba buka di YouTube.`);
    sync();
  },
  blocked() { state.status = 'Siap diputar'; message('Browser menahan putar otomatis. Tekan Putar di pemutar atau video YouTube.'); sync(); },
});
player.setVolume(state.volume);

function message(text) { const node = $('#player-message'); node.textContent = text; node.hidden = !text; }
function button(action, label, glyph, id = '') { return `<button class="icon-btn" type="button" data-action="${action}" ${id ? `data-id="${id}"` : ''} aria-label="${label}" title="${label}">${icon(glyph)}</button>`; }
const back = (label, route) => `<a class="back" href="#${route}">${icon('back')}${label}</a>`;
const worldName = id => `Persona ${worlds[id].n} ${worlds[id].name}`;
function route() {
  const [page, world] = location.hash.slice(1).split('/');
  if ((page === 'station' || page === 'player') && Object.hasOwn(worlds, world)) return { page, world };
  return { page: ['favorites','queue','about'].includes(page) ? page : 'home' };
}
function go(target, focus = true) {
  if (location.hash !== `#${target}`) history.pushState(null, '', `#${target}`);
  render(focus);
}
window.addEventListener('hashchange', () => render(true));

function home() {
  return `<section class="home fade-in"><div class="home-intro"><div class="eyebrow"><i></i> VELVET ROOM / STASIUN MUSIK</div><h1>PILIH<br>FREKUENSI<span>.</span></h1><p>Dari Dark Hour ke Midnight Channel, sampai hiruk-pikuk Shibuya. Pilih dunia dan putar soundtrack-nya.</p></div>
  <div class="stations-head"><span><b>01</b> / PILIH DUNIA</span><span>03 FREKUENSI TERSEDIA</span></div><div class="stations">${Object.entries(worlds).map(([key,w]) => `<a href="#station/${key}" class="station ${key}" style="--art:url('${w.card}');--position:${w.position}"><span class="station-art" aria-hidden="true"></span><span class="station-index"><span>${w.freq} FM</span><span>0${w.n}</span></span><span class="station-body"><small>${w.place}</small><strong>Persona ${w.n}</strong><em>${w.name}</em></span><span class="station-foot"><span>${tracks.filter(t => t.world === key).length} LAGU</span><span class="station-arrow">${icon('arrow')}</span></span></a>`).join('')}</div></section>`;
}
function station(key) {
  const w = worlds[key];
  const letters = key === 'p5' ? [...w.name.toUpperCase()].map(c => `<span>${c}</span>`).join('') : w.name;
  return `<article class="world ${key}"><div class="world-hero" style="--scene:url('${w.scene}')"><div class="scene" aria-hidden="true"></div><div class="world-fx" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="hero-content">${back('Pilih dunia','home')}<div class="hero-copy"><div class="frequency">${w.freq} FM / ${w.place}</div><h1>Persona ${w.n}<br><em aria-label="${w.name}">${letters}</em></h1><p>${w.line}</p></div></div><span class="scene-credit">${w.tag} / ${w.freq}</span></div>
  <section class="library" aria-labelledby="track-heading"><div class="section-heading"><div><div class="eyebrow">ARSIP ${w.n} / ${w.place}</div><h2 id="track-heading">Daftar lagu</h2></div><span class="result-count" id="result-count" aria-live="polite"></span></div>
  <div class="filters"><label class="search">${icon('search')}<span class="sr">Cari lagu</span><input type="search" id="search" placeholder="Cari judul atau penyanyi…"></label><label class="mood"><span class="sr">Saring suasana</span><select id="mood"><option value="">Semua suasana</option>${moods.map(m => `<option>${m}</option>`).join('')}</select></label></div><div id="track-list"></div></section></article>`;
}
function row(t, i, queue) {
  const current = state.track?.id === t.id;
  return `<li class="track-row ${t.world}${current ? ' current' : ''}" style="--order:${i}"><button class="track-trigger" data-action="select" data-id="${t.id}" ${queue ? `data-index="${i}"` : ''} ${current ? 'aria-current="true"' : ''}><span class="track-num">${String(i+1).padStart(2,'0')}</span><span class="track-copy"><strong>${t.title}</strong><small>${t.album} · ${t.artist}</small></span><span class="track-mood">${t.mood}</span><span class="track-play">${icon('play')}</span></button>${button('favorite','Favorit','heart',t.id)}${queue ? `<button class="icon-btn" data-action="remove-queue" data-index="${i}" aria-label="Hapus dari antrean">${icon('remove')}</button>` : button('enqueue','Tambahkan ke antrean','add',t.id)}</li>`;
}
function list() {
  const {page, world} = route(), node = $('#track-list');
  if (!node) return;
  const search = state.query.trim().toLocaleLowerCase('id');
  const items = page === 'queue' ? state.queue.map(id => byId[id]) : page === 'favorites' ? tracks.filter(t => state.favorites.has(t.id)) : tracks.filter(t => t.world === world && (!state.mood || t.mood === state.mood) && `${t.title} ${t.artist} ${t.album}`.toLocaleLowerCase('id').includes(search));
  if ($('#result-count')) $('#result-count').textContent = `${items.length} LAGU`;
  node.innerHTML = items.length ? `<ol class="tracks">${items.map((t,i) => row(t,i,page === 'queue')).join('')}</ol>` : `<p class="empty">${({queue:'Antrean kosong. Tekan + di daftar lagu untuk menambahkan lagu.',favorites:'Belum ada lagu favorit. Tekan ikon hati untuk menyimpan lagu.',station:'Tidak ada lagu yang cocok. Coba kata kunci atau suasana lain.'})[page]}</p>`;
  sync();
}

const bars = `<div class="bars" aria-hidden="true">${Array.from({length: 16}, (_,i) => `<i style="--i:${i};--h:${22 + (i*31)%69}%"></i>`).join('')}</div>`;
function hardware(key, t) {
  const play = t ? `<button class="device-play" data-action="play" aria-label="Putar">${icon('play')}</button>` : '';
  if (key === 'p3') return `<div class="device-stage mp3-stage" aria-label="MP3 player Makoto Yuki"><div class="shard"></div><div class="ripples" aria-hidden="true"><i></i><i></i><i></i></div><div class="bubbles" aria-hidden="true">${Array.from({length: 7},(_,i) => `<i style="--i:${i}"></i>`).join('')}</div><div class="mp3"><div class="mp3-label">S.E.E.S. <span>PORTABLE AUDIO</span></div><div class="mp3-screen"><small>♪ DIGITAL AUDIO</small>${bars}</div><div class="mp3-wheel">${play}</div><div class="mp3-mark">MAKOTO YUKI / 03</div></div></div>`;
  if (key === 'p4') return `<div class="device-stage tv-stage" aria-label="Televisi Midnight Channel"><div class="rainbow" aria-hidden="true"></div><span class="flower" aria-hidden="true">✿</span><div class="tv"><div class="tv-glass"><div class="tv-noise"></div><small>CH. ${t ? String(tracks.filter(x => x.world === key).indexOf(t)+1).padStart(2,'0') : '00'} <span>●</span></small>${bars}<div class="tv-caption">MIDNIGHT CHANNEL</div></div><div class="tv-buttons"><span class="knob"></span>${play}<span class="speaker"></span></div></div></div>`;
  return `<div class="device-stage tape-stage" aria-label="Kaset Phantom Thieves"><span class="tape-stars" aria-hidden="true">✦ ★</span><div class="cassette"><div class="tape-label"><b>PHANTOM</b><span>TYPE I / A</span></div><div class="tape-window"><i></i>${bars}<i></i></div><div class="tape-bottom"><span>90 MIN<br>STEREO</span>${play}<span>SHIBUYA<br>05.00 FM</span></div></div></div>`;
}
function playerView(key) {
  const w = worlds[key], t = state.track?.world === key ? state.track : null;
  return `<section class="player-view ${key}" style="--beat:${60 / (t?.bpm || 110)}s">${back('Daftar lagu',`station/${key}`)}<div class="player-heading"><div class="eyebrow">${w.freq} FM / ${w.tag}</div><h1>${w.device}</h1></div>${hardware(key,t)}
  <div class="deck-panel"><div class="now-heading"><div><div class="eyebrow">${t ? 'LAGU AKTIF' : 'SIAP MENDENGARKAN?'}</div><h2>${t?.title || worldName(key)}</h2>${t ? `<p>${t.artist} · ${t.album}</p>` : ''}</div>${t ? `<div class="now-actions">${button('favorite','Favorit','heart',t.id)}${button('enqueue','Tambahkan ke antrean','add',t.id)}</div>` : ''}</div>${t ? '<div class="transport" id="main-controls"></div>' : `<a class="outlined" href="#station/${key}">Pilih lagu ${icon('arrow')}</a>`}</div></section>`;
}
function secondary(page) {
  if (page === 'about') return `<article class="secondary fade-in">${back('Pilih dunia','home')}<div class="eyebrow">VELVET RADIO / KREDIT</div><h1>Tentang</h1><div class="about-copy"><p>Velvet Radio adalah proyek penggemar untuk belajar desain web dan integrasi pemutar. Ini bukan situs resmi dan tidak berafiliasi dengan ATLUS atau SEGA.</p><h2>Musik</h2><p>Musik diputar lewat YouTube IFrame API, dari <a href="https://www.youtube.com/@atlusgamemusic" target="_blank" rel="noopener">ATLUS GAME MUSIC</a> dan rekaman resmi yang didistribusikan oleh NexTone Inc. ke kanal Topic. Tidak ada berkas audio yang disimpan di situs ini.</p><ul>${tracks.map(t => `<li><a href="${watch(t.id)}" target="_blank" rel="noopener">${t.title}</a> · ${t.source}</li>`).join('')}</ul><h2>Visual</h2><p>Persona, karakter, logo dan cuplikan judul merupakan milik ATLUS/SEGA. Gambar dari paket referensi proyek: <a href="referensi-banyak/gambar/SUMBER-GAMBAR.md">daftar sumber gambar</a>. Ilustrasi perangkat dibuat untuk situs ini.</p><p>Gerak visual mengikuti waktu putar dengan tempo perkiraan, bukan analisis sinyal audio.</p></div></article>`;
  return `<article class="secondary fade-in">${back('Pilih dunia','home')}<div class="eyebrow">VELVET RADIO / KOLEKSI</div><div class="section-heading"><h1>${page === 'queue' ? 'Antrean' : 'Favorit'}</h1><span id="result-count" class="result-count" aria-live="polite"></span></div><div id="track-list"></div></article>`;
}

function transport(node) {
  node.append($('#transport').content.cloneNode(true));
  $$('[data-action]',node).forEach(b => b.innerHTML = icon(b.dataset.action));
  $('[data-icon]',node).innerHTML = icon('volume');
}
transport($('#dock-controls'));
function render(focus = false) {
  const {page, world} = route();
  const key = `${page}/${world || ''}`;
  if (render.key !== key) { state.query = ''; state.mood = ''; render.key = key; }
  shell.dataset.theme = world || 'home';
  $('#layout').classList.toggle('player-layout', page === 'player');
  dock.classList.toggle('compact-controls', page === 'player' && state.track?.world === world);
  view.innerHTML = page === 'home' ? home() : page === 'station' ? station(world) : page === 'player' ? playerView(world) : secondary(page);
  if ($('#main-controls')) transport($('#main-controls'));
  if ($('#search')) { $('#search').value = state.query; $('#mood').value = state.mood; }
  $$('nav button').forEach(b => b.dataset.action === page ? b.setAttribute('aria-current','page') : b.removeAttribute('aria-current'));
  list(); sync(); tick();
  if (focus) { view.focus({preventScroll: true}); window.scrollTo(0,0); }
}

function sync() {
  shell.dataset.playing = state.playing ? 'yes' : 'no';
  dock.hidden = !state.track;
  $('#layout').classList.toggle('has-dock', !!state.track);
  if (state.track) {
    dock.dataset.world = state.track.world;
    $('#play-status').textContent = state.status;
    $('#dock-title').textContent = state.track.title;
    $('#youtube-link').href = watch(state.track.id);
  }
  $$('button[data-action="play"]').forEach(b => {
    const label = state.playing ? 'Jeda' : 'Putar';
    if (b.getAttribute('aria-label') !== label || !b.firstChild) { b.setAttribute('aria-label', label); b.innerHTML = icon(state.playing ? 'pause' : 'play'); }
  });
  $$('[data-action="shuffle"], [data-action="repeat"]').forEach(b => b.setAttribute('aria-pressed', state[b.dataset.action]));
  $$('[data-action="favorite"]').forEach(b => b.setAttribute('aria-pressed', state.favorites.has(b.dataset.id)));
  $$('[data-control="volume"]').forEach(b => { if (b !== document.activeElement) b.value = state.volume; });
}

function start(t, {open = true, remember = true} = {}) {
  if (state.track && state.track !== t && remember) state.history.push(state.track.id);
  state.track = t; state.playing = false; state.status = 'Memuat lagu'; lastBeat = -1;
  message('');
  const page = route();
  if (open || page.page === 'player') go(`player/${t.world}`, open);
  else { list(); sync(); }
  player.load(t.id);
}
function advance() {
  if (!state.track) return;
  let next;
  if (state.queue.length) { next = byId[state.queue.shift()]; persistQueue(); }
  else {
    const pool = tracks.filter(t => t.world === state.track.world);
    const i = pool.indexOf(state.track);
    const other = pool.filter(t => t !== state.track);
    next = state.shuffle && other.length ? other[Math.floor(Math.random()*other.length)] : pool[(i+1)%pool.length];
  }
  start(next, {open:false});
}
function previous() {
  if (!state.track) return;
  if (player.read()[0] > 3) return player.seek(0);
  const pool = tracks.filter(t => t.world === state.track.world);
  start(byId[state.history.pop()] || pool[(pool.indexOf(state.track)+pool.length-1)%pool.length], {open:false, remember:false});
}
const time = seconds => `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
let lastBeat = -1;
function tick() {
  if (!state.track) return;
  const [current,duration] = player.read();
  $$('[data-control="seek"]').forEach(input => {
    input.disabled = duration <= 0;
    if (input.dataset.dragging) return;
    input.max = duration;
    input.value = current;
  });
  $$('[data-time]').forEach(span => { const value = time(span.dataset.time === 'current' ? current : duration); if (span.textContent !== value) span.textContent = value; });
  if (!state.playing || reducedMotion.matches) return;
  const beat = Math.floor(current * state.track.bpm/60);
  const stage = $('.device-stage');
  if (stage && beat !== lastBeat) {
    lastBeat = beat;
    [...stage.querySelectorAll('.bars i'), ...stage.querySelectorAll('.ripples')].forEach((bar,i) => {
      bar.getAnimations().forEach(animation => animation.cancel());
      bar.animate(bar.className === 'ripples' ? [{opacity:.75,transform:'scale(.92)'},{opacity:0,transform:'scale(1.12)'}] : [{transform:`scaleY(${.46+(i*13+beat*7)%9/13})`},{transform:'scaleY(.2)'}], {duration: Math.min(520, 60000/state.track.bpm), easing:'ease-out'});
    });
  }
}
setInterval(tick, 140);

document.addEventListener('click', e => {
  const anchor = e.target.closest('a[href^="#"]:not(.skip)');
  if (anchor && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); go(anchor.hash.slice(1)); return; }
  const b = e.target.closest('button[data-action]');
  if (!b) return;
  const { action, id, index } = b.dataset;
  if (['home','about','favorites','queue'].includes(action)) return go(action);
  switch (action) {
    case 'select': if (index !== undefined) { state.queue.splice(Number(index),1); persistQueue(); } start(byId[id]); break;
    case 'show-player': if (state.track) go(`player/${state.track.world}`); break;
    case 'close-player': player.close(); state.track = null; state.history = []; state.playing = false; render(true); break;
    case 'play': state.playing ? player.pause() : player.play(); break;
    case 'next': advance(); break;
    case 'previous': previous(); break;
    case 'shuffle': case 'repeat': state[action] = !state[action]; sync(); break;
    case 'favorite':
      state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
      store('favorites',[...state.favorites]);
      if (route().page === 'favorites') { list(); ($('[data-action="favorite"]',view) || view).focus({preventScroll:true}); } else sync();
      break;
    case 'enqueue': state.queue.push(id); persistQueue(); if (!reducedMotion.matches) b.animate([{transform:'scale(.83)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:260}); break;
    case 'remove-queue': state.queue.splice(Number(index),1); persistQueue(); list(); ($('[data-action="remove-queue"]',view) || view).focus({preventScroll:true}); break;
  }
});

document.addEventListener('input', ({target}) => {
  if (target.id === 'search') { state.query = target.value; list(); }
  if (target.dataset.control === 'volume') {
    state.volume = Number(target.value); player.setVolume(state.volume); store('volume',state.volume); sync();
  }
  if (target.dataset.control === 'seek') {
    target.dataset.dragging = 'yes';
    target.closest('.transport').querySelector('[data-time="current"]').textContent = time(Number(target.value));
  }
});
document.addEventListener('change', ({target}) => {
  if (target.id === 'mood') { state.mood = target.value; list(); }
  if (target.dataset.control === 'seek') { player.seek(Number(target.value)); delete target.dataset.dragging; }
});
document.addEventListener('pointercancel', ({target}) => { if (target.dataset?.dragging) delete target.dataset.dragging; });

let pointerFrame = 0;
view.addEventListener('pointermove', e => {
  if (reducedMotion.matches || pointerFrame) return;
  const card = e.target.closest('.station, .world-hero');
  if (!card) return;
  pointerFrame = requestAnimationFrame(() => {
    pointerFrame = 0;
    if (!card.isConnected) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx',`${(e.clientX-rect.left-rect.width/2)/rect.width*20}px`);
    card.style.setProperty('--my',`${(e.clientY-rect.top-rect.height/2)/rect.height*16}px`);
  });
}, {passive:true});
view.addEventListener('pointerout', e => {
  const card = e.target.closest('.station, .world-hero');
  if (card && !card.contains(e.relatedTarget)) { cancelAnimationFrame(pointerFrame); pointerFrame = 0; card.style.removeProperty('--mx'); card.style.removeProperty('--my'); }
});
render();