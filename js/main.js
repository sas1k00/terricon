// UI glue: screens, HUD, input, main loop.
import { Game } from './game.js';
import { render } from './render.js';
import { audio } from './audio.js';
import { sprites } from './sprites.js';
import { t, initLang, setLang, applyI18n } from './i18n.js';
import { LEVELS, W, H } from './levels.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const dpr = Math.min(window.devicePixelRatio || 1, 2);
cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

const game = new Game();
window.__nsn = { game, audio }; // handy for tests / debugging

// ------------------------------------------------------------ scores
const SCORE_KEY = 'nsn_scores';
function loadScores() { try { return JSON.parse(localStorage.getItem(SCORE_KEY) || '[]'); } catch (e) { return []; } }
function saveScore(score) {
  const list = loadScores(); const entry = { score, d: Date.now() };
  list.push(entry); list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 5);
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(top)); } catch (e) { /* ignore */ }
  return { top, entry };
}
function refreshBest() { const l = loadScores(); $('v-best').textContent = l.length ? l[0].score : 0; }

// ------------------------------------------------------------ screens
const screens = ['start', 'intro', 'pause', 'result'];
function show(name) { for (const s of screens) $('screen-' + s).classList.toggle('hidden', s !== name); }

let pendingLevel = 0, carry = 0;

function showIntro(i) {
  pendingLevel = i;
  game.loadLevel(i, carry);
  const L = LEVELS[i];
  $('intro-kicker').textContent = (i + 1) + ' / ' + LEVELS.length;
  $('intro-title').textContent = t(L.nameKey);
  $('intro-story').textContent = t(L.storyKey);
  audio.playMusic('menu');
  show('intro');
}
function startLevel() {
  audio.resume();
  show(null);
  audio.playMusic(LEVELS[pendingLevel].music);
  game.begin();
}

function onEnded(res) {
  const L = LEVELS[game.levelIndex];
  let mainAction;
  if (res.win && !res.last) {
    $('res-title').textContent = t('res_win');
    $('btn-res-main').textContent = t('res_next');
    mainAction = () => { carry = game.score; showIntro(game.levelIndex + 1); };
    $('res-top-wrap').classList.add('hidden');
  } else if (res.win) {
    $('res-title').textContent = t('res_victory');
    $('btn-res-main').textContent = t('res_again');
    mainAction = () => { carry = 0; showIntro(0); };
    renderTop(saveScore(game.score));
  } else {
    $('res-title').textContent = t('res_lose');
    $('btn-res-main').textContent = t('res_retry');
    mainAction = () => { showIntro(game.levelIndex); };
    renderTop(saveScore(game.score));
  }
  void L;
  $('res-level').textContent = res.levelScore;
  $('res-total').textContent = res.total;
  $('btn-res-main').onclick = () => { audio.sfx.click(); mainAction(); };
  refreshBest();
  audio.playMusic('menu');
  show('result');
}
function renderTop({ top, entry }) {
  $('res-top-wrap').classList.remove('hidden');
  const ol = $('res-top'); ol.innerHTML = '';
  if (!top.length) { const li = document.createElement('li'); li.textContent = t('res_none'); ol.appendChild(li); return; }
  top.forEach((e) => {
    const li = document.createElement('li'); li.textContent = e.score;
    if (e.d === entry.d) li.className = 'me';
    ol.appendChild(li);
  });
}

function toMenu() { carry = 0; game.loadLevel(0, 0); audio.playMusic('menu'); refreshBest(); show('start'); }

// ------------------------------------------------------------ game events -> sound
game.emit = (name, data) => {
  const s = audio.sfx;
  switch (name) {
    case 'rollStart': s.rollStart(); break;
    case 'rollStep': s.rollStep(data); break;
    case 'towerBuilt': s.place(); break;
    case 'trapBuilt': s.trap(); break;
    case 'repack': s.repack(); break;
    case 'throw': s.throw(); break;
    case 'hit': s.hit(); break;
    case 'kill': s.kill(); break;
    case 'slip': s.slip(); break;
    case 'leak': s.leak(); break;
    case 'melt': s.melt(); break;
    case 'crack': s.crack(); break;
    case 'wave': s.wave(); break;
    case 'boss': s.boss(); break;
    case 'deny': s.deny(); break;
    case 'win': s.win(); break;
    case 'lose': s.lose(); break;
    case 'ended': onEnded(data); break;
    default: break;
  }
};

