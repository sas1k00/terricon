// Snow Avalanche — feel test.
// POV from the top of a snowy terricon: pack a snowball, aim, release; it rolls downhill,
// grows on fresh snow, shrinks on bare coal, and bowls over mice climbing toward the tree.
// Pseudo-3D: a 2D canvas with a stylised perspective, so every object can be a flat 2D sprite.
import { audio } from '../js/audio.js';

// ------------------------------------------------------------------ tuning
const L = 26;               // slope length (world units)
const HALF = 6;             // half width of the playable slope
const K = 3.2;              // perspective strength: far scale = 1 / (1 + K)
const NX = 16, NZ = 40;     // snow grid resolution
const CW = (HALF * 2) / NX, CD = L / NZ;
const GAME_TIME = 210;      // seconds until the midnight bell (jam brief: a session must last 3–10 min)
const CLOCK_START = 18;      // the HUD clock runs CLOCK_START:00 -> 00:00 (midnight bell) over GAME_TIME
const TS = GAME_TIME / 150; // the schedule below was tuned for 150 s; every timing is stretched by TS
// difficulty levels: everything else in the game is tuned for 'normal'
const DIFFS = {
  easy:   { regen: 1.6, lives: 14, spawn: 1.35, speed: 0.85, kingHp: 2, pack: -1 },
  normal: { regen: 1.2, lives: 10, spawn: 1.0,  speed: 1.0,  kingHp: 3, pack: 0 },
  hard:   { regen: 1.0, lives: 7,  spawn: 0.8,  speed: 1.12, kingHp: 4, pack: 1 },
};
let diff = 'normal';
try { const d = localStorage.getItem('nsn_pov_diff'); if (DIFFS[d]) diff = d; } catch (e) { /* ignore */ }
const D = () => DIFFS[(S && S.diff) || diff];
const LIVES = DIFFS.normal.lives; // kept for reference; a night uses D().lives
// mice looked tiny on phones: draw them bigger (more on small screens) and grow the hitbox a bit so a hit matches what you see
const MOUSE_HIT = 1.15;
const mouseVis = () => (Math.min(W, H) < 500 ? 1.35 : 1.15);
const SUPPLY_MAX = 12, SUPPLY_REGEN = 1.2; // snow per second: empty -> full in 10 s (snowfall doubles it)
// price of a ball by size: smallest = 1 snow, largest = 6; grows faster than linearly so big balls are a real decision
const COST_MIN = 1, COST_MAX = 6, COST_CURVE = 1.4;
function ballCost(r) { const x = Math.max(0, Math.min(1, (r - BALL.minR) / (BALL.maxPackR - BALL.minR))); return COST_MIN + (COST_MAX - COST_MIN) * x ** COST_CURVE; }
function radiusFor(cost) { const x = Math.max(0, Math.min(1, (cost - COST_MIN) / (COST_MAX - COST_MIN))) ** (1 / COST_CURVE); return BALL.minR + x * (BALL.maxPackR - BALL.minR); }
const BALL = {
  minR: 0.45, maxPackR: 1.3, packRate: 0.75, // radius grows packRate/s while you hold; price follows ballCost()
  v0: 6.5, gravity: 4.2, drag: 0.12, maxV: 16,
  grow: 0.06,               // volume gained per unit rolled on full snow
  chip: 0.02,               // volume lost per unit rolled on bare ground
  eat: 0.4,                 // snow removed from cells under the ball per unit rolled
};
const MICE = {
  m: { speed: 1.0, rad: 0.34, h: 0.9, score: 10 },
  t: { speed: 0.9, rad: 0.32, h: 0.9, score: 15 },  // torch-bearer: melts snow around him
  s: { speed: 0.8, rad: 0.38, h: 0.95, score: 25 }, // shield (pot lid): small balls shatter on it
  h: { speed: 0.95, rad: 0.34, h: 0.95, score: 20, armor: 1 },             // thimble helmet: absorbs one hit
  z: { speed: 1.1, rad: 0.32, h: 0.9, score: 20, zig: 3.0 },               // skier: zigzags across the slope
  g: { speed: 0.85, rad: 0.42, h: 1.0, score: 15, split: 3 },              // gift box: bursts into 3 mouselings
  i: { speed: 1.35, rad: 0.24, h: 0.55, score: 5 },                         // mouseling
  j: { speed: 1.05, rad: 0.32, h: 0.9, score: 20, pole: true },            // jumper: vaults over the first small ball
  d: { speed: 0.95, rad: 0.34, h: 0.9, score: 25, dig: 7, digSpeed: 1.5 }, // Karaganda miner: tunnels until z < dig
  b: { speed: 0.85, rad: 0.36, h: 0.95, score: 30, drum: 2.4, buff: 1.45 },// drummer: speeds up mice nearby
  k: { speed: 3.0, rad: 0.32, h: 0.9, score: 30 },                         // skater: only during black ice, 3x a plain mouse
  K: { speed: 0.55, rad: 0.85, h: 1.8, score: 300, hp: 3 }, // Mouse King
};
// Every night gets its own random plan (makePlan): which special mice come, in what order and when, where the
// packs come from and in what formation, and when the King arrives with which escorts. Times are in the
// 150-s units the schedule was tuned in, stretched by TS. Night events (EVENTS) are separate.
const TIERS = [['t', 'h', 'z'], ['s', 'g', 'j'], ['d', 'b']];  // early / mid / late threats
const TIER_PICK = [2, 2, 1];                                     // how many of each tier a night features
const TIER_WINDOW = [[14, 42], [50, 90], [84, 99]];
const WEIGHT = { t: 2, h: 2.5, z: 2, s: 1.6, g: 1.6, j: 2, d: 1.8, b: 1.2 };
const PACK_WINDOW = [[8, 22], [36, 48], [62, 80], [116, 134]];
const FORMATIONS = ['wedge', 'line', 'column', 'blob'];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const between = (a, b) => a + Math.random() * (b - a);
function makePlan() {
  const unlock = [['m', 0, 5]]; // [type, night second it starts appearing, spawn weight]
  TIERS.forEach((tier, k) => {
    const picks = shuffle(tier.slice()).slice(0, TIER_PICK[k]);
    const [a, b] = TIER_WINDOW[k], span = (b - a) / picks.length;
    picks.forEach((ty, i) => unlock.push([ty, (a + span * i + Math.random() * span * 0.6) * TS, WEIGHT[ty]]));
  });
  const packs = PACK_WINDOW.map(([a, b], i) => ({ at: between(a, b) * TS, n: 5 + i + Math.floor(Math.random() * 2), form: FORMATIONS[Math.floor(Math.random() * FORMATIONS.length)] }));
  const specials = unlock.slice(1).map((u) => u[0]).filter((ty) => ty !== 'z');
  const escorts = [0, 1].map(() => (specials.length ? specials[Math.floor(Math.random() * specials.length)] : 'm'));
  return { unlock, packs, kingAt: between(102, 112) * TS, escorts };
}
const INTRO = ['t', 's', 'h', 'z', 'g', 'j', 'd', 'b', 'k'];          // types that get a "new mouse!" card
const ALMANAC = ['m', 't', 'h', 'z', 's', 'g', 'i', 'j', 'd', 'b', 'k', 'K'];
// build phases: [night second it starts at, seconds to build]. Mice freeze and the clock stops while you build.
const BUILDS = [[0, 20], [50, 12], [100, 12]].map(([at, dur]) => [at * TS, dur]);
const WAVES = BUILDS.length;
const MAX_PIECES = 8;
// random night events: one at a time, all four before any repeats; they never start in the tutorial,
// right before a build phase, or in the last seconds of the night
const EVENTS = ['snow', 'ice', 'dark', 'coal'];
const EV = { first: 40, dur: 18, gapMin: 20, gapMax: 28, lastStart: GAME_TIME - 20,
  snowRegen: 2, snowSlope: 0.08,        // snowfall: supply regen x2, slope refills ~7x faster
  iceMice: 1.6, iceAccel: 2.5, iceMaxV: 1.3, skaters: [4, 9, 14], // black ice
  coalEvery: 0.9 };                     // coal dust: a black patch lands this often (seconds)
const RAMP_VH = (vz) => 2.4 + vz * 0.15; // take-off speed: a short, predictable hop
// w = width across the slope, d = depth along the slope (world units)
const PIECES = {
  wall: { cost: 3, w: 2.2, d: 0.5, hp: 4 },  // blocks mice: they walk around or gnaw through; your ball crashes through
  ramp: { cost: 2, w: 1.6, d: 1.2 },          // launches balls; they land like an avalanche (hits everything nearby)
  ice:  { cost: 2, w: 1.0, d: 4.0, life: 60 },// guides + speeds up balls; mice slip and slide back once
};

// ------------------------------------------------------------------ i18n (tiny)
const STR = {
  ru: { feel: 'Прототип · проверка ощущений', title: 'Снежная лавина', sub: 'Щелкунчик держит вершину террикона. Мыши лезут к ёлке — продержись до полуночи!',
    how1: 'Зажми — лепи снежок (дольше держишь — больше ком)', how2: 'Веди мышью или пальцем — целься', how3: 'Отпусти — ком катится вниз: растёт на белом снегу, тает на чёрном угле', coal: 'Чёрное — уголь: тут ком тает! Кати по снегу',
    ev_snow: '❄ Снегопад! Снег на склоне и запас снежков восстанавливаются быстрее',
    ev_ice: '⛸ Гололёд! Комы скользят и не растут, мыши бегут быстрее — идут мыши на коньках',
    ev_dark: '🌑 Луна скрылась! Темно — следи за светящимися глазами мышей',
    ev_coal: '⛏ Угольная пыль! Ветер с шахты чернит склон — кати по белому снегу',
    pause: 'Пауза', resume: 'Продолжить', menu: 'Главное меню',
    how4: 'Мыши с факелами топят снег. Мышей со щитом сбивает только большой ком', play: 'Играть', win: 'Полночь! Ёлка спасена', lose: 'Мыши добрались до ёлки',
    again: 'Ещё раз', score: 'Очки', best: 'Рекорд', portrait: 'Совет: поверни телефон горизонтально', combo: 'КОМБО ×{n}', strike: 'СТРАЙК!', king: 'Мышиный король!',
    detail: 'Сбито мышей: {k} · лучшее комбо: ×{c}', newMouse: 'Новая мышь!', almanac: 'Все мыши', d_easy: 'Лёгкая', d_normal: 'Обычная', d_hard: 'Трудная', d_easy_tip: 'Больше снега и жизней, мыши медленнее', d_normal_tip: 'Как задумано', d_hard_tip: 'Меньше снега, мыши быстрее, Король крепче', back: 'Назад', buildTitle: 'Стройка', go: 'В бой ▶', wall: 'Стена', ramp: 'Трамплин', ice: 'Лёд', buildBanner: 'Стройка!', wave: 'Волна {n}/{N}',
    tip_wall: 'Мыши обходят её или грызут — и сбиваются в кучу для комбо. Твой ком пробьёт стену.',
    tip_ramp: 'Ком взлетает и падает лавиной: сбивает всех рядом, даже щиты и напёрстки.',
    tip_ice: 'Ведёт комы прямо и разгоняет их. Мыши скользят назад (кроме лыжников).',
    buildHint: 'Тап по склону — поставить, тап по постройке — убрать. Снег на стройку = меньше снежков.',
    how5: 'Перед волнами — стройка: стены, трамплины и лёд стоят снега', tutBtn: 'Обучение', skip: 'Пропустить',
    tut_tool: 'Обучение: выбери «Трамплин» на панели сверху', tut_place: 'Тапни светящееся место на склоне — поставь трамплин',
    tut_go: 'Отлично! Жми «В бой ▶», чтобы начать ночь', tut_hold: 'Зажми палец на склоне — лепи снежок',
    tut_aim: 'Веди к трамплину — красный круг покажет, где упадёт ком. Отпусти!', tut_watch: 'Лавина! Так сбивают даже мышей со щитами.',
    tut_done: 'Готово! Продержись до полуночи. Каждая новая мышь покажет, как её победить.' },
  en: { feel: 'Prototype · feel test', title: 'Snow Avalanche', sub: 'The Nutcracker holds the top of the terricon. Mice are climbing to the tree — hold until midnight!',
    how1: 'Hold to pack a snowball (hold longer = bigger)', how2: 'Move the mouse or your finger to aim', how3: 'Release — it rolls downhill: grows on white snow, melts on black coal', coal: 'Black is coal: your ball melts here! Roll on snow',
    ev_snow: '❄ Snowfall! Slope snow and your snowball supply refill faster',
    ev_ice: '⛸ Black ice! Balls slide and don’t grow, mice run faster — skater mice are coming',
    ev_dark: '🌑 The moon is gone! It’s dark — watch for glowing mouse eyes',
    ev_coal: '⛏ Coal dust! Wind from the mine blackens the slope — roll on white snow',
    pause: 'Paused', resume: 'Resume', menu: 'Main menu',
    how4: 'Torch mice melt the snow. Shield mice only fall to a big ball', play: 'Play', win: 'Midnight! The tree is safe', lose: 'The mice reached the tree',
    again: 'Play again', score: 'Score', best: 'Best', portrait: 'Tip: turn your phone sideways', combo: 'COMBO ×{n}', strike: 'STRIKE!', king: 'The Mouse King!',
    detail: 'Mice knocked down: {k} · best combo: ×{c}', newMouse: 'New mouse!', almanac: 'All mice', d_easy: 'Easy', d_normal: 'Normal', d_hard: 'Hard', d_easy_tip: 'More snow and lives, slower mice', d_normal_tip: 'As designed', d_hard_tip: 'Less snow, faster mice, a tougher King', back: 'Back', buildTitle: 'Build', go: 'Go ▶', wall: 'Wall', ramp: 'Ramp', ice: 'Ice', buildBanner: 'Build!', wave: 'Wave {n}/{N}',
    tip_wall: 'Mice walk around it or gnaw through — they bunch up for combos. Your own ball crashes through it.',
    tip_ramp: 'Balls fly off it and land like an avalanche: everything nearby falls, shields and thimbles too.',
    tip_ice: 'Guides your balls straight and speeds them up. Mice slip and slide back (not skiers).',
    buildHint: 'Tap the slope to place, tap a piece to remove. Snow you build with is snow you can’t throw.',
    how5: 'Before each wave you build: walls, ramps and ice cost snow', tutBtn: 'Tutorial', skip: 'Skip',
    tut_tool: 'Tutorial: pick the Ramp in the bar at the top', tut_place: 'Tap the glowing spot on the slope to place the ramp',
    tut_go: 'Nice! Press Go ▶ to start the night', tut_hold: 'Press and hold on the slope to pack a snowball',
    tut_aim: 'Slide to aim at the ramp — the red ring shows where it lands. Let go!', tut_watch: 'Avalanche! That knocks down even shield mice.',
    tut_done: 'You’re ready! Hold out until midnight. Each new mouse shows how to beat it.' },
  kk: { feel: 'Прототип · сезімді тексеру', title: 'Қар көшкіні', sub: 'Жаңғақ шағушы террикон басын қорғайды. Тышқандар шыршаға өрмелеп келеді — түн ортасына дейін шыда!',
    how1: 'Басып тұр — қар домалағын жаса (ұзақ ұстасаң — үлкен)', how2: 'Тінтуірмен немесе саусақпен бағытта', how3: 'Жібер — домалақ төмен домалайды: ақ қарда үлкейеді, қара көмірде ериді', coal: 'Қара — көмір: мұнда домалақ ериді! Қармен домалат',
    ev_snow: '❄ Қар жауды! Беткейдегі қар мен домалақ қоры тезірек толады',
    ev_ice: '⛸ Көктайғақ! Домалақтар сырғанайды, үлкеймейді, тышқандар жылдамырақ — конькиші тышқандар келеді',
    ev_dark: '🌑 Ай бұлтқа жасырынды! Қараңғы — тышқандардың жарқыраған көзіне қара',
    ev_coal: '⛏ Көмір шаңы! Шахтадан соққан жел беткейді қарайтады — ақ қармен домалат',
    pause: 'Үзіліс', resume: 'Жалғастыру', menu: 'Басты мәзір',
    how4: 'Алауы бар тышқандар қарды ерітеді. Қалқанды тышқанды тек үлкен домалақ құлатады', play: 'Ойнау', win: 'Түн ортасы! Шырша аман', lose: 'Тышқандар шыршаға жетті',
    again: 'Қайта ойнау', score: 'Ұпай', best: 'Рекорд', portrait: 'Кеңес: телефонды көлденең бұр', combo: 'КОМБО ×{n}', strike: 'СТРАЙК!', king: 'Тышқандар патшасы!',
    detail: 'Құлатылған тышқандар: {k} · үздік комбо: ×{c}', newMouse: 'Жаңа тышқан!', almanac: 'Барлық тышқандар', d_easy: 'Жеңіл', d_normal: 'Қалыпты', d_hard: 'Қиын', d_easy_tip: 'Қар мен өмір көбірек, тышқандар баяу', d_normal_tip: 'Ойластырылғандай', d_hard_tip: 'Қар аз, тышқандар жылдам, Патша мықтырақ', back: 'Артқа', buildTitle: 'Құрылыс', go: 'Шайқас ▶', wall: 'Қабырға', ramp: 'Трамплин', ice: 'Мұз', buildBanner: 'Құрылыс!', wave: 'Толқын {n}/{N}',
    tip_wall: 'Тышқандар айналып өтеді не кеміреді — комбоға жиналады. Өз домалағың оны бұзып өтеді.',
    tip_ramp: 'Домалақ ұшып, көшкіндей құлайды: жанындағының бәрін, қалқан мен оймақты да құлатады.',
    tip_ice: 'Домалақтарды түзу бағыттап, жылдамдатады. Тышқандар тайып, артқа сырғиды (шаңғышылардан басқа).',
    buildHint: 'Беткейді түрт — қою, құрылысты түрт — алып тастау. Құрылысқа кеткен қар — лақтырылмайтын қар.',
    how5: 'Әр толқын алдында құрылыс: қабырға, трамплин мен мұз қар тұрады', tutBtn: 'Үйрену', skip: 'Өткізу',
    tut_tool: 'Үйрену: жоғарғы панельден «Трамплинді» таңда', tut_place: 'Беткейдегі жарқыраған жерді түрт — трамплинді қой',
    tut_go: 'Тамаша! Түнді бастау үшін «Шайқас ▶» бас', tut_hold: 'Беткейді басып тұр — қар домалағын жаса',
    tut_aim: 'Трамплинге бағытта — қызыл шеңбер қайда түсетінін көрсетеді. Жібер!', tut_watch: 'Көшкін! Осылай қалқанды тышқандарды да құлатады.',
    tut_done: 'Дайынсың! Түн ортасына дейін шыда. Әр жаңа тышқан оны қалай жеңуге болатынын көрсетеді.' },
};
// mouse names + one-line tips (shown on the "new mouse" card and in the almanac)
const MSTR = {
  ru: { m: ['Мышь', 'Просто бежит к ёлке.'], t: ['Мышь с факелом', 'Топит снег — на угле ком тает.'], s: ['Мышь со щитом', 'Маленький ком разобьётся. Нужен большой!'],
    h: ['Мышь в напёрстке', 'Напёрсток выдерживает один удар.'], z: ['Мышь-лыжник', 'Петляет по склону. Целься с упреждением.'],
    g: ['Мышь с подарком', 'Подарок лопается — выбегают 3 мышонка.'], i: ['Мышонок', 'Маленький и очень быстрый.'],
    j: ['Мышь-прыгун', 'Перепрыгивает первый маленький ком.'], d: ['Мышь-шахтёр', 'Копает под снегом и вылезает у вершины.'],
    b: ['Мышь-барабанщик', 'Ускоряет мышей рядом. Сбей первым!'], k: ['Мышь на коньках', 'Приходит в гололёд. Очень быстрая — целься с упреждением.'], K: ['Мышиный король', 'Нужно 3 удара большим комом.'] },
  en: { m: ['Mouse', 'Just runs for the tree.'], t: ['Torch mouse', 'Melts the snow — balls shrink on coal.'], s: ['Shield mouse', 'Small balls shatter. Pack a big one!'],
    h: ['Thimble mouse', 'The thimble takes one hit.'], z: ['Skier mouse', 'Zigzags across the slope. Aim ahead of it.'],
    g: ['Gift mouse', 'The present bursts into 3 mouselings.'], i: ['Mouseling', 'Tiny and very fast.'],
    j: ['Jumper mouse', 'Vaults over the first small ball.'], d: ['Miner mouse', 'Digs under the snow, pops out near the top.'],
    b: ['Drummer mouse', 'Speeds up mice nearby. Hit it first!'], k: ['Skater mouse', 'Comes with black ice. Very fast — aim ahead of it.'], K: ['Mouse King', 'Takes 3 hits from a big ball.'] },
  kk: { m: ['Тышқан', 'Шыршаға қарай жүгіреді.'], t: ['Алауы бар тышқан', 'Қарды ерітеді — көмірде домалақ кішірейеді.'], s: ['Қалқанды тышқан', 'Кішкене домалақ сынады. Үлкенін жаса!'],
    h: ['Оймақ киген тышқан', 'Оймақ бір соққыға шыдайды.'], z: ['Шаңғышы тышқан', 'Беткейде ирелеңдейді. Алдын ала көзде.'],
    g: ['Сыйлықты тышқан', 'Сыйлық жарылып, 3 кішкентай тышқан шығады.'], i: ['Кішкентай тышқан', 'Кішкентай әрі өте жылдам.'],
    j: ['Секіргіш тышқан', 'Алғашқы кішкене домалақтан секіріп өтеді.'], d: ['Шахтёр тышқан', 'Қар астымен қазып, шыңға жақын шығады.'],
    b: ['Дабылшы тышқан', 'Жанындағы тышқандарды жылдамдатады. Алдымен соны құлат!'], k: ['Конькиші тышқан', 'Көктайғақта келеді. Өте жылдам — алдын ала көзде.'], K: ['Тышқандар патшасы', 'Үлкен домалақпен 3 рет соғу керек.'] },
};
const mname = (type) => (MSTR[lang] || MSTR.en)[type];
let lang = 'ru';
try { lang = localStorage.getItem('nsn_lang') || ''; } catch (e) { /* ignore */ }
if (!STR[lang]) { const n = (navigator.language || 'en').slice(0, 2); lang = STR[n] ? n : 'en'; }
const tr = (k, v) => { let s = STR[lang][k] || STR.en[k] || k; if (v) for (const key in v) s = s.replace('{' + key + '}', v[key]); return s; };
function applyLang() {
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = tr(el.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  document.title = tr('title');
}

// ------------------------------------------------------------------ canvas + projection
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, Fx = 1, A = 1, yNear = 0, yFar = 0, yHor = 0, cx = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const portrait = W < H;
  Fx = portrait ? (W * 0.56) / HALF : Math.min((W * 0.47) / HALF, H * 0.12);
  const depthPx = portrait ? Math.min(H * 0.6, Fx * 9) : Math.min(H * 0.56, Fx * 5);
  yNear = H * 0.97; yFar = yNear - depthPx; yHor = yFar - depthPx * 0.3; cx = W / 2;
  A = depthPx / Math.log(1 + K);
  document.getElementById('portrait-tip').classList.toggle('hidden', W >= H);
}
const scaleAt = (u) => (1 / (1 + K * u)) * Fx;          // px per world unit at depth u
const yAt = (u) => yNear - A * Math.log(1 + K * u);    // screen y of the ground at depth u
function P(x, z, h = 0) { const u = z / L, s = scaleAt(u); return { x: cx + x * s, y: yAt(u) - h * s, s }; }
function screenToWorld(px, py) {
  let u = (Math.exp((yNear - py) / A) - 1) / K;
  u = Math.max(0.04, Math.min(1, u));
  const x = (px - cx) / scaleAt(u);
  return { x: Math.max(-HALF, Math.min(HALF, x)), z: u * L };
}

// ------------------------------------------------------------------ deterministic decoration
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), s: 0.5 + hash(i, 3) * 1.4, p: hash(i, 4) * 6 }));
const LIGHTS = Array.from({ length: 70 }, (_, i) => ({ x: hash(i, 7), d: hash(i, 8), c: hash(i, 9) > 0.7 ? '#ffb36b' : '#ffe39a', p: hash(i, 10) * 6 }));
const FLAKES = Array.from({ length: 80 }, (_, i) => ({ x: hash(i, 11), y: hash(i, 12), s: 0.6 + hash(i, 13) * 1.8, v: 14 + hash(i, 14) * 30, w: hash(i, 15) * 6 }));

// ------------------------------------------------------------------ state
let S;
function newState() {
  const snow = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) snow.push(0.75 + hash(i, j) * 0.25);
  return {
    mode: 'title', diff, t: 0, lives: DIFFS[diff].lives, score: 0, kills: 0, bestCombo: 0,
    supply: SUPPLY_MAX, snow, balls: [], mice: [], flyers: [], parts: [], pops: [],
    pack: null, aim: { x: 0, z: L * 0.6 }, pointerIn: false,
    spawnT: 2, plan: makePlan(), kingSpawned: false, shake: 0, banner: null, rumbleT: 0, bell: false,
    seen: new Set(), forced: new Set(), intro: null,
    pieces: [], build: null, buildsDone: new Set(), tool: 'wall', ghost: null, wave: 0,
    ev: null, evNext: EV.first, evBag: [], evLast: null,
  };
}
S = newState();

const cellIndex = (x, z) => {
  const i = Math.floor((x + HALF) / CW), j = Math.floor(z / CD);
  return i >= 0 && i < NX && j >= 0 && j < NZ ? j * NX + i : -1;
};
function eatSnow(x, z, radius, amount) {
  const i0 = Math.floor((x - radius + HALF) / CW), i1 = Math.floor((x + radius + HALF) / CW);
  const j0 = Math.floor((z - radius * 0.6) / CD), j1 = Math.floor((z + radius * 0.6) / CD);
  for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++)
    for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) S.snow[j * NX + i] = Math.max(0, S.snow[j * NX + i] - amount);
}