// ------------------------------------------------------------ input
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); audio.resume();
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const p = toLogical(e); game.pointerDown(p.x, p.y);
});
cv.addEventListener('pointermove', (e) => { const p = toLogical(e); game.pointerMove(p.x, p.y); });
cv.addEventListener('pointerup', (e) => {
  const p = toLogical(e); game.pointerUp(p.x, p.y);
  if (e.pointerType !== 'mouse') game.pointer = null; // no lingering hover ring after a touch
});
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !game.roll) game.pointer = null; });
cv.addEventListener('pointercancel', () => game.cancel());
cv.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !game.crack() && game.state === 'playing') audio.sfx.deny(); }
  else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  else if (e.code === 'KeyM') toggleMute();
});

function togglePause() {
  if (game.state === 'playing') { game.cancel(); game.state = 'paused'; show('pause'); }
  else if (game.state === 'paused') { game.state = 'playing'; show(null); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'playing') togglePause(); });

function toggleMute() { audio.setMuted(!audio.isMuted()); $('btn-mute').textContent = audio.isMuted() ? '🔇' : '🔊'; }

// ------------------------------------------------------------ buttons
$('btn-play').onclick = () => { audio.resume(); audio.sfx.click(); carry = 0; showIntro(0); };
$('btn-go').onclick = () => { audio.sfx.click(); startLevel(); };
$('btn-resume').onclick = () => togglePause();
$('btn-pause').onclick = () => togglePause();
$('btn-pause-menu').onclick = () => { game.state = 'menu'; toMenu(); };
$('btn-res-menu').onclick = () => toMenu();
$('btn-mute').onclick = () => { audio.resume(); toggleMute(); };
$('btn-send').onclick = () => { if (!game.sendWave()) audio.sfx.deny(); };
$('btn-crack').onclick = () => { if (!game.crack()) audio.sfx.deny(); };
document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { setLang(b.dataset.lang); audio.sfx.click(); hudCache = {}; refreshIntro(); }; });
function refreshIntro() {
  if (!$('screen-intro').classList.contains('hidden')) {
    const L = LEVELS[pendingLevel]; $('intro-title').textContent = t(L.nameKey); $('intro-story').textContent = t(L.storyKey);
  }
}

// ------------------------------------------------------------ HUD
let hudCache = {};
function setText(el, key, val) { if (hudCache[key] !== val) { hudCache[key] = val; el.textContent = val; } }
function updateHud() {
  const L = game.level;
  setText($('v-lives'), 'lives', game.lives + '/' + L.lives);
  setText($('v-wave'), 'wave', game.waveIdx + '/' + L.waves.length);
  setText($('v-score'), 'score', String(game.score));
  let nw = '';
  if (game.state === 'playing') {
    if (game.countdown === null) nw = t('last_wave');
    else if (!game.countdownActive) nw = t('place_first');
    else nw = t('next_in', { s: Math.max(0, Math.ceil(game.countdown)) });
  }
  setText($('next-wave'), 'nw', nw);
  const canSend = game.state === 'playing' && game.countdown !== null;
  if (hudCache.send !== canSend) { hudCache.send = canSend; $('btn-send').disabled = !canSend; $('btn-send').style.visibility = game.countdown === null && game.state === 'playing' ? 'hidden' : 'visible'; }
  const cd = game.crackCd, ready = cd <= 0 && game.state === 'playing';
  $('btn-crack').classList.toggle('ready', ready);
  $('crack-fill').style.width = (cd > 0 ? (cd / 22) * 100 : 0) + '%';
  const h = game.hint, hint = $('hint');
  const txt = h && game.state === 'playing' ? t(h.key) : '';
  if (hudCache.hint !== txt) { hudCache.hint = txt; hint.textContent = txt || ' '; hint.classList.toggle('off', !txt); }
}

// ------------------------------------------------------------ loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  game.update(dt);
  render(game, ctx, now / 1000);
  updateHud();
  requestAnimationFrame(frame);
}

initLang();
applyI18n();
refreshBest();
$('btn-mute').textContent = audio.isMuted() ? '🔇' : '🔊';
sprites.load().then(() => { /* placeholders are used until/unless sprites exist */ });
requestAnimationFrame(frame);