// ------------------------------------------------------------------ spawning
function spawnMouse(type, x, z = L + 0.3) {
  const d = MICE[type];
  const m = {
    type, d, x: x !== undefined ? x : (Math.random() * 2 - 1) * (HALF - 0.8), z, hp: type === 'K' ? D().kingHp : d.hp || 1, phase: Math.random() * 6.28, hit: 0, push: 0,
    armor: d.armor || 0, pole: !!d.pole, under: !!d.dig, jumpT: 0, imm: 0, zt: Math.random() * 6.28, buffed: false,
  };
  S.mice.push(m);
  if (INTRO.includes(type) && !S.seen.has(type)) { S.seen.add(type); S.intro = { type, life: 4.5, max: 4.5 }; audio.sfx.wave(); }
  return m;
}
function pickType() {
  const pool = [];
  for (const [ty, at, w] of S.plan.unlock) if (S.t >= at) pool.push([ty, ty === 'm' ? Math.max(1.5, w - S.t / 30) : w]);
  let r = Math.random() * pool.reduce((a, q) => a + q[1], 0);
  for (const [ty, w] of pool) { r -= w; if (r <= 0) return ty; }
  return 'm';
}
function spawnPack(n, form) {
  const cx0 = (Math.random() * 2 - 1) * (form === 'line' ? 1 : 2.5);
  // packs mix plain mice with this night's early threats that have already shown up
  const extras = S.plan.unlock.filter(([ty, at]) => TIERS[0].includes(ty) && S.t >= at).map(([ty]) => ty);
  for (let k = 0; k < n; k++) {
    let x, z;
    if (form === 'line') { x = cx0 + (k - (n - 1) / 2) * 0.85; z = L + 0.3; }
    else if (form === 'column') { x = cx0 + (Math.random() - 0.5) * 0.3; z = L + 0.3 + k * 0.9; }
    else if (form === 'blob') { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.3; x = cx0 + Math.cos(a) * r; z = L + 1.3 + Math.sin(a) * r; }
    else { const row = Math.floor(k / 3), col = (k % 3) - 1; x = cx0 + col * 0.9 + (row % 2) * 0.45; z = L + 0.3 + row * 1.0; } // wedge
    const type = extras.length && Math.random() < 0.35 ? extras[Math.floor(Math.random() * extras.length)] : 'm';
    spawnMouse(type, Math.max(-HALF + 0.5, Math.min(HALF - 0.5, x)), z);
  }
}

// ------------------------------------------------------------------ night events
function evBagNext() {
  if (!S.evBag.length) { // shuffle a fresh bag; never the same event twice in a row
    S.evBag = EVENTS.slice().sort(() => Math.random() - 0.5);
    if (S.evBag[0] === S.evLast) S.evBag.push(S.evBag.shift());
  }
  return S.evBag.shift();
}
function startEvent(type) {
  S.ev = { type, t: 0, dur: EV.dur, coalT: 0, skaters: 0 }; S.evLast = type;
  S.banner = { text: tr('ev_' + type), life: 4, max: 4, color: { snow: '#ffffff', ice: '#9fdcff', dark: '#c9b8ff', coal: '#ffb36b' }[type] };
  audio.sfx.wave();
}
function updateEvent(dt) {
  if (S.ev) {
    const e = S.ev; e.t += dt;
    if (e.type === 'ice') while (e.skaters < EV.skaters.length && e.t >= EV.skaters[e.skaters]) { e.skaters++; spawnMouse('k'); }
    if (e.type === 'coal') {
      e.coalT -= dt;
      if (e.coalT <= 0) {
        e.coalT = EV.coalEvery;
        const x = (Math.random() * 2 - 1) * (HALF - 1), z = 3 + Math.random() * (L - 6);
        eatSnow(x, z, 1.1, 1); puff(x, z, 0.2, 12, '#2b2a33');
      }
    }
    if (e.t >= e.dur) { S.ev = null; S.evNext = S.t + EV.gapMin + Math.random() * (EV.gapMax - EV.gapMin); }
    return;
  }
  if (S.t < S.evNext || S.tut || S.t > EV.lastStart) return;
  const build = BUILDS.find(([at]) => at > S.t && at - S.t < EV.dur + 2);
  if (build) { S.evNext = build[0] + 3; return; } // would run into a build phase: wait until it is over
  startEvent(evBagNext());
}
const evAlpha = (type) => { const e = S.ev; if (!e || e.type !== type) return 0; return Math.max(0, Math.min(1, e.t / 1, (e.dur - e.t) / 1)); };

// ------------------------------------------------------------------ update
function update(dt) {
  if (S.clockFlash > 0) S.clockFlash -= dt * 0.9; // fades during build phases and menus too
  if (S.mode !== 'play') { updateFx(dt); return; }
  for (const [at, dur] of BUILDS) if (S.t >= at && !S.buildsDone.has(at)) { S.buildsDone.add(at); startBuild(dur); }
  if (S.build) { // mice are frozen, the night clock stops; balls already rolling finish their run
    if (!(S.tut && BUILD_STEPS.includes(S.tut.step))) S.build.left -= dt; // the timer waits while the tutorial talks
    updateTut(dt);
    updateBalls(dt); updateFx(dt); updateBuildBar();
    if (S.build.left <= 0) endBuild();
    return;
  }
  S.t += dt;
  updateTut(dt);
  updateEvent(dt);
  const ev = S.ev && S.ev.type;
  S.supply = Math.min(SUPPLY_MAX, S.supply + D().regen * (ev === 'snow' ? EV.snowRegen : 1) * dt);
  // snowfall slowly refills the slope (fast in a snowfall, not at all in coal dust)
  const refill = ev === 'snow' ? EV.snowSlope : ev === 'coal' ? 0 : 0.012;
  if (refill) for (let k = 0; k < S.snow.length; k++) if (S.snow[k] < 1) S.snow[k] = Math.min(1, S.snow[k] + refill * dt);

  // packing
  if (S.pack) {
    // grow while held, paying the price difference; stop where the snow runs out
    const nr = Math.min(BALL.maxPackR, S.pack.r + BALL.packRate * dt, radiusFor(S.pack.paid + S.supply));
    if (nr > S.pack.r) { const c = ballCost(nr); S.supply = Math.max(0, S.supply - (c - S.pack.paid)); S.pack.paid = c; S.pack.r = nr; }
  }

  // spawns
  const p = S.t / GAME_TIME;
  S.spawnT -= dt;
  if (S.spawnT <= 0 && S.t < GAME_TIME - 6) {
    S.spawnT = (5.0 - 1.6 * p + Math.random() * 0.6) * D().spawn; // sparser stream to match the scarcer snow
    spawnMouse(pickType());
  }
  // each new type makes a guaranteed first appearance at its unlock time (with its intro card)
  for (const [ty, at] of S.plan.unlock) if (at > 0 && S.t >= at && !S.forced.has(ty)) { S.forced.add(ty); spawnMouse(ty, (Math.random() - 0.5) * 4); }
  for (const pk of S.plan.packs) if (S.t >= pk.at && !pk.done) { pk.done = true; spawnPack(Math.max(3, pk.n + D().pack), pk.form); }
  if (S.t >= S.plan.kingAt && !S.kingSpawned) {
    const kx = between(-1.5, 1.5);
    S.kingSpawned = true; spawnMouse('K', kx); spawnMouse(S.plan.escorts[0], kx - 1.6); spawnMouse(S.plan.escorts[1], kx + 1.6);
    S.banner = { text: tr('king'), life: 2.5, max: 2.5, color: '#ff6a6a' }; audio.sfx.boss();
  }

  updateBalls(dt);
  updateMice(dt);
  updatePieces(dt);
  updateFx(dt);

  const hour = Math.floor(clockMinutes() / 60);
  if (S.hour === undefined) S.hour = hour;
  else if (hour !== S.hour) { S.hour = hour; if (S.t < GAME_TIME) { S.clockFlash = 1; audio.sfx.chime(); } }
  if (S.t >= GAME_TIME && !S.bell) { S.bell = true; audio.sfx.bell(); endGame(true); }
}

function updateBalls(dt) {
  for (const b of S.balls) {
    b.age += dt;
    b.vz = Math.min(BALL.maxV, b.vz + (BALL.gravity - BALL.drag * b.vz) * dt);
    b.vx *= 1 - 0.15 * dt;
    const ox = b.x, oz = b.z;
    b.x += b.vx * dt; b.z += b.vz * dt;
    const d = Math.hypot(b.x - ox, b.z - oz);
    b.rot += (d / b.r);
    let onIce = false;
    if (b.air) { // flying off a ramp
      b.h += b.vh * dt; b.vh -= 9.8 * dt;
      if (b.h <= 0 && b.vh < 0) { b.h = 0; b.air = false; slam(b); }
    } else if (b.z < L) {
      for (const pc of S.pieces) {
        const g = PIECES[pc.kind];
        if (Math.abs(b.x - pc.x) > g.w / 2 + b.r * 0.6 || Math.abs(b.z - pc.z) > g.d / 2 + b.r * 0.6) continue;
        if (pc.kind === 'ramp' && !b.used.has(pc) && Math.abs(b.x - pc.x) < g.w / 2 + 0.1) {
          b.used.add(pc); b.air = true; b.h = 0.05; b.vh = RAMP_VH(b.vz); audio.sfx.throw(); break;
        } else if (pc.kind === 'wall' && !b.used.has(pc)) { // your own ball crashes through your wall
          b.used.add(pc); pc.hp -= b.r >= 0.9 ? 99 : 2;
          b.vz *= b.r >= 0.9 ? 0.85 : 0.6; b.r = Math.cbrt(Math.max(0.01, b.r ** 3 - 0.06));
          puff(b.x, pc.z, 0.5, 14, '#ffffff'); audio.sfx.thud(b.r); S.shake = Math.max(S.shake, 4);
        } else if (pc.kind === 'ice' && Math.abs(b.x - pc.x) < g.w / 2 + 0.15) { // a rail: steer to its centre line and speed up
          onIce = true; b.vx += (pc.x - b.x) * 10 * dt; b.vx *= 1 - 5 * dt; b.vz = Math.min(BALL.maxV * 1.2, b.vz + 6 * dt);
        }
      }
    }
    if (S.ev && S.ev.type === 'ice' && !b.air && b.z < L) { // black ice: the whole slope is a rink
      onIce = true; b.vz = Math.min(BALL.maxV * EV.iceMaxV, b.vz + EV.iceAccel * dt);
    }
    if (b.z < L) {
      if (Math.abs(b.x) > HALF - b.r * 0.6) { // bounce off the rocky sides
        b.x = Math.sign(b.x) * (HALF - b.r * 0.6); b.vx = -b.vx * 0.55; puff(b.x, b.z, 0.3, 6, '#dfe9f7'); audio.sfx.hit();
      }
      if (!b.air && !onIce) {
        const ci = cellIndex(b.x, b.z), snow = ci >= 0 ? S.snow[ci] : 0;
        let V = b.r ** 3;
        if (snow > 0.15) V += d * BALL.grow * snow; else {
          V -= d * BALL.chip;
          // first time a ball shrinks on bare coal this game: say why (the twist must read without a teammate explaining it)
          if (!S.coalHint && !S.tut && b.age > 0.4 && !S.banner) { S.coalHint = true; S.banner = { text: tr('coal'), life: 3.2, max: 3.2, color: '#bfe9ff' }; }
        }
        b.r = Math.cbrt(Math.max(0, V));
        eatSnow(b.x, b.z, b.r * 0.85, d * BALL.eat);
        if (Math.random() < d * 2) puff(b.x + (Math.random() - 0.5) * b.r, b.z - b.r * 0.4, 0.1, 1, snow > 0.15 ? '#ffffff' : '#45434d');
      }
      if (b.r < 0.2) { b.dead = true; puff(b.x, b.z, 0.3, 10, '#dfe9f7'); continue; }
      // mice
      if (!b.air) for (const m of S.mice) {
        if (m.dead || m.under || m.jumpT > 0 || m.imm > 0 || Math.abs(m.z - b.z) > b.r + m.d.rad * MOUSE_HIT || Math.hypot(m.x - b.x, m.z - b.z) > b.r + m.d.rad * MOUSE_HIT) continue;
        hitMouse(b, m);
        if (b.dead) break;
      }
    } else if (b.z > L + 7) b.dead = true;
    S.rumbleT -= dt;
  }
  if (S.balls.length && S.rumbleT <= 0) { S.rumbleT = 0.1; const big = Math.max(...S.balls.map((b) => b.r)); audio.sfx.rumble(big); }
  for (const b of S.balls) if (b.dead) finishBall(b);
  S.balls = S.balls.filter((b) => !b.dead);
}

function hitMouse(b, m) {
  if (m.hitBy === b) return; // one ball hits each mouse once
  if (m.type === 's' && b.r < 0.8) { // small ball shatters on the pot-lid shield
    b.dead = true; m.push = 0.6; m.hit = 0.15;
    puff(b.x, b.z, b.r, 16, '#ffffff'); audio.sfx.shatter();
    popup(b.x, b.z, 1.2, '🛡', '#cfd8e8');
    return;
  }
  if (m.armor > 0 && b.r < 0.95) { // the thimble pops off; a really big ball goes straight through
    m.hitBy = b; m.armor = 0; m.hit = 0.2; m.push = 0.5;
    S.flyers.push({ type: 'cap', d: { h: 0.35 }, x: m.x, z: m.z, h: 0.8, vx: (Math.random() - 0.5) * 3, vz: 2, vh: 5, spin: 12, rot: 0, age: 0 });
    b.r = Math.cbrt(Math.max(0.005, b.r ** 3 - 0.05)); b.vz *= 0.9;
    S.score += 5; popup(m.x, m.z, 1.2, '+5', '#cfd8e8'); audio.sfx.shatter();
    return;
  }
  if (m.type === 'K') {
    m.hitBy = b;
    if (b.r < 0.8) { b.dead = true; puff(b.x, b.z, b.r, 14, '#ffffff'); audio.sfx.shatter(); m.hit = 0.15; return; }
    m.hp--; m.hit = 0.2; m.push = 1.4;
    b.vz *= 0.55; b.r = Math.cbrt(Math.max(0.01, b.r ** 3 - 0.35));
    S.shake = Math.max(S.shake, 10); audio.sfx.thud(b.r);
    puff(m.x, m.z, 1.2, 20, '#ffffff');
    if (m.hp > 0) return;
  }
  knock(b, m);
}

// the mouse goes flying (ball hit or avalanche landing)
function knock(b, m) {
  m.dead = true;
  b.hits++;
  S.kills++;
  const pts = m.d.score * b.hits;
  S.score += pts;
  popup(m.x, m.z, m.d.h + 0.4, '+' + pts + (b.hits > 1 ? ' ×' + b.hits : ''), b.hits > 2 ? '#ffd36b' : '#ffffff');
  S.flyers.push({ type: m.type, d: m.d, x: m.x, z: m.z, h: 0, vx: (m.x - b.x) * 3 + (Math.random() - 0.5) * 2, vz: b.vz * 0.5 + 2, vh: 4 + b.r * 3, spin: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 6), rot: 0, age: 0 });
  puff(m.x, m.z, 0.5, 10, '#ffffff');
  if (m.d.split) { // the present bursts: mouselings scatter
    puff(m.x, m.z, 0.6, 14, '#d4263f'); puff(m.x, m.z, 0.6, 8, '#ffd36b');
    for (let k = 0; k < m.d.split; k++) { const c = spawnMouse('i', m.x + (k - 1) * 0.55, m.z + 0.2); c.imm = 0.45; c.push = 0.2 + Math.random() * 0.4; }
  }
  b.r = Math.cbrt(Math.max(0.005, b.r ** 3 - 0.03 * (m.type === 'K' ? 4 : 1)));
  b.vz *= 0.96;
  S.shake = Math.max(S.shake, 2 + b.r * 4);
  audio.sfx.kill(); audio.sfx.hit();
  if (m.type === 'K') { S.banner = { text: '👑 +' + pts, life: 2, max: 2, color: '#ffd36b' }; audio.sfx.strike(); }
}

// a ball landing after a ramp: everything in the splash falls, shields and thimbles too
function slam(b) {
  const R = 0.9 + b.r * 0.8;
  S.shake = Math.max(S.shake, 6 + b.r * 6); audio.sfx.thud(b.r); audio.sfx.crack();
  puff(b.x, b.z, 0.2, 28, '#ffffff');
  for (const m of S.mice) {
    if (m.dead || m.under || m.imm > 0 || Math.hypot(m.x - b.x, m.z - b.z) > R) continue;
    if (m.type === 'K') { if (m.hitBy === b) continue; m.hitBy = b; m.hp--; m.hit = 0.2; m.push = 1; if (m.hp > 0) continue; }
    m.armor = 0;
    knock(b, m);
  }
  b.r = Math.cbrt(b.r ** 3 * 0.8);
}

function finishBall(b) {
  S.bestCombo = Math.max(S.bestCombo, b.hits);
  if (b.hits >= 6) { S.banner = { text: tr('strike'), life: 1.6, max: 1.6, color: '#ffd36b' }; audio.sfx.strike(); S.shake = Math.max(S.shake, 12); }
  else if (b.hits >= 3) { S.banner = { text: tr('combo', { n: b.hits }), life: 1.3, max: 1.3, color: '#bfe9ff' }; audio.sfx.win(); }
}

function updateMice(dt) {
  const drummers = S.mice.filter((m) => m.type === 'b' && !m.dead);
  for (const m of S.mice) {
    if (m.dead) continue;
    m.phase += dt * 7;
    if (m.hit > 0) m.hit -= dt;
    if (m.imm > 0) m.imm -= dt;
    if (m.push > 0) { const k = Math.min(m.push, 4 * dt); m.z += k; m.push -= k; continue; }
    let sp = m.d.speed * D().speed;
    if (m.under) { // Karaganda miner tunnels under the snow, then pops out
      sp = m.d.digSpeed;
      if (m.z <= m.d.dig) { m.under = false; m.imm = 0.3; puff(m.x, m.z, 0.2, 18, '#ffffff'); audio.sfx.thud(0.3); }
    }
    if (S.ev && S.ev.type === 'ice' && !m.under && m.type !== 'k' && m.type !== 'K') sp *= EV.iceMice;
    m.buffed = false;
    if (!m.under) for (const dr of drummers) if (dr !== m && Math.hypot(dr.x - m.x, dr.z - m.z) < dr.d.drum) { sp *= dr.d.buff; m.buffed = true; break; }
    if (m.jumpT > 0) { m.jumpT -= dt; sp = 2.2; } // mid-vault
    let nz = m.z - sp * dt;
    m.blocked = false;
    if (!m.under && m.jumpT <= 0) for (const w of S.pieces) {
      if (w.kind !== 'wall') continue;
      const half = PIECES.wall.w / 2, face = w.z + PIECES.wall.d / 2 + m.d.rad;
      if (Math.abs(m.x - w.x) > half + m.d.rad * 0.8 || m.z < face - 0.05 || nz >= face) continue;
      if (m.type === 'K') { w.hp = 0; continue; }                // the King smashes walls
      if (m.pole) { m.pole = false; m.jumpT = 0.7; audio.sfx.slip(); popup(m.x, m.z, 1.4, '⤴', '#ffd36b'); break; } // jumper vaults it
      nz = face; m.blocked = true;
      let dir = m.x < w.x ? -1 : 1;
      if (Math.abs(w.x + dir * half) > HALF - 0.5) dir = -dir;   // no room on that side: go the other way
      m.x += dir * 1.3 * dt;
      w.hp -= (m.type === 't' ? 2 : 0.35) * dt;                   // gnawing; torches melt it fast
    }
    m.z = nz;
    if (m.d.zig) { m.zt += dt; m.x += Math.cos(m.zt * 1.6) * m.d.zig * dt; }
    else m.x += Math.sin(m.phase * 0.3) * 0.25 * dt;
    m.x = Math.max(-HALF + 0.4, Math.min(HALF - 0.4, m.x));
    if (!m.under && m.jumpT <= 0 && m.type !== 'z' && m.type !== 'k' && m.type !== 'K') for (const pc of S.pieces) { // ice: slip once, slide back
      if (pc.kind !== 'ice' || (m.slips && m.slips.has(pc))) continue;
      if (Math.abs(m.x - pc.x) < PIECES.ice.w / 2 && Math.abs(m.z - pc.z) < PIECES.ice.d / 2) {
        (m.slips = m.slips || new Set()).add(pc); m.push = 1.6; m.hit = 0.1; audio.sfx.slip(); popup(m.x, m.z, 1.1, '≈', '#bfe9ff'); break;
      }
    }
    if (m.pole) { // jumper: vault over the first small ball that comes at it
      for (const b of S.balls) {
        if (b.r < 1.15 && b.z < m.z && m.z - b.z < 1.6 + b.r && Math.abs(b.x - m.x) < b.r + 0.5) {
          m.pole = false; m.jumpT = 0.7; audio.sfx.slip(); popup(m.x, m.z, 1.4, '⤴', '#ffd36b'); break;
        }
      }
    }
    if (m.type === 't') eatSnow(m.x, m.z, 0.9, 0.55 * dt); // torch melts the slope -> bare coal
    if (m.z < 0.5) {
      m.dead = true;
      S.lives = Math.max(0, S.lives - (m.type === 'K' ? 3 : 1));
      S.shake = Math.max(S.shake, 14);
      audio.sfx.leak();
      if (S.lives <= 0) endGame(false);
    }
  }
  S.mice = S.mice.filter((m) => !m.dead);
}

function updateFx(dt) {
  for (const f of S.flyers) {
    f.age += dt; f.x += f.vx * dt; f.z += f.vz * dt; f.h += f.vh * dt; f.vh -= 14 * dt; f.rot += f.spin * dt;
    if (f.h < 0 && f.vh < 0) { f.h = 0; f.vh = -f.vh * 0.35; f.vz *= 0.6; f.vx *= 0.6; f.spin *= 0.5; }
  }
  S.flyers = S.flyers.filter((f) => f.age < 1.8);
  for (const q of S.parts) { q.x += q.vx * dt; q.z += q.vz * dt; q.h += q.vh * dt; q.vh -= 9 * dt; q.life -= dt; if (q.h < 0) { q.h = 0; q.vh = 0; } }
  S.parts = S.parts.filter((q) => q.life > 0);
  for (const p of S.pops) { p.h += dt * 1.2; p.life -= dt; }
  S.pops = S.pops.filter((p) => p.life > 0);
  if (S.banner) { S.banner.life -= dt; if (S.banner.life <= 0) S.banner = null; }
  if (S.intro) { S.intro.life -= dt; if (S.intro.life <= 0) S.intro = null; }
  S.shake = Math.max(0, S.shake - dt * 30);
}

function puff(x, z, h, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = 0.5 + Math.random() * 2;
    S.parts.push({ x, z, h: h + Math.random() * 0.3, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vh: 1 + Math.random() * 2.5, life: 0.4 + Math.random() * 0.4, max: 0.8, size: 0.05 + Math.random() * 0.07, color });
  }
}
function popup(x, z, h, text, color) { S.pops.push({ x, z, h, text, color, life: 1, max: 1 }); }

// ------------------------------------------------------------------ actions
function startPack() {
  if (S.mode !== 'play' || S.build || S.pack || S.supply < 1) { if (S.mode === 'play' && S.supply < 1) audio.sfx.deny(); return; }
  S.supply -= COST_MIN;
  S.pack = { r: BALL.minR, paid: COST_MIN };
  if (S.tut && S.tut.step === 'hold') setTut('aim');
  audio.sfx.rollStart();
}
function launch() {
  if (!S.pack) return;
  const r = S.pack.r; S.pack = null;
  const sx = 0, sz = 0.6;
  let dx = S.aim.x - sx, dz = Math.max(0.4, S.aim.z - sz);
  const len = Math.hypot(dx, dz); dx /= len; dz /= len;
  if (dz < 0.55) { dz = 0.55; dx = Math.sign(dx) * Math.sqrt(1 - dz * dz); } // max ~57° to the side
  S.balls.push({ x: sx, z: sz, vx: dx * BALL.v0, vz: dz * BALL.v0, r, rot: 0, hits: 0, age: 0, air: false, h: 0, vh: 0, used: new Set() });
  audio.sfx.throw(); audio.sfx.thud(r * 0.5);
  if (S.tut && S.tut.step === 'aim') setTut('watch');
}

function updatePieces(dt) {
  for (const pc of S.pieces) {
    if (pc.kind === 'ice') {
      pc.life -= dt;
      for (const m of S.mice) if (m.type === 't' && !m.dead && Math.abs(m.x - pc.x) < 1.2 && Math.abs(m.z - pc.z) < PIECES.ice.d / 2 + 0.8) pc.life -= 5 * dt;
    }
    if ((pc.hp !== undefined && pc.hp <= 0) || (pc.life !== undefined && pc.life <= 0)) { pc.gone = true; puff(pc.x, pc.z, 0.3, 18, pc.kind === 'ice' ? '#bfe9ff' : '#ffffff'); audio.sfx.melt(); }
  }
  if (S.pieces.some((pc) => pc.gone)) S.pieces = S.pieces.filter((pc) => !pc.gone);
}
const pieceRect = (kind, x, z, pad = 0) => { const g = PIECES[kind]; return { x0: x - g.w / 2 - pad, x1: x + g.w / 2 + pad, z0: z - g.d / 2 - pad, z1: z + g.d / 2 + pad }; };
function placeProblem(kind, x, z) {
  const g = PIECES[kind];
  if (S.supply < g.cost) return 'cost';
  if (S.pieces.length >= MAX_PIECES) return 'max';
  if (z - g.d / 2 < 2 || z + g.d / 2 > L - 2 || Math.abs(x) + g.w / 2 > HALF - 0.2) return 'edge';
  const r = pieceRect(kind, x, z, 0.15);
  for (const pc of S.pieces) { const q = pieceRect(pc.kind, pc.x, pc.z); if (r.x0 < q.x1 && r.x1 > q.x0 && r.z0 < q.z1 && r.z1 > q.z0) return 'overlap'; }
  return '';
}
function placePiece(kind, x, z) {
  const why = placeProblem(kind, x, z);
  if (why) { audio.sfx.deny(); popup(x, z, 0.6, why === 'cost' ? '❄ ' + PIECES[kind].cost : '✕', '#ff8a8a'); return false; }
  S.supply -= PIECES[kind].cost;
  S.pieces.push({ kind, x, z, hp: PIECES[kind].hp, max: PIECES[kind].hp, life: PIECES[kind].life });
  puff(x, z, 0.3, 12, '#ffffff'); audio.sfx.place();
  if (S.tut && S.tut.step === 'place' && kind === 'ramp') setTut('go');
  return true;
}
function buildTap(x, z) {
  const hit = S.pieces.find((pc) => { const q = pieceRect(pc.kind, pc.x, pc.z, 0.2); return x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1; });
  if (hit) { S.pieces = S.pieces.filter((pc) => pc !== hit); S.supply = Math.min(SUPPLY_MAX, S.supply + PIECES[hit.kind].cost); puff(hit.x, hit.z, 0.3, 8, '#ffffff'); audio.sfx.click(); return; }
  placePiece(S.tool, x, z);
}
function startBuild(dur) {
  S.build = { left: dur, max: dur }; S.pack = null; S.supply = SUPPLY_MAX;
  document.getElementById('buildbar').classList.remove('hidden');
  bbCache = {}; updateBuildBar();
}
function endBuild() {
  if (!S.build) return;
  S.build = null; S.ghost = null; S.wave++;
  tutOnEndBuild();
  document.getElementById('buildbar').classList.add('hidden');
  S.banner = { text: tr('wave', { n: S.wave, N: WAVES }), life: 1.8, max: 1.8, color: '#ffd36b' };
  audio.sfx.wave();
}
let bbCache = {};
function updateBuildBar() {
  if (!S.build) return;
  const t = Math.max(0, Math.ceil(S.build.left)) + 's';
  if (bbCache.t !== t) { bbCache.t = t; document.getElementById('bb-time').textContent = t; }
  if (bbCache.tool !== S.tool || bbCache.lang !== lang) {
    bbCache.tool = S.tool; bbCache.lang = lang;
    document.querySelectorAll('[data-tool]').forEach((el) => el.classList.toggle('active', el.dataset.tool === S.tool));
    document.getElementById('bb-tip').textContent = tr('tip_' + S.tool);
  }
  const sup = Math.floor(S.supply);
  if (bbCache.sup !== sup) { bbCache.sup = sup; document.querySelectorAll('[data-tool]').forEach((el) => el.classList.toggle('poor', S.supply < PIECES[el.dataset.tool].cost)); }
}

// ---- guided first 20 seconds: place a ramp, start the night, throw one ball over it
const TUT_KEY = 'nsn_pov_tut_done';
const TUT_SPOT = { x: 0, z: 5 };
const BUILD_STEPS = ['tool', 'place', 'go'];
function tutSeen() { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return false; } }
function setTut(step) {
  S.tut = { step, t: 0 };
  const box = document.getElementById('tut');
  box.classList.remove('hidden');
  box.classList.toggle('in-build', BUILD_STEPS.includes(step));
  document.getElementById('tut-text').textContent = tr('tut_' + step);
  document.querySelectorAll('.pulse').forEach((el) => el.classList.remove('pulse'));
  if (step === 'tool') document.querySelector('[data-tool="ramp"]').classList.add('pulse');
  if (step === 'go') document.getElementById('bb-go').classList.add('pulse');
}
function finishTut() {
  S.tut = null;
  document.getElementById('tut').classList.add('hidden');
  document.querySelectorAll('.pulse').forEach((el) => el.classList.remove('pulse'));
  try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* ignore */ }
}
function updateTut(dt) {
  if (!S.tut) return;
  S.tut.t += dt;
  if (S.tut.step === 'watch' && S.tut.t > 2.6) setTut('done');
  else if (S.tut.step === 'done' && S.tut.t > 5) finishTut();
}
function tutOnEndBuild() { // the night starts: three practice mice wait where a ramp shot lands
  if (!S.tut || !BUILD_STEPS.includes(S.tut.step)) return;
  const ramp = S.pieces.find((pc) => pc.kind === 'ramp');
  const rx = ramp ? ramp.x : 0, lz = ramp ? ramp.z + 7.3 : 12;
  for (const [dx, dz] of [[-0.6, 0], [0.6, 0], [0, 0.8]]) spawnMouse('m', rx + dx, lz + dz);
  S.spawnT = 7; // the regular stream starts a little later
  setTut('hold');
}

const CARDS = ['card-start', 'card-mice', 'card-end', 'card-pause'];
function showCard(id) { // id = null hides the whole overlay
  for (const c of CARDS) document.getElementById(c).classList.toggle('hidden', c !== id);
  document.getElementById('ov').classList.toggle('hidden', !id);
}
let paused = false;
function pauseGame() {
  if (S.mode !== 'play' || paused) return;
  paused = true;
  if (S.pack) { S.pack = null; S.pointerIn = false; } // a snowball being packed is dropped, not thrown
  document.getElementById('buildbar').classList.add('hidden');
  document.getElementById('tut').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  showCard('card-pause');
}
function resumeGame() {
  if (!paused) return;
  paused = false;
  showCard(null);
  if (S.build) document.getElementById('buildbar').classList.remove('hidden');
  if (S.tut) document.getElementById('tut').classList.remove('hidden');
  document.getElementById('pause').classList.remove('hidden');
}
function toMenu() {
  paused = false;
  S = newState(); // mode 'title': the slope idles behind the start card
  document.getElementById('buildbar').classList.add('hidden');
  document.getElementById('tut').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  showCard('card-start');
  audio.playMusic('menu');
}
function startGame() {
  paused = false;
  S = newState(); S.mode = 'play';
  document.getElementById('pause').classList.remove('hidden');
  if (!tutSeen()) setTut('tool'); else { S.tut = null; document.getElementById('tut').classList.add('hidden'); }
  showCard(null);
  audio.resume(); audio.playMusic('jingle2');
}
function endGame(win) {
  if (S.mode !== 'play') return;
  S.mode = 'end'; S.pack = null; S.build = null;
  document.getElementById('pause').classList.add('hidden');
  if (S.tut) finishTut();
  document.getElementById('buildbar').classList.add('hidden');
  if (!win) audio.sfx.lose(); else audio.sfx.win();
  let best = 0;
  const bestKey = 'nsn_pov_best_' + S.diff;
  try { best = Math.max(S.score, +(localStorage.getItem(bestKey) || 0)); localStorage.setItem(bestKey, best); } catch (e) { best = S.score; }
  setTimeout(() => {
    document.getElementById('end-title').textContent = tr(win ? 'win' : 'lose');
    document.getElementById('end-score').textContent = S.score;
    document.getElementById('end-best').textContent = best;
    document.getElementById('end-detail').textContent = tr('d_' + S.diff) + ' · ' + tr('detail', { k: S.kills, c: S.bestCombo });
    if (S.mode !== 'end') return; // the player already left for the menu
    showCard('card-end');
    audio.playMusic('menu');
  }, 1300);
}

// ------------------------------------------------------------------ rendering
function render(time) {
  ctx.fillStyle = '#1b2440'; ctx.fillRect(0, 0, W, H); // base fill (also covers shake overscan)
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  drawSky(time);
  drawHorizon(time);
  drawCliffs();
  drawSlope();
  const iceA = evAlpha('ice');
  if (iceA) { // black ice: the slope gets a cold blue glaze
    ctx.fillStyle = `rgba(150,210,255,${0.25 * iceA})`; ctx.fillRect(-20, yHor, W + 40, H - yHor + 20);
  }
  for (const pc of S.pieces) if (pc.kind === 'ice') drawPiece(pc); // ice lies flat on the slope
  drawAim(time);
  drawTutMarks(time);
  const items = [];
  for (const m of S.mice) items.push({ z: m.z, f: () => drawMouse(m, time) });
  for (const f of S.flyers) items.push({ z: f.z, f: () => drawFlyer(f, time) });
  for (const b of S.balls) items.push({ z: b.z, f: () => drawBall(b) });
  for (const pc of S.pieces) if (pc.kind !== 'ice') items.push({ z: pc.z + PIECES[pc.kind].d / 2, f: () => drawPiece(pc) });
  if (S.build && S.ghost) items.push({ z: -1, f: () => drawPiece(S.ghost, true) });
  for (const q of S.parts) items.push({ z: q.z, f: () => drawPart(q) });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.f();
  if (S.pack) drawBall({ x: 0, z: 0.6, r: S.pack.r, rot: time * 3, packing: true });
  drawPops();
  drawDark(time);
  drawFlakes(time);
  ctx.restore();
  drawHud(time);
}

function drawSky(time) {
  const g = ctx.createLinearGradient(0, 0, 0, yHor);
  g.addColorStop(0, '#050b1c'); g.addColorStop(1, '#1e3566');
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, yHor + 22);
  for (const s of STARS) {
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 1.5 + s.p);
    ctx.fillStyle = '#fff'; ctx.fillRect(s.x * W, s.y * yHor * 0.9, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  const mx = W * 0.82, my = yHor * 0.35, mr = Math.max(14, H * 0.045);
  const mg = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.5);
  mg.addColorStop(0, 'rgba(255,240,200,0.35)'); mg.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = mg; ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
  ctx.fillStyle = '#fff4d6'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
}

function drawHorizon(time) {
  // distant steppe far below the terricon
  const g = ctx.createLinearGradient(0, yHor, 0, yFar);
  g.addColorStop(0, '#2b3f6e'); g.addColorStop(1, '#152342');
  ctx.fillStyle = g; ctx.fillRect(-20, yHor, W + 40, yFar - yHor + 2);
  // other terricons on the horizon (Karaganda skyline)
  const hs = (yFar - yHor);
  ctx.fillStyle = '#1a2747';
  for (const [px, w, h] of [[0.12, 0.16, 0.55], [0.3, 0.1, 0.35], [0.7, 0.14, 0.5], [0.9, 0.12, 0.3]]) {
    ctx.beginPath(); ctx.moveTo(W * (px - w), yHor + 2); ctx.lineTo(W * px, yHor - hs * h); ctx.lineTo(W * (px + w), yHor + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,240,255,0.55)';
    ctx.beginPath(); ctx.moveTo(W * px - W * w * 0.22, yHor - hs * h * 0.78); ctx.lineTo(W * px, yHor - hs * h); ctx.lineTo(W * px + W * w * 0.22, yHor - hs * h * 0.78); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a2747';
  }
  // mine headframe silhouette
  const hx = W * 0.52, hy = yHor;
  ctx.strokeStyle = '#1a2747'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hx - 8, hy); ctx.lineTo(hx, hy - hs * 0.45); ctx.lineTo(hx + 8, hy); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx, hy - hs * 0.45, 4, 0, 6.283); ctx.stroke();
  // city lights
  for (const l of LIGHTS) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + l.p);
    ctx.fillStyle = l.c; ctx.fillRect(l.x * W, yHor + 2 + l.d * hs * 0.35, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
}

function drawCliffs() {
  // rocky snowy sides of the terricon outside the playable lane
  for (let j = 0; j < NZ; j++) {
    const z0 = j * CD, z1 = z0 + CD;
    const a = P(-HALF, z0), b = P(-HALF, z1), c = P(HALF, z0), d = P(HALF, z1);
    const shade = 40 + j * 1.2;
    ctx.fillStyle = `rgb(${shade * 0.9},${shade},${shade * 1.35})`;
    ctx.beginPath(); ctx.moveTo(-20, a.y + 1); ctx.lineTo(a.x, a.y + 1); ctx.lineTo(b.x, b.y); ctx.lineTo(-20, b.y); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W + 20, c.y + 1); ctx.lineTo(c.x, c.y + 1); ctx.lineTo(d.x, d.y); ctx.lineTo(W + 20, d.y); ctx.closePath(); ctx.fill();
  }
  // snowy rocks along the edges
  for (let j = 0; j < NZ; j += 2) {
    for (const side of [-1, 1]) {
      const p = P(side * (HALF + 0.4 + hash(j, side) * 0.8), j * CD + 0.3);
      ctx.fillStyle = '#3a4258'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * 0.7, p.s * 0.45, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(235,242,255,0.85)'; ctx.beginPath(); ctx.ellipse(p.x, p.y - p.s * 0.2, p.s * 0.55, p.s * 0.2, 0, 0, 6.283); ctx.fill();
    }
  }
  // the foot of the terricon: a ridge where the slope drops to the steppe
  const l = P(-HALF - 6, L), r = P(HALF + 6, L);
  ctx.strokeStyle = 'rgba(220,232,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.stroke();
}

function drawSlope() {
  const nl = P(-HALF * 1.6, 0), nr = P(HALF * 1.6, 0);
  const pg = ctx.createLinearGradient(0, yNear, 0, H + 20);
  pg.addColorStop(0, '#dfe8f5'); pg.addColorStop(1, '#b9c8e0');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo(nl.x - 40, nl.y); ctx.lineTo(nr.x + 40, nr.y); ctx.lineTo(W + 30, H + 30); ctx.lineTo(-30, H + 30); ctx.closePath(); ctx.fill();
  for (let j = NZ - 1; j >= 0; j--) {
    const z0 = j * CD, z1 = z0 + CD;
    const u = (z0 + z1) / 2 / L;
    const fog = u * 0.45;
    for (let i = 0; i < NX; i++) {
      const x0 = -HALF + i * CW, x1 = x0 + CW;
      const s = S.snow[j * NX + i];
      const n = hash(i, j) * 14;
      // bare = black coal of the terricon, full = fresh snow
      let r = 36 + (233 - 36) * s + n * s, g = 35 + (241 - 35) * s + n * s, b = 43 + (251 - 43) * s + n * 0.5;
      r = r * (1 - fog) + 120 * fog; g = g * (1 - fog) + 140 * fog; b = b * (1 - fog) + 190 * fog;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      const a = P(x0, z0), bb = P(x1, z0), c = P(x1, z1), d = P(x0, z1);
      ctx.beginPath(); ctx.moveTo(a.x - 0.5, a.y + 0.5); ctx.lineTo(bb.x + 0.5, bb.y + 0.5); ctx.lineTo(c.x + 0.5, c.y - 0.5); ctx.lineTo(d.x - 0.5, d.y - 0.5); ctx.closePath(); ctx.fill();
    }
  }
}

// the ball's route (ramps and ice included), and where it lands if it hits a ramp
function predictPath() {
  const pts = [];
  let x = 0, z = 0.6, h = 0, vh = 0, air = false, land = null;
  let dx = S.aim.x - x, dz = Math.max(0.4, S.aim.z - z);
  const len = Math.hypot(dx, dz); dx /= len; dz /= len;
  if (dz < 0.55) { dz = 0.55; dx = Math.sign(dx) * Math.sqrt(1 - dz * dz); }
  let vx = dx * BALL.v0, vz = dz * BALL.v0;
  const used = new Set();
  for (let k = 0; k < 70 && z < L; k++) {
    const dt = 0.05;
    vz = Math.min(BALL.maxV, vz + (BALL.gravity - BALL.drag * vz) * dt); vx *= 1 - 0.15 * dt;
    if (S.ev && S.ev.type === 'ice' && !air) vz = Math.min(BALL.maxV * EV.iceMaxV, vz + EV.iceAccel * dt);
    x += vx * dt; z += vz * dt;
    if (air) { h += vh * dt; vh -= 9.8 * dt; if (h <= 0 && vh < 0) { h = 0; air = false; land = land || { x, z }; } }
    else for (const pc of S.pieces) {
      const g = PIECES[pc.kind];
      if (Math.abs(x - pc.x) > g.w / 2 + 0.15 || Math.abs(z - pc.z) > g.d / 2) continue;
      if (pc.kind === 'ramp' && !used.has(pc)) { used.add(pc); air = true; h = 0.05; vh = RAMP_VH(vz); }
      else if (pc.kind === 'ice') { vx += (pc.x - x) * 10 * dt; vx *= 1 - 5 * dt; vz = Math.min(BALL.maxV * 1.2, vz + 6 * dt); }
    }
    if (Math.abs(x) > HALF - 0.3) { x = Math.sign(x) * (HALF - 0.3); vx = -vx * 0.55; }
    pts.push({ x, z, h });
  }
  return { pts, land };
}
function drawAim(time) {
  if (S.mode !== 'play' || S.build || (!S.pack && !S.pointerIn)) return;
  const alpha = S.pack ? 0.9 : 0.35;
  const { pts, land } = predictPath();
  ctx.fillStyle = `rgba(255,224,138,${alpha})`;
  pts.forEach((q, k) => {
    if (k % 2) return;
    const p = P(q.x, q.z, 0.05 + q.h);
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.s * 0.09), 0, 6.283); ctx.fill();
  });
  if (land) { // avalanche splash zone
    const r = S.pack ? S.pack.r : BALL.minR, R = 0.9 + r * 0.8, c = P(land.x, land.z);
    ctx.save(); ctx.setLineDash([6, 5]); ctx.lineDashOffset = -time * 20;
    ctx.strokeStyle = `rgba(255,140,120,${alpha})`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, R * c.s, R * c.s * 0.32, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
  } else {
    const t = P(S.aim.x, S.aim.z);
    ctx.strokeStyle = `rgba(255,224,138,${alpha})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(t.x, t.y, t.s * (0.5 + 0.08 * Math.sin(time * 6)), t.s * 0.22, 0, 0, 6.283); ctx.stroke();
  }
}

// pulsing ring + bouncing arrow on the spot the tutorial points at
function drawTutMarks(time) {
  if (!S.tut) return;
  let spot = null;
  if (S.tut.step === 'place') spot = TUT_SPOT;
  else if (S.tut.step === 'hold' || S.tut.step === 'aim') spot = S.pieces.find((pc) => pc.kind === 'ramp') || null;
  if (!spot) return;
  const p = P(spot.x, spot.z), k = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.save();
  ctx.strokeStyle = `rgba(255,224,138,${0.55 + 0.45 * k})`; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * (1.1 + 0.25 * k), p.s * (0.42 + 0.1 * k), 0, 0, 6.283); ctx.stroke();
  ctx.fillStyle = `rgba(255,224,138,${0.12 + 0.12 * k})`; ctx.fill();
  const ay = p.y - p.s * (1.4 + 0.25 * Math.sin(time * 6));
  ctx.fillStyle = '#ffd36b'; ctx.strokeStyle = 'rgba(20,8,30,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(p.x - p.s * 0.35, ay - p.s * 0.45); ctx.lineTo(p.x + p.s * 0.35, ay - p.s * 0.45); ctx.lineTo(p.x, ay); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
}

function drawBall(b) {
  const g0 = P(b.x, b.z), c = P(b.x, b.z, b.r * 0.92 + (b.h || 0)), R = b.r * c.s;
  const fade = b.z > L ? Math.max(0, 1 - (b.z - L) / 6) : 1;
  ctx.globalAlpha = fade;
  ctx.fillStyle = 'rgba(10,15,40,0.35)'; ctx.beginPath(); ctx.ellipse(g0.x, g0.y, R * 1.05, R * 0.3, 0, 0, 6.283); ctx.fill();
  const gr = ctx.createRadialGradient(c.x - R * 0.35, c.y - R * 0.4, R * 0.1, c.x, c.y, R);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e3ecf8'); gr.addColorStop(1, '#a9bedd');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, 6.283); ctx.fill();
  // rolling texture: lumps that travel over the surface
  ctx.save(); ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, 6.283); ctx.clip();
  for (let k = 0; k < 5; k++) {
    const ph = ((b.rot * 0.5 + k / 5) % 1 + 1) % 1;
    const yy = c.y + R * Math.cos(ph * Math.PI) * -0.95, xx = c.x + R * (hash(k, 3) - 0.5) * 1.2;
    ctx.fillStyle = 'rgba(150,170,205,0.35)';
    ctx.beginPath(); ctx.ellipse(xx, yy, R * 0.18, R * 0.1 * Math.sin(ph * Math.PI) + 0.5, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
  if (b.packing) {
    ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(12, R * 0.45)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('❄' + Math.round(S.pack.paid), c.x, c.y + R * 0.15);
  }
  ctx.globalAlpha = 1;
}

function drawMouse(m, time) {
  const p = P(m.x, m.z);
  const fadeIn = Math.min(1, (L + 0.5 - m.z) / 1.2);
  ctx.globalAlpha = Math.max(0, fadeIn);
  if (m.under) { // tunnelling miner: only a moving snow bump and a headlamp glow show
    const s = p.s, bob = Math.sin(time * 9 + m.phase) * s * 0.02;
    const gl = ctx.createRadialGradient(p.x, p.y - s * 0.1, 1, p.x, p.y - s * 0.1, s * 0.7);
    gl.addColorStop(0, `rgba(255,236,150,${0.3 + 0.15 * Math.sin(time * 6)})`); gl.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.1, s * 0.7, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(10,15,40,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.04, s * 0.44, s * 0.12, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#eef4fc'; ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 0.05 + bob, s * 0.38, s * 0.17, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(150,170,205,0.5)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.03, s * 0.3, s * 0.05, 0, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  const jump = m.jumpT > 0 ? Math.sin((1 - m.jumpT / 0.7) * Math.PI) * 1.6 : 0;
  const q = P(m.x, m.z, jump), s = q.s * m.d.h * mouseVis();
  if (m.type === 't') { // torch glow on the snow
    const gl = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.s * 1.4);
    gl.addColorStop(0, 'rgba(255,140,50,0.35)'); gl.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 1.4, 0, 6.283); ctx.fill();
  }
  if (m.type === 'b') { // drumbeat rings show the speed-up area
    const ph = (time * 1.6) % 1, rx = p.s * m.d.drum * (0.4 + 0.6 * ph);
    ctx.strokeStyle = `rgba(255,211,107,${0.55 * (1 - ph)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.32, 0, 0, 6.283); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(10,15,40,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.32, s * 0.08, 0, 0, 6.283); ctx.fill();
  drawMouseFigure(ctx, m.type, q.x, q.y, s, time + m.phase, m.hit > 0, 0, m);
  if (m.buffed) { // music notes over drum-boosted mice
    ctx.fillStyle = '#ffd36b'; ctx.font = `700 ${Math.max(10, s * 0.35)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('♪', q.x + s * 0.3, q.y - s * (1.05 + 0.08 * Math.sin(time * 8 + m.phase)));
  }
  ctx.globalAlpha = 1;
}

function drawFlyer(f, time) {
  const p = P(f.x, f.z, f.h), s = p.s * f.d.h * mouseVis();
  ctx.globalAlpha = Math.max(0, 1 - f.age / 1.8);
  if (f.type === 'cap') { // a popped-off thimble spinning away
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(f.rot);
    drawThimble(ctx, 0, s * 0.5, s * 1.6);
    ctx.restore();
  } else drawMouseFigure(ctx, f.type, p.x, p.y, s, time, true, f.rot, { hp: 0, armor: 0, pole: false, flying: true });
  ctx.globalAlpha = 1;
}

// default look of a fresh mouse of this type (for the intro card and the almanac)
function figState(type) { const d = MICE[type]; return { hp: type === 'K' ? D().kingHp : d.hp || 1, armor: d.armor || 0, pole: !!d.pole, flying: false }; }

function drawThimble(c, x, y, s) { // y = bottom edge of the thimble
  const g = c.createLinearGradient(x - s * 0.16, 0, x + s * 0.16, 0);
  g.addColorStop(0, '#8a93a6'); g.addColorStop(0.45, '#f2f5fa'); g.addColorStop(1, '#7d869a');
  c.fillStyle = g; c.beginPath();
  c.moveTo(x - s * 0.17, y); c.lineTo(x - s * 0.13, y - s * 0.24); c.quadraticCurveTo(x, y - s * 0.32, x + s * 0.13, y - s * 0.24); c.lineTo(x + s * 0.17, y); c.closePath(); c.fill();
  c.fillStyle = 'rgba(60,66,84,0.55)';
  for (let r = 0; r < 3; r++) for (let k = -2; k <= 2; k++) { c.beginPath(); c.arc(x + k * s * 0.05 * (1 - r * 0.15), y - s * (0.05 + r * 0.07), s * 0.012, 0, 6.283); c.fill(); }
  c.fillStyle = '#c9cfdb'; c.fillRect(x - s * 0.18, y - s * 0.03, s * 0.36, s * 0.035);
}

// front-facing mouse, (x,y) = feet, s = height in px. Replace with designer sprites later.
function drawMouseFigure(c, type, x, y, s, t, flash, rot, st) {
  c.save(); c.translate(x, y - s * 0.5); c.rotate(rot); c.translate(0, s * 0.5);
  const body = { m: '#9ea4b3', t: '#a8957f', s: '#8b92a3', K: '#7a6488', h: '#a3a9b8', z: '#a7adbb', g: '#9ea4b3', i: '#c4c9d4', j: '#a49a8c', d: '#7f8696', b: '#9ea4b3' }[type] || '#9ea4b3';
  const step = Math.sin(t * 1.4) * s * 0.05;
  if (type === 'K') { c.fillStyle = '#b01c34'; c.beginPath(); c.moveTo(-s * 0.36, -s * 0.62); c.lineTo(s * 0.36, -s * 0.62); c.lineTo(s * 0.42, -s * 0.02); c.lineTo(-s * 0.42, -s * 0.02); c.closePath(); c.fill(); }
  if (type === 'j' && st.pole) { // candy-cane vaulting pole
    c.lineCap = 'round'; c.lineWidth = Math.max(2, s * 0.07);
    c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(s * 0.34, 0); c.lineTo(s * 0.34, -s * 1.15); c.arc(s * 0.24, -s * 1.15, s * 0.1, 0, Math.PI, true); c.stroke();
    c.strokeStyle = '#d4263f'; c.setLineDash([s * 0.07, s * 0.07]); c.stroke(); c.setLineDash([]);
  }
  if (type === 'z') { // skis
    c.fillStyle = '#c0392b';
    c.beginPath(); c.ellipse(-s * 0.13, -s * 0.02, s * 0.045, s * 0.2, 0.08, 0, 6.283); c.fill();
    c.beginPath(); c.ellipse(s * 0.13, -s * 0.02, s * 0.045, s * 0.2, -0.08, 0, 6.283); c.fill();
  }
  if (type === 'k') { // skate blades
    c.strokeStyle = '#dfe7f2'; c.lineWidth = Math.max(1.5, s * 0.035); c.lineCap = 'round';
    for (const sx of [-0.12, 0.12]) { c.beginPath(); c.moveTo(s * (sx - 0.1), s * 0.02); c.lineTo(s * (sx + 0.09), s * 0.02); c.quadraticCurveTo(s * (sx + 0.13), s * 0.0, s * (sx + 0.11), -s * 0.03); c.stroke(); }
  }
  // feet
  c.fillStyle = '#e3a3ad';
  c.beginPath(); c.ellipse(-s * 0.12, -s * 0.03 + step, s * 0.08, s * 0.04, 0, 0, 6.283); c.fill();
  c.beginPath(); c.ellipse(s * 0.12, -s * 0.03 - step, s * 0.08, s * 0.04, 0, 0, 6.283); c.fill();
  // body + belly
  c.fillStyle = body; c.beginPath(); c.ellipse(0, -s * 0.33, s * 0.26, s * 0.3, 0, 0, 6.283); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(0, -s * 0.28, s * 0.15, s * 0.2, 0, 0, 6.283); c.fill();
  // arms (climbing pose)
  c.strokeStyle = body; c.lineWidth = Math.max(1.5, s * 0.07); c.lineCap = 'round';
  c.beginPath(); c.moveTo(-s * 0.2, -s * 0.45); c.lineTo(-s * 0.33, -s * 0.6 - step); c.moveTo(s * 0.2, -s * 0.45); c.lineTo(s * 0.33, -s * 0.6 + step); c.stroke();
  // head
  c.fillStyle = body;
  c.beginPath(); c.arc(-s * 0.17, -s * 0.92, s * 0.12, 0, 6.283); c.arc(s * 0.17, -s * 0.92, s * 0.12, 0, 6.283); c.fill();
  c.fillStyle = '#e8a5b0';
  c.beginPath(); c.arc(-s * 0.17, -s * 0.92, s * 0.07, 0, 6.283); c.arc(s * 0.17, -s * 0.92, s * 0.07, 0, 6.283); c.fill();
  c.fillStyle = body; c.beginPath(); c.arc(0, -s * 0.74, s * 0.18, 0, 6.283); c.fill();
  c.fillStyle = '#15151c'; c.beginPath(); c.arc(-s * 0.07, -s * 0.78, s * 0.028, 0, 6.283); c.arc(s * 0.07, -s * 0.78, s * 0.028, 0, 6.283); c.fill();
  c.fillStyle = '#e07a8a'; c.beginPath(); c.arc(0, -s * 0.69, s * 0.035, 0, 6.283); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(-s * 0.04, -s * 0.69); c.lineTo(-s * 0.2, -s * 0.72); c.moveTo(s * 0.04, -s * 0.69); c.lineTo(s * 0.2, -s * 0.72); c.stroke();

  if (type === 'k') { // red scarf flapping in the wind
    c.fillStyle = '#d4263f';
    c.beginPath(); c.ellipse(0, -s * 0.58, s * 0.2, s * 0.06, 0, 0, 6.283); c.fill();
    c.beginPath(); c.moveTo(s * 0.12, -s * 0.6); c.lineTo(s * (0.42 + 0.04 * Math.sin(t * 9)), -s * (0.66 + 0.05 * Math.sin(t * 7))); c.lineTo(s * 0.4, -s * 0.54); c.closePath(); c.fill();
  }
  if (type === 't') { // torch
    c.strokeStyle = '#6b4a2b'; c.lineWidth = Math.max(1.5, s * 0.05);
    c.beginPath(); c.moveTo(s * 0.33, -s * 0.5); c.lineTo(s * 0.36, -s * 0.95); c.stroke();
    const fl = 1 + Math.sin(t * 9) * 0.15;
    c.fillStyle = '#ff7a2a'; c.beginPath(); c.ellipse(s * 0.36, -s * 1.02, s * 0.07 * fl, s * 0.12 * fl, 0, 0, 6.283); c.fill();
    c.fillStyle = '#ffd36b'; c.beginPath(); c.ellipse(s * 0.36, -s * 1.0, s * 0.035, s * 0.06, 0, 0, 6.283); c.fill();
  }
  if (type === 's') { // pot-lid shield
    const sg = c.createRadialGradient(-s * 0.08, -s * 0.42, s * 0.02, 0, -s * 0.36, s * 0.3);
    sg.addColorStop(0, '#f4f7fb'); sg.addColorStop(1, '#8f99ab');
    c.fillStyle = sg; c.beginPath(); c.ellipse(0, -s * 0.36, s * 0.3, s * 0.27, 0, 0, 6.283); c.fill();
    c.strokeStyle = '#6c7487'; c.lineWidth = Math.max(1, s * 0.025); c.stroke();
    c.fillStyle = '#3d3f4a'; c.beginPath(); c.arc(0, -s * 0.36, s * 0.05, 0, 6.283); c.fill();
  }
  if (type === 'h' && st.armor > 0) drawThimble(c, 0, -s * 0.86, s);
  if (type === 'z') { // red beanie with a pom-pom + scarf
    c.fillStyle = '#d4263f'; c.beginPath(); c.arc(0, -s * 0.8, s * 0.17, Math.PI, 6.283); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(-s * 0.18, -s * 0.82, s * 0.36, s * 0.05);
    c.beginPath(); c.arc(0, -s * 0.99, s * 0.06, 0, 6.283); c.fill();
    c.fillStyle = '#2f80ed'; c.fillRect(-s * 0.16, -s * 0.6, s * 0.32, s * 0.06); c.fillRect(s * 0.06, -s * 0.6, s * 0.07, s * 0.2);
  }
  if (type === 'g' && !st.flying) { // the present
    c.fillStyle = '#d4263f'; c.fillRect(-s * 0.25, -s * 0.6, s * 0.5, s * 0.42);
    c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(-s * 0.25, -s * 0.24, s * 0.5, s * 0.06);
    c.fillStyle = '#ffd36b'; c.fillRect(-s * 0.04, -s * 0.6, s * 0.08, s * 0.42); c.fillRect(-s * 0.25, -s * 0.43, s * 0.5, s * 0.07);
    c.beginPath(); c.ellipse(-s * 0.08, -s * 0.64, s * 0.08, s * 0.05, -0.5, 0, 6.283); c.ellipse(s * 0.08, -s * 0.64, s * 0.08, s * 0.05, 0.5, 0, 6.283); c.fill();
  }
  if (type === 'd') { // Karaganda miner: helmet + headlamp + pickaxe
    c.strokeStyle = '#6b4a2b'; c.lineWidth = Math.max(1.5, s * 0.05);
    c.beginPath(); c.moveTo(-s * 0.33, -s * 0.6); c.lineTo(-s * 0.45, -s * 1.05); c.stroke();
    c.strokeStyle = '#8b93a5'; c.lineWidth = Math.max(1.5, s * 0.05);
    c.beginPath(); c.moveTo(-s * 0.62, -s * 0.98); c.quadraticCurveTo(-s * 0.45, -s * 1.1, -s * 0.28, -s * 1.02); c.stroke();
    c.fillStyle = '#f5c518'; c.beginPath(); c.arc(0, -s * 0.84, s * 0.19, Math.PI, 6.283); c.fill(); c.fillRect(-s * 0.22, -s * 0.86, s * 0.44, s * 0.05);
    c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(0, -s * 0.94, s * 0.05, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(255,240,160,0.3)'; c.beginPath(); c.arc(0, -s * 0.94, s * 0.14, 0, 6.283); c.fill();
  }
  if (type === 'b') { // toy drum + sticks
    const hitA = Math.sin(t * 10) * 0.5;
    c.fillStyle = '#d4263f'; c.beginPath(); c.ellipse(0, -s * 0.3, s * 0.24, s * 0.18, 0, 0, 6.283); c.fill();
    c.fillStyle = '#f4ecdc'; c.beginPath(); c.ellipse(0, -s * 0.4, s * 0.24, s * 0.08, 0, 0, 6.283); c.fill();
    c.strokeStyle = '#ffd36b'; c.lineWidth = Math.max(1, s * 0.025); c.beginPath();
    for (let k = 0; k < 5; k++) { const xx = -s * 0.2 + k * s * 0.1; c.moveTo(xx, -s * 0.36); c.lineTo(xx + s * 0.05, -s * 0.18); }
    c.stroke();
    c.strokeStyle = '#6b4a2b'; c.lineWidth = Math.max(1.5, s * 0.035);
    c.beginPath(); c.moveTo(-s * 0.3, -s * 0.62); c.lineTo(-s * 0.1, -s * 0.44 - hitA * s * 0.1); c.moveTo(s * 0.3, -s * 0.62); c.lineTo(s * 0.1, -s * 0.44 + hitA * s * 0.1); c.stroke();
  }
  if (type === 'K') { // crown + hp pips
    c.fillStyle = '#ffd36b'; c.beginPath();
    c.moveTo(-s * 0.15, -s * 0.86); c.lineTo(-s * 0.17, -s * 1.02); c.lineTo(-s * 0.07, -s * 0.94); c.lineTo(0, -s * 1.06);
    c.lineTo(s * 0.07, -s * 0.94); c.lineTo(s * 0.17, -s * 1.02); c.lineTo(s * 0.15, -s * 0.86); c.closePath(); c.fill();
    const pips = D().kingHp; // one pip per hit the King can take on this difficulty
    for (let i = 0; i < pips; i++) { c.fillStyle = i < st.hp ? '#ff5a6a' : 'rgba(255,255,255,0.2)'; c.beginPath(); c.arc((i - (pips - 1) / 2) * s * 0.12, -s * 1.15, s * 0.04, 0, 6.283); c.fill(); }
  }
  if (flash) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(0, -s * 0.5, s * 0.3, s * 0.5, 0, 0, 6.283); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
}

function quad(pts, fill, stroke) {
  ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
}
// walls, ramps and ice. ghost = the placement preview during the build phase
function drawPiece(pc, ghost) {
  const g = PIECES[pc.kind], x0 = pc.x - g.w / 2, x1 = pc.x + g.w / 2, zn = pc.z - g.d / 2, zf = pc.z + g.d / 2;
  const bad = ghost && placeProblem(pc.kind, pc.x, pc.z);
  ctx.save();
  ctx.globalAlpha = ghost ? 0.55 : pc.kind === 'ice' ? Math.min(1, pc.life / 6) : 1;
  if (pc.kind === 'ice') {
    quad([P(x0, zn), P(x1, zn), P(x1, zf), P(x0, zf)], 'rgba(160,215,255,0.78)', 'rgba(230,248,255,0.95)');
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { const z = zn + 0.5 + k; const a = P(pc.x - 0.25, z), b = P(pc.x + 0.15, z + 0.35); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  } else if (pc.kind === 'ramp') { // low edge near you, rising toward the bottom of the hill
    const hh = 0.55;
    quad([P(x0, zn), P(x0, zf), P(x0, zf, hh)], '#9fb2cf');
    quad([P(x1, zn), P(x1, zf), P(x1, zf, hh)], '#9fb2cf');
    quad([P(x0, zn), P(x1, zn), P(x1, zf, hh), P(x0, zf, hh)], '#f2f7fd', 'rgba(120,145,185,0.8)');
    ctx.strokeStyle = '#d4263f'; ctx.lineWidth = 2;
    for (const k of [0.3, 0.7]) { const a = P(x0 + g.w * k, zn + 0.1, 0.03), b = P(x0 + g.w * k, zf - 0.05, hh - 0.03); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  } else { // snow-block wall, facing you
    const hh = 0.75, dmg = pc.hp !== undefined ? pc.hp / pc.max : 1;
    quad([P(x0, zn, hh), P(x1, zn, hh), P(x1, zf, hh), P(x0, zf, hh)], '#ffffff', 'rgba(120,145,185,0.7)');
    quad([P(x0, zn), P(x1, zn), P(x1, zn, hh), P(x0, zn, hh)], '#dbe6f4', 'rgba(120,145,185,0.8)');
    ctx.strokeStyle = 'rgba(120,145,185,0.6)'; ctx.lineWidth = 1;
    const m1 = P(x0, zn, hh / 2), m2 = P(x1, zn, hh / 2); ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke();
    for (let k = 1; k < 4; k++) { const xx = x0 + (g.w * k) / 4, off = k % 2 ? 0 : hh / 2; const a = P(xx, zn, off), b = P(xx, zn, off + hh / 2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    if (dmg < 0.6) { ctx.strokeStyle = 'rgba(40,40,60,0.7)'; ctx.lineWidth = 1.5; const a = P(pc.x - 0.3, zn, hh), b = P(pc.x, zn, hh * 0.5), c = P(pc.x + 0.2, zn, hh * 0.15); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
  }
  if (bad) quad([P(x0, zn), P(x1, zn), P(x1, zf), P(x0, zf)], 'rgba(255,80,90,0.25)', 'rgba(255,90,100,0.9)');
  ctx.restore();
}

function drawPart(q) {
  const p = P(q.x, q.z, q.h);
  ctx.globalAlpha = Math.max(0, q.life / q.max);
  ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, q.size * p.s), 0, 6.283); ctx.fill();
  ctx.globalAlpha = 1;
}
function drawPops() {
  ctx.textAlign = 'center';
  for (const q of S.pops) {
    const p = P(q.x, q.z, q.h);
    ctx.globalAlpha = Math.min(1, q.life * 2);
    ctx.font = `800 ${Math.max(13, p.s * 0.45)}px system-ui, sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,20,0.6)'; ctx.strokeText(q.text, p.x, p.y); ctx.fillStyle = q.color; ctx.fillText(q.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}
function drawFlakes(time) {
  const heavy = evAlpha('snow'), dust = evAlpha('coal');
  const layers = heavy > 0 ? 3 : 1;          // snowfall: three layers of flakes, bigger and faster
  for (let l = 0; l < layers; l++) {
    const k = l === 0 ? 1 : heavy, big = 1 + 0.6 * heavy * (l > 0 ? 1 : 0);
    for (const f of FLAKES) {
      const fy = (f.y + l * 0.37) % 1, fx = (f.x + l * 0.53) % 1;
      const y = (fy * H + time * f.v * (1 + l * 0.4)) % (H + 10), x = (fx * W + Math.sin(time * 0.8 + f.w + l) * 14 + W) % W;
      ctx.fillStyle = dust > 0 && (f.w > 3) ? '#2b2a33' : '#fff'; // coal dust mixes black grains into the snow
      ctx.globalAlpha = (0.2 + f.s * 0.2) * k; ctx.beginPath(); ctx.arc(x, y, f.s * big, 0, 6.283); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// "the moon is gone": everything far away sinks into the dark; mice eyes glow, torches light their surroundings
function drawDark(time) {
  const a = evAlpha('dark');
  if (!a) return;
  const p0 = P(0, 1.2);
  const g = ctx.createRadialGradient(p0.x, p0.y, H * 0.06, p0.x, p0.y, Math.max(W, H) * 0.8);
  g.addColorStop(0, 'rgba(2,4,14,0)'); g.addColorStop(0.3, 'rgba(2,4,14,0.6)'); g.addColorStop(0.6, 'rgba(2,4,14,0.9)'); g.addColorStop(1, 'rgba(2,4,14,0.96)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  for (const m of S.mice) {
    if (m.dead || m.under) continue;
    const q = P(m.x, m.z), s = q.s * m.d.h * mouseVis();
    if (m.type === 't') { // the torch pushes the dark back
      const tg = ctx.createRadialGradient(q.x, q.y - s * 0.6, 1, q.x, q.y - s * 0.6, s * 2.2);
      tg.addColorStop(0, 'rgba(255,170,80,0.45)'); tg.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(q.x, q.y - s * 0.6, s * 2.2, 0, 6.283); ctx.fill();
    }
    const er = Math.max(1.4, s * 0.04), blink = Math.sin(time * 3 + m.phase) > 0.97 ? 0.2 : 1;
    ctx.fillStyle = '#fff36b'; ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.ellipse(q.x - s * 0.07, q.y - s * 0.78, er, er * blink, 0, 0, 6.283); ctx.ellipse(q.x + s * 0.07, q.y - s * 0.78, er, er * blink, 0, 0, 6.283); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

// in-game minutes since 00:00 on the night clock (CLOCK_START:00 -> 24:00 over GAME_TIME)
function clockMinutes() { return CLOCK_START * 60 + Math.floor(Math.min(S.t, GAME_TIME) / GAME_TIME * (24 - CLOCK_START) * 60); }
function drawHud(time) {
  if (S.mode === 'title') return;
  const fs = Math.max(14, Math.min(22, H * 0.035));
  ctx.textBaseline = 'middle';
  // night clock, FNAF-style: CLOCK_START:00 -> 00:00 compressed into GAME_TIME real seconds
  const left = Math.max(0, GAME_TIME - S.t);
  const tot = clockMinutes();
  const hh = Math.floor(tot / 60) % 24, mm = tot % 60;
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const fl = Math.max(0, S.clockFlash || 0);                   // a new hour: the clock swells and glows gold
  pill(W / 2, fs * 1.3 * (1 + 0.25 * fl), '🕛 ' + clock, fs * 1.1 * (1 + 0.35 * fl), left < 15 || fl > 0 ? '#ffd36b' : '#f6efe0');
  // lives (trees) + score
  const row2 = W < 620 ? fs * 3.3 : fs * 1.3; // narrow screens: lives + score go under the clock
  const maxLives = D().lives;
  pill(0, row2, maxLives <= 10 ? '🎄'.repeat(S.lives) + '·'.repeat(maxLives - S.lives) : `🎄 ${S.lives}/${maxLives}`, fs * (W < 620 ? 0.85 : 1), '#fff', 'left');
  pill(W - fs * 3.5, row2, '★ ' + S.score, fs, '#ffd36b');
  if (S.ev) { // active event: name + seconds left
    const name = tr('ev_' + S.ev.type).split('!')[0];
    pill(W / 2, W < 620 ? fs * 5.3 : fs * 3.3, name + ' · ' + Math.max(0, Math.ceil(S.ev.dur - S.ev.t)) + 's', fs * 0.85, '#bfe9ff');
  }
  // snow supply
  const bw = Math.min(W * 0.36, 260), bh = fs * 0.7, bx = 14, by = H - bh - 16;
  ctx.fillStyle = 'rgba(9,20,42,0.75)'; roundRect(bx - 6, by - fs * 1.3, bw + 12, bh + fs * 1.3 + 8, 10); ctx.fill();
  ctx.fillStyle = '#cfe3ff'; ctx.font = `700 ${fs * 0.75}px system-ui, sans-serif`; ctx.textAlign = 'left';
  ctx.fillText('❄ ' + Math.floor(S.supply) + ' / ' + SUPPLY_MAX, bx, by - fs * 0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(bx, by, bw, bh, bh / 2); ctx.fill();
  ctx.fillStyle = S.supply < 1 ? '#ff8a8a' : '#e9f2ff'; roundRect(bx, by, Math.max(bh, (bw * S.supply) / SUPPLY_MAX), bh, bh / 2); ctx.fill();
  if (S.intro && !S.build) drawIntro(time, fs);
  if (S.banner) {
    const b = S.banner, a = Math.min(1, b.life / 0.4, (b.max - b.life) / 0.15 + 0.05);
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    let big = Math.max(30, Math.min(64, W * 0.07)) * (1 + 0.15 * Math.max(0, 1 - (b.max - b.life) / 0.2));
    const font = (px) => `900 ${px}px "Trebuchet MS", system-ui, sans-serif`;
    ctx.font = font(big);
    // long texts (hints) must fit the screen: shrink, wrap to at most 2 lines, shrink again if still too wide
    let lines = [b.text];
    if (ctx.measureText(b.text).width > W * 0.92) {
      big *= 0.6; ctx.font = font(big);
      const cut = b.text.indexOf('! '); // prefer breaking between sentences
      lines = cut > 0 ? [b.text.slice(0, cut + 1), b.text.slice(cut + 2)] : wrapText(b.text, W * 0.92).slice(0, 2);
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (widest > W * 0.92) { big *= (W * 0.92) / widest; ctx.font = font(big); }
    }
    ctx.lineWidth = Math.max(4, big * 0.13); ctx.strokeStyle = 'rgba(20,8,30,0.8)'; ctx.fillStyle = b.color;
    lines.forEach((l, k) => { const y = H * 0.3 + (k - (lines.length - 1) / 2) * big * 1.15; ctx.strokeText(l, W / 2, y); ctx.fillText(l, W / 2, y); });
    ctx.globalAlpha = 1;
  }
  ctx.textBaseline = 'alphabetic';
}
function wrapText(text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) { const t2 = line ? line + ' ' + w : w; if (ctx.measureText(t2).width > maxW && line) { lines.push(line); line = w; } else line = t2; }
  if (line) lines.push(line);
  return lines;
}
function drawIntro(time, fs) {
  const it = S.intro, a = Math.max(0, Math.min(1, it.life / 0.4, (it.max - it.life) / 0.3 + 0.05));
  const w = Math.min(W * 0.92, 420), hgt = fs * 4.4, x = W / 2 - w / 2, y = W < 620 ? fs * 4.6 : fs * 2.7;
  const slide = (1 - Math.min(1, (it.max - it.life) / 0.3)) * -20;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(9,20,42,0.92)'; roundRect(x, y + slide, w, hgt, 14); ctx.fill();
  ctx.strokeStyle = '#f2b84b'; ctx.lineWidth = 2; ctx.stroke();
  const fig = hgt * 0.78;
  drawMouseFigure(ctx, it.type, x + fig * 0.62, y + slide + hgt - fs * 0.45, fig, time * 4, false, 0, figState(it.type));
  const [name, tip] = mname(it.type);
  const tx = x + fig * 1.25, tw = w - fig * 1.25 - 12;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2b84b'; ctx.font = `800 ${fs * 0.62}px system-ui, sans-serif`; ctx.fillText(tr('newMouse').toUpperCase(), tx, y + slide + fs * 1.05);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${fs * 0.95}px system-ui, sans-serif`; ctx.fillText(name, tx, y + slide + fs * 2.1);
  ctx.fillStyle = '#cfe3ff'; ctx.font = `600 ${fs * 0.68}px system-ui, sans-serif`;
  wrapText(tip, tw).slice(0, 2).forEach((ln, k) => ctx.fillText(ln, tx, y + slide + fs * 2.95 + k * fs * 0.85));
  ctx.globalAlpha = 1; ctx.textBaseline = 'middle';
}
function pill(x, y, text, fs, color, align) {
  ctx.font = `800 ${fs}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + fs * 1.2;
  const lx = align === 'left' ? 10 : x - w / 2;
  ctx.fillStyle = 'rgba(9,20,42,0.75)'; roundRect(lx, y - fs * 0.8, w, fs * 1.6, fs * 0.8); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, lx + w / 2, y + 1);
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ------------------------------------------------------------------ input
function aimFrom(e) { const w = screenToWorld(e.clientX, e.clientY); S.aim.x = w.x; S.aim.z = w.z; }
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); audio.resume();
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  aimFrom(e);
  if (S.build) { buildTap(S.aim.x, S.aim.z); return; }
  S.pointerIn = true; startPack();
});
cv.addEventListener('pointermove', (e) => {
  aimFrom(e); S.pointerIn = e.pointerType === 'mouse' || !!S.pack;
  if (S.build) S.ghost = { kind: S.tool, x: S.aim.x, z: S.aim.z, hp: 1, max: 1, life: 99 };
});
cv.addEventListener('pointerup', (e) => { aimFrom(e); if (!S.build) launch(); if (e.pointerType !== 'mouse') { S.pointerIn = false; if (S.build) S.ghost = null; } });
cv.addEventListener('pointercancel', () => { if (S.pack) { S.supply = Math.min(SUPPLY_MAX, S.supply + S.pack.paid); S.pack = null; } });
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !S.pack) S.pointerIn = false; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (paused) resumeGame(); else pauseGame(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); }); // phone locked / tab switched

function toggleMute() { audio.setMuted(!audio.isMuted()); document.getElementById('mute').textContent = audio.isMuted() ? '🔇' : '🔊'; }
document.getElementById('mute').onclick = () => { audio.resume(); toggleMute(); };
document.getElementById('btn-play').onclick = () => { audio.resume(); audio.sfx.click(); startGame(); };
document.getElementById('btn-again').onclick = () => { audio.sfx.click(); startGame(); };
document.getElementById('pause').onclick = () => { audio.sfx.click(); pauseGame(); };
document.getElementById('btn-resume').onclick = () => { audio.sfx.click(); resumeGame(); };
document.getElementById('btn-menu').onclick = () => { audio.sfx.click(); toMenu(); };
document.getElementById('btn-menu-end').onclick = () => { audio.sfx.click(); toMenu(); };
document.querySelectorAll('[data-lang]').forEach((b) => {
  b.onclick = () => { lang = b.dataset.lang; try { localStorage.setItem('nsn_lang', lang); } catch (e) { /* ignore */ } applyLang(); buildAlmanac(); if (S.tut) document.getElementById('tut-text').textContent = tr('tut_' + S.tut.step); audio.sfx.click(); };
});
function buildAlmanac() {
  const grid = document.getElementById('mice-grid');
  grid.innerHTML = '';
  for (const ty of ALMANAC) {
    const el = document.createElement('div'); el.className = 'mouse';
    const c = document.createElement('canvas'), px = 64, dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = px * dpr; c.height = px * dpr; c.style.width = c.style.height = px + 'px';
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sz = ty === 'K' ? 34 : ty === 'i' ? 30 : 48;
    drawMouseFigure(g, ty, px / 2, px - 6, sz, 1, false, 0, figState(ty));
    const [name, tip] = mname(ty);
    const txt = document.createElement('div');
    const nb = document.createElement('b'); nb.textContent = name;
    const tp = document.createElement('span'); tp.textContent = tip;
    txt.append(nb, tp); el.append(c, txt); grid.appendChild(el);
  }
}
document.querySelectorAll('[data-tool]').forEach((el) => { el.onclick = () => {
  S.tool = el.dataset.tool; audio.sfx.click(); updateBuildBar();
  if (S.tut && S.tut.step === 'tool' && S.tool === 'ramp') setTut('place');
}; });
document.getElementById('tut-skip').onclick = () => { audio.sfx.click(); finishTut(); };
document.getElementById('btn-tut').onclick = () => { try { localStorage.removeItem(TUT_KEY); } catch (e) { /* ignore */ } audio.resume(); audio.sfx.click(); startGame(); };
document.getElementById('bb-go').onclick = () => { audio.sfx.click(); endBuild(); };
document.getElementById('btn-mice').onclick = () => { audio.sfx.click(); document.getElementById('card-start').classList.add('hidden'); document.getElementById('card-mice').classList.remove('hidden'); };
document.getElementById('btn-back').onclick = () => { audio.sfx.click(); document.getElementById('card-mice').classList.add('hidden'); document.getElementById('card-start').classList.remove('hidden'); };

// ------------------------------------------------------------------ loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}
window.addEventListener('resize', resize);
resize(); applyLang(); buildAlmanac();
document.getElementById('mute').textContent = audio.isMuted() ? '🔇' : '🔊';
requestAnimationFrame(frame);

// test / debug hook
function setDiff(d) {
  if (!DIFFS[d]) return;
  diff = d;
  try { localStorage.setItem('nsn_pov_diff', d); } catch (e) { /* ignore */ }
  document.querySelectorAll('[data-diff]').forEach((b) => { b.classList.toggle('active', b.dataset.diff === d); b.setAttribute('aria-checked', b.dataset.diff === d); });
  document.getElementById('diff-tip').textContent = tr('d_' + d + '_tip');
}
document.querySelectorAll('[data-diff]').forEach((b) => { b.onclick = () => { audio.sfx.click(); setDiff(b.dataset.diff); }; });
setDiff(diff);
window.__pov = { setDiff, get diff() { return diff; }, makePlan, startEvent, pauseGame, resumeGame, toMenu, get paused() { return paused; }, setTut, finishTut, get S() { return S; }, update, startGame, P, screenToWorld, startPack, launch, placePiece, endBuild, PIECES };
