// Karaganda Nutcracker.
// POV from the top of a snowy terricon: pack a snowball, aim, release; it rolls downhill,
// grows on fresh snow, shrinks on bare coal, and bowls over mice climbing toward the tree.
// Pseudo-3D: a 2D canvas with a stylised perspective, so every object can be a flat 2D sprite.
import { createRoadArt, paintRoadPass, paintRoadside } from './road-art.js';
import { paintAlpineScenery } from './scenery.js';
import { drawStoryMouse, drawStoryThimble } from './mouse-art.js';
import { paintPiece, wallDamageStage } from './piece-art.js';
import { audio } from '../js/audio.js';
import { playStory, storySeen } from './cutscene.js';
import { drawStoryNutcracker } from './story-art.js';

// ------------------------------------------------------------------ tuning
const L = 26;               // slope length (world units)
const HALF = 6;             // half width of the playable slope
// The Nutcracker stands by the tree at the bottom-left of the slope. His "Crack!" sends a shockwave over the
// last stretch before the tree: plain mice fly, armour pops, everyone else is shoved back and stunned.
const CRACK = { first: 12, reach: 8, push: 4, stun: 1.2, kingPush: 2, kingStun: 0.8, wave: 0.55, fx: 1.2 };
const NUT_POS = { x: -HALF + 0.85, z: 2.2 };
const K = 3.2;              // perspective strength: far scale = 1 / (1 + K)
const NX = 16, NZ = 40;     // snow grid resolution
const CW = (HALF * 2) / NX, CD = L / NZ;
const GAME_TIME = 210;      // seconds until the midnight bell (jam brief: a session must last 3–10 min)
const CLOCK_START = 18;      // the HUD clock runs CLOCK_START:00 -> 00:00 (midnight bell) over GAME_TIME
const TS = GAME_TIME / 150; // the schedule below was tuned for 150 s; every timing is stretched by TS
// difficulty levels: everything else in the game is tuned for 'normal'
// pace: how fast the night clock and its schedule (unlocks, packs, King, weather, build timers) run against real
// time. Mice and balls keep their real speed. Easy is a short ~2-minute night, the one shown in demos.
const DIFFS = {
  easy:   { regen: 1.6, lives: 7,  spawn: 1.35, speed: 0.85, kingHp: 3, pack: -1, recovery: 1.15, crack: 20, pace: 2 },
  normal: { regen: 1.2, lives: 5,  spawn: 1.0,  speed: 1.0,  kingHp: 5, pack: 0, recovery: 1, crack: 25, pace: 1 },
  hard:   { regen: 1.0, lives: 3,  spawn: 0.8,  speed: 1.12, kingHp: 7, pack: 1, recovery: 0.9, crack: 30, pace: 1 },
};
let diff = 'normal';
try { const d = localStorage.getItem('nsn_pov_diff'); if (DIFFS[d]) diff = d; } catch (e) { /* ignore */ }
const D = () => DIFFS[(S && S.diff) || diff];
const LIVES = DIFFS.normal.lives; // kept for reference; a night uses D().lives
// mice looked tiny on phones: draw them bigger (more on small screens) and grow the hitbox a bit so a hit matches what you see
const MOUSE_HIT = 1.15;
const mouseVis = () => (Math.min(W, H) < 500 ? 1.35 : 1.15);
// Body width of each mouse as mouse-art.js draws it, in units of its height (measured from the drawings),
// taken at the largest draw scale so a mouse never looks wider than the gap it walks through on any screen.
const BODY_W = { m: 0.82, t: 1.02, h: 0.80, z: 0.99, s: 0.86, g: 0.72, i: 0.73, j: 0.79, d: 1.04, b: 0.76, k: 0.98, K: 0.9 };
const VIS_MAX = 1.35;
const mouseWidth = (m) => (BODY_W[m.type] || 0.85) * m.d.h * VIS_MAX;
let WALL_GAP = 1; // set below once MICE exists: the narrowest gap allowed between two walls = one plain mouse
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
const KING = { rageSpeed: 1.4, commandDelay: 0.85, rageNotice: 1.8 };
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
  K: { speed: 0.55, rad: 0.85, h: 1.8, score: 300 }, // Mouse King
};
WALL_GAP = BODY_W.m * MICE.m.h * VIS_MAX + 0.02; // ≈1.02 world units
// Unlocks and packs are scheduled in combat seconds. Build time is separate.
const TIERS = [['t', 'h', 'z'], ['s', 'g', 'j'], ['d', 'b']];
const TIER_PICK = [3, 3, 2];
const TIER_WINDOW = [[17, 49], [76, 102], [103, 119]];
const WEIGHT = { t: 0.7, h: 1.6, z: 1.45, s: 1.1, g: 0.9, j: 1.25, d: 0.9, b: 0.65 };
// [time window, base count, minimum recovery before the next ambient spawn]
const PACK_WINDOW = [
  [55, 59, 4, 7],
  [122, 127, 5, 8],
  [142, 145, 5, 9],
  [175, 179, 6, 9],
  [190, 194, 6, 10],
];
const MIXED_PACKS = [
  { mice: ['t', 's'], forms: ['column', 'wedge'] },
  { mice: ['b', 'z', 'z'], forms: ['wedge', 'line'] },
  { mice: ['g', 'h', 'h'], forms: ['blob', 'wedge'] },
  { mice: ['d', 'j'], forms: ['column', 'line'] },
];
const ACT_SPAWN = [5.8, 5.0, 4.4];
const KING_WINDOW = [150, 154];
const KING_RECOVERY = 9;
const FORMATIONS = ['wedge', 'line', 'column', 'blob'];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const between = (a, b) => a + Math.random() * (b - a);
function makePlan() {
  const unlock = [['m', 0, 5]]; // [type, night second it starts appearing, spawn weight]
  TIERS.forEach((tier, k) => {
    const picks = shuffle(tier.slice()).slice(0, TIER_PICK[k]);
    const [a, b] = TIER_WINDOW[k], span = (b - a) / picks.length;
    picks.forEach((ty, i) => unlock.push([ty, (a + span * i + Math.random() * span * 0.6), WEIGHT[ty]]));
  });
  const mixes = [MIXED_PACKS[0], ...shuffle(MIXED_PACKS.slice(1))];
  const packs = PACK_WINDOW.map(([a, b, count, recovery], i) => {
    const mix = mixes[i - 1];
    const forms = mix?.forms || FORMATIONS;
    return {
      at: between(a, b), n: count + Math.floor(Math.random() * 2), recovery,
      form: forms[Math.floor(Math.random() * forms.length)], mice: mix?.mice || [],
    };
  });
  const escorts = shuffle(['h', 's', 'j']).slice(0, 2);
  return { unlock, packs, kingAt: between(...KING_WINDOW), escorts };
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
  ru: { title: 'Карагандинский Щелкунчик', sub: 'Щелкунчик держит вершину террикона. Мыши лезут к ёлке — продержись до полуночи!',
    how1: 'Зажми — лепи снежок (дольше держишь — больше ком)', how2: 'Веди мышью или пальцем — целься', how3: 'Отпусти — ком катится вниз: растёт на белом снегу, тает на чёрном угле', coal: 'Чёрное — уголь: тут ком тает! Кати по снегу',
    ev_snow: '❄ Снегопад! Снег на склоне и запас снежков восстанавливаются быстрее',
    ev_ice: '⛸ Гололёд! Комы скользят и не растут, мыши бегут быстрее — идут мыши на коньках',
    ev_dark: '🌑 Луна скрылась! Темно — следи за светящимися глазами мышей',
    ev_coal: '⛏ Угольная пыль! Ветер с шахты чернит склон — кати по белому снегу',
    pause: 'Пауза', resume: 'Продолжить', menu: 'Главное меню',
    how4: 'Мыши с факелами топят снег. Мышей со щитом сбивает только большой ком', play: 'Играть', win: 'Полночь! Ёлка спасена', lose: 'Мыши добрались до ёлки',
    again: 'Ещё раз', score: 'Очки', best: 'Рекорд', portrait: 'Совет: поверни телефон горизонтально', combo: 'КОМБО ×{n}', strike: 'СТРАЙК!', king: 'Мышиный король!', king_command: 'Приказ короля!', king_rage: 'Ярость короля!',
    detail: 'Сбито мышей: {k} · лучшее комбо: ×{c}', newMouse: 'Новая мышь!', almanac: 'Все мыши', d_easy: 'Лёгкая', d_normal: 'Обычная', d_hard: 'Трудная', d_easy_tip: 'Больше снега и жизней, мыши медленнее', d_normal_tip: 'Как задумано', d_hard_tip: 'Меньше снега, мыши быстрее, Король крепче', back: 'Назад', buildTitle: 'Стройка', go: 'В бой ▶', wall: 'Стена', ramp: 'Трамплин', ice: 'Лёд', buildBanner: 'Стройка!', wave: 'Волна {n}/{N}',
    tip_wall: 'Мыши обходят её или грызут — и сбиваются в кучу для комбо. Твой ком пробьёт стену.',
    tip_ramp: 'Ком взлетает и падает лавиной: сбивает всех рядом, даже щиты и напёрстки.',
    tip_ice: 'Ведёт комы прямо и разгоняет их. Мыши скользят назад (кроме лыжников).',
    buildHint: 'Тап по склону — поставить, тап по постройке — убрать. Снег на стройку = меньше снежков.',
    how5: 'Перед волнами — стройка: стены, трамплины и лёд стоят снега', tutBtn: 'Обучение', skip: 'Пропустить', storyBtn: 'История', crack: 'Щёлк!', crackReady: 'Щелкунчик готов: «Щёлк!»', how6: 'Щелкунчик у ёлки: «Щёлк!» отбрасывает мышей у вершины (кнопка с орехом, пробел или тап по нему)', storyNext: 'Дальше', storyGo: 'В бой!',
    story1t: 'Сочельник в Караганде', story1: 'После последней смены шахтёры поставили ёлку на вершине старого террикона. Старый шахтёр вырезал из дерева Щелкунчика, чтобы он её охранял.',
    story2t: 'Глубоко в заброшенной шахте', story2: 'Просыпается Мышиный король. Его армия выбирается из шахты — в шахтёрских касках, с факелами и угольной пылью. Им нужны ёлка и подарки.',
    story3t: 'С темнотой игрушки оживают', story3: 'У Щелкунчика нет сабли — только снег. Удержи вершину террикона до полуночного колокола!',
    tut_tool: 'Обучение: выбери «Трамплин» на панели сверху', tut_place: 'Тапни светящееся место на склоне — поставь трамплин',
    tut_go: 'Отлично! Жми «В бой ▶», чтобы начать ночь', tut_hold: 'Зажми палец на склоне — лепи снежок',
    tut_aim: 'Веди к трамплину — красный круг покажет, где упадёт ком. Отпусти!', tut_watch: 'Лавина! Так сбивают даже мышей со щитами.',
    tut_done: 'Готово! Продержись до полуночи. Каждая новая мышь покажет, как её победить.' },
  en: { title: 'Karaganda Nutcracker', sub: 'The Nutcracker holds the top of the terricon. Mice are climbing to the tree — hold until midnight!',
    how1: 'Hold to pack a snowball (hold longer = bigger)', how2: 'Move the mouse or your finger to aim', how3: 'Release — it rolls downhill: grows on white snow, melts on black coal', coal: 'Black is coal: your ball melts here! Roll on snow',
    ev_snow: '❄ Snowfall! Slope snow and your snowball supply refill faster',
    ev_ice: '⛸ Black ice! Balls slide and don’t grow, mice run faster — skater mice are coming',
    ev_dark: '🌑 The moon is gone! It’s dark — watch for glowing mouse eyes',
    ev_coal: '⛏ Coal dust! Wind from the mine blackens the slope — roll on white snow',
    pause: 'Paused', resume: 'Resume', menu: 'Main menu',
    how4: 'Torch mice melt the snow. Shield mice only fall to a big ball', play: 'Play', win: 'Midnight! The tree is safe', lose: 'The mice reached the tree',
    again: 'Play again', score: 'Score', best: 'Best', portrait: 'Tip: turn your phone sideways', combo: 'COMBO ×{n}', strike: 'STRIKE!', king: 'The Mouse King!', king_command: 'Royal command!', king_rage: 'King’s rage!',
    detail: 'Mice knocked down: {k} · best combo: ×{c}', newMouse: 'New mouse!', almanac: 'All mice', d_easy: 'Easy', d_normal: 'Normal', d_hard: 'Hard', d_easy_tip: 'More snow and lives, slower mice', d_normal_tip: 'As designed', d_hard_tip: 'Less snow, faster mice, a tougher King', back: 'Back', buildTitle: 'Build', go: 'Go ▶', wall: 'Wall', ramp: 'Ramp', ice: 'Ice', buildBanner: 'Build!', wave: 'Wave {n}/{N}',
    tip_wall: 'Mice walk around it or gnaw through — they bunch up for combos. Your own ball crashes through it.',
    tip_ramp: 'Balls fly off it and land like an avalanche: everything nearby falls, shields and thimbles too.',
    tip_ice: 'Guides your balls straight and speeds them up. Mice slip and slide back (not skiers).',
    buildHint: 'Tap the slope to place, tap a piece to remove. Snow you build with is snow you can’t throw.',
    how5: 'Before each wave you build: walls, ramps and ice cost snow', tutBtn: 'Tutorial', skip: 'Skip', storyBtn: 'Story', crack: 'Crack!', crackReady: 'The Nutcracker is ready: Crack!', how6: 'The Nutcracker by the tree: Crack! throws back the mice near the top (nut button, Space or tap him)', storyNext: 'Next', storyGo: 'To battle!',
    story1t: 'Christmas Eve in Karaganda', story1: 'After the last shift, the miners put up a Christmas tree on top of the old terricon. An old miner carved a wooden Nutcracker to guard it.',
    story2t: 'Deep in the abandoned shaft', story2: 'The Mouse King wakes up. His army climbs out of the mine in miner helmets, with torches and coal dust. They want the tree and the gifts.',
    story3t: 'At nightfall the toys come alive', story3: 'The Nutcracker has no sword — only snow. Hold the top of the terricon until the midnight bell!',
    tut_tool: 'Tutorial: pick the Ramp in the bar at the top', tut_place: 'Tap the glowing spot on the slope to place the ramp',
    tut_go: 'Nice! Press Go ▶ to start the night', tut_hold: 'Press and hold on the slope to pack a snowball',
    tut_aim: 'Slide to aim at the ramp — the red ring shows where it lands. Let go!', tut_watch: 'Avalanche! That knocks down even shield mice.',
    tut_done: 'You’re ready! Hold out until midnight. Each new mouse shows how to beat it.' },
  kk: { title: 'Қарағанды Жаңғақ шағушысы', sub: 'Жаңғақ шағушы террикон басын қорғайды. Тышқандар шыршаға өрмелеп келеді — түн ортасына дейін шыда!',
    how1: 'Басып тұр — қар домалағын жаса (ұзақ ұстасаң — үлкен)', how2: 'Тінтуірмен немесе саусақпен бағытта', how3: 'Жібер — домалақ төмен домалайды: ақ қарда үлкейеді, қара көмірде ериді', coal: 'Қара — көмір: мұнда домалақ ериді! Қармен домалат',
    ev_snow: '❄ Қар жауды! Беткейдегі қар мен домалақ қоры тезірек толады',
    ev_ice: '⛸ Көктайғақ! Домалақтар сырғанайды, үлкеймейді, тышқандар жылдамырақ — конькиші тышқандар келеді',
    ev_dark: '🌑 Ай бұлтқа жасырынды! Қараңғы — тышқандардың жарқыраған көзіне қара',
    ev_coal: '⛏ Көмір шаңы! Шахтадан соққан жел беткейді қарайтады — ақ қармен домалат',
    pause: 'Үзіліс', resume: 'Жалғастыру', menu: 'Басты мәзір',
    how4: 'Алауы бар тышқандар қарды ерітеді. Қалқанды тышқанды тек үлкен домалақ құлатады', play: 'Ойнау', win: 'Түн ортасы! Шырша аман', lose: 'Тышқандар шыршаға жетті',
    again: 'Қайта ойнау', score: 'Ұпай', best: 'Рекорд', portrait: 'Кеңес: телефонды көлденең бұр', combo: 'КОМБО ×{n}', strike: 'СТРАЙК!', king: 'Тышқандар патшасы!', king_command: 'Патша бұйрығы!', king_rage: 'Патшаның қаһары!',
    detail: 'Құлатылған тышқандар: {k} · үздік комбо: ×{c}', newMouse: 'Жаңа тышқан!', almanac: 'Барлық тышқандар', d_easy: 'Жеңіл', d_normal: 'Қалыпты', d_hard: 'Қиын', d_easy_tip: 'Қар мен өмір көбірек, тышқандар баяу', d_normal_tip: 'Ойластырылғандай', d_hard_tip: 'Қар аз, тышқандар жылдам, Патша мықтырақ', back: 'Артқа', buildTitle: 'Құрылыс', go: 'Шайқас ▶', wall: 'Қабырға', ramp: 'Трамплин', ice: 'Мұз', buildBanner: 'Құрылыс!', wave: 'Толқын {n}/{N}',
    tip_wall: 'Тышқандар айналып өтеді не кеміреді — комбоға жиналады. Өз домалағың оны бұзып өтеді.',
    tip_ramp: 'Домалақ ұшып, көшкіндей құлайды: жанындағының бәрін, қалқан мен оймақты да құлатады.',
    tip_ice: 'Домалақтарды түзу бағыттап, жылдамдатады. Тышқандар тайып, артқа сырғиды (шаңғышылардан басқа).',
    buildHint: 'Беткейді түрт — қою, құрылысты түрт — алып тастау. Құрылысқа кеткен қар — лақтырылмайтын қар.',
    how5: 'Әр толқын алдында құрылыс: қабырға, трамплин мен мұз қар тұрады', tutBtn: 'Үйрену', skip: 'Өткізу', storyBtn: 'Әңгіме', crack: 'Сарт!', crackReady: 'Жаңғақ шағушы дайын: «Сарт!»', how6: 'Шырша жанындағы Жаңғақ шағушы: «Сарт!» шыңға жақын тышқандарды кері лақтырады (жаңғақ батырмасы, бос орын немесе оны түрт)', storyNext: 'Әрі қарай', storyGo: 'Шайқасқа!',
    story1t: 'Қарағандыдағы Рождество қарсаңы', story1: 'Соңғы ауысымнан кейін кеншілер ескі террикон басына шырша қойды. Қарт кенші оны күзету үшін ағаштан Жаңғақ шағушы ойып жасады.',
    story2t: 'Тастанды шахтаның тереңінде', story2: 'Тышқандар патшасы оянды. Оның әскері шахтадан кенші дулығаларымен, алаулармен және көмір шаңымен шығып келеді. Оларға шырша мен сыйлықтар керек.',
    story3t: 'Түн түскенде ойыншықтар тіріледі', story3: 'Жаңғақ шағушының қылышы жоқ — тек қар бар. Террикон басын түн ортасындағы қоңырауға дейін ұста!',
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
    b: ['Мышь-барабанщик', 'Ускоряет мышей рядом. Сбей первым!'], k: ['Мышь на коньках', 'Приходит в гололёд. Очень быстрая — целься с упреждением.'], K: ['Мышиный король', 'Удары большим комом: {hp}.'] },
  en: { m: ['Mouse', 'Just runs for the tree.'], t: ['Torch mouse', 'Melts the snow — balls shrink on coal.'], s: ['Shield mouse', 'Small balls shatter. Pack a big one!'],
    h: ['Thimble mouse', 'The thimble takes one hit.'], z: ['Skier mouse', 'Zigzags across the slope. Aim ahead of it.'],
    g: ['Gift mouse', 'The present bursts into 3 mouselings.'], i: ['Mouseling', 'Tiny and very fast.'],
    j: ['Jumper mouse', 'Vaults over the first small ball.'], d: ['Miner mouse', 'Digs under the snow, pops out near the top.'],
    b: ['Drummer mouse', 'Speeds up mice nearby. Hit it first!'], k: ['Skater mouse', 'Comes with black ice. Very fast — aim ahead of it.'], K: ['Mouse King', 'Big snowball hits needed: {hp}.'] },
  kk: { m: ['Тышқан', 'Шыршаға қарай жүгіреді.'], t: ['Алауы бар тышқан', 'Қарды ерітеді — көмірде домалақ кішірейеді.'], s: ['Қалқанды тышқан', 'Кішкене домалақ сынады. Үлкенін жаса!'],
    h: ['Оймақ киген тышқан', 'Оймақ бір соққыға шыдайды.'], z: ['Шаңғышы тышқан', 'Беткейде ирелеңдейді. Алдын ала көзде.'],
    g: ['Сыйлықты тышқан', 'Сыйлық жарылып, 3 кішкентай тышқан шығады.'], i: ['Кішкентай тышқан', 'Кішкентай әрі өте жылдам.'],
    j: ['Секіргіш тышқан', 'Алғашқы кішкене домалақтан секіріп өтеді.'], d: ['Шахтёр тышқан', 'Қар астымен қазып, шыңға жақын шығады.'],
    b: ['Дабылшы тышқан', 'Жанындағы тышқандарды жылдамдатады. Алдымен соны құлат!'], k: ['Конькиші тышқан', 'Көктайғақта келеді. Өте жылдам — алдын ала көзде.'], K: ['Тышқандар патшасы', 'Үлкен домалақпен {hp} рет соғу керек.'] },
};
function mname(type, kingHp = DIFFS[diff].kingHp) {
  const [name, tip] = (MSTR[lang] || MSTR.en)[type];
  return [name, type === 'K' ? tip.replace('{hp}', kingHp) : tip];
}
let lang = 'ru';
try { lang = localStorage.getItem('nsn_lang') || ''; } catch (e) { /* ignore */ }
if (!STR[lang]) { const n = (navigator.language || 'en').slice(0, 2); lang = STR[n] ? n : 'en'; }
const tr = (k, v) => { let s = STR[lang][k] || STR.en[k] || k; if (v) for (const key in v) s = s.replace('{' + key + '}', v[key]); return s; };
function applyLang() {
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = tr(el.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  document.title = tr('title');
  const tip = document.getElementById('diff-tip');
  if (tip && typeof diff !== 'undefined') tip.textContent = tr('d_' + diff + '_tip'); // keep the difficulty hint in the current language
  fitTitle();
}
// shrink the start-card title until its longest word fits the sign (long Russian/Kazakh words on laptops)
function fitTitle() {
  if (typeof document.querySelector !== 'function' || typeof getComputedStyle !== 'function') return; // headless tests
  const h = document.querySelector('h1');
  if (!h || !h.offsetParent) return;
  h.style.fontSize = '';
  let size = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth + 1 && size > 16) { size -= 1; h.style.fontSize = size + 'px'; }
}

// ------------------------------------------------------------------ canvas + projection
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, Fx = 1, A = 1, yNear = 0, yFar = 0, yHor = 0, cx = 0;
const scenery = document.createElement('canvas');
const SCENERY_PAD = 24;
let roadArt;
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
  paintAlpineScenery(scenery, W, H, DPR, yFar, SCENERY_PAD);
  if (W && H) {
    const sceneryCtx = scenery.getContext('2d');
    paintRoadPass(sceneryCtx, P, HALF, L);
    paintRoadside(sceneryCtx, P, HALF, L);
    roadArt = createRoadArt({ project: P, half: HALF, length: L, nx: NX, nz: NZ,
      width: W, height: H, dpr: DPR, hash });
  } else {
    roadArt = null;
  }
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
    spawnT: 2, plan: makePlan(), kingSpawned: false, crackCd: CRACK.first, crackFx: null, crackHinted: false, shake: 0, banner: null, rumbleT: 0, bell: false,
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
  if (INTRO.includes(type) && !S.seen.has(type)) { S.seen.add(type); S.intro = { type, life: 4.5, max: 4.5 }; audio.sfx.newMouse(); }
  return m;
}
function pickType() {
  const pool = [];
  const torchReserved = S.plan.packs.some((pack) => !pack.done && pack.mice.includes('t') && pack.at - S.t < 35);
  for (const [ty, at, w] of S.plan.unlock) {
    if (S.t < at) continue;
    if (ty === 't' && (torchReserved || S.ev?.type === 'coal' || S.mice.some((m) => m.type === 't' && !m.dead))) continue;
    if (ty === 'b' && S.mice.some((m) => m.type === 'b' && !m.dead)) continue;
    pool.push([ty, ty === 'm' ? Math.max(2.5, w - S.t / 50) : w]);
  }
  let r = Math.random() * pool.reduce((a, q) => a + q[1], 0);
  for (const [ty, w] of pool) { r -= w; if (r <= 0) return ty; }
  return 'm';
}
function spawnPack(n, form, roster) {
  const cx0 = (Math.random() * 2 - 1) * (form === 'line' ? 1 : 2.5);
  const extras = S.plan.unlock.filter(([ty, at]) => ty !== 't' && TIERS[0].includes(ty) && S.t >= at).map(([ty]) => ty);
  for (let k = 0; k < n; k++) {
    let x, z;
    if (form === 'line') { x = cx0 + (k - (n - 1) / 2) * 0.85; z = L + 0.3; }
    else if (form === 'column') { x = cx0 + (Math.random() - 0.5) * 0.3; z = L + 0.3 + k * 0.9; }
    else if (form === 'blob') { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.3; x = cx0 + Math.cos(a) * r; z = L + 1.3 + Math.sin(a) * r; }
    else { const row = Math.floor(k / 3), col = (k % 3) - 1; x = cx0 + col * 0.9 + (row % 2) * 0.45; z = L + 0.3 + row * 1.0; } // wedge
    let type = roster[k] || 'm';
    if (!roster.length && extras.length && Math.random() < 0.25) type = extras[Math.floor(Math.random() * extras.length)];
    if ((type === 't' || type === 'b') && S.mice.some((m) => m.type === type && !m.dead)) type = 'm';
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
  audio.sfx.event(type);
  if (type === 'ice') { S.evMusic = audio.music; audio.playMusic('ice'); } // Fairy Dance on black ice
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
    if (e.t >= e.dur) {
      if (e.type === 'ice' && audio.music === 'ice') audio.playMusic(S.evMusic || 'march'); // back to the night's music
      S.ev = null; S.evNext = S.t + EV.gapMin + Math.random() * (EV.gapMax - EV.gapMin); }
    return;
  }
  if (S.t < S.evNext || S.tut || S.t > EV.lastStart) return;
  const build = BUILDS.find(([at]) => at > S.t && at - S.t < EV.dur + 2);
  if (build) { S.evNext = build[0] + 3; return; } // would run into a build phase: wait until it is over
  const kingAt = S.plan.kingAt;
  if (Number.isFinite(kingAt) && S.t + EV.dur > kingAt && S.t < kingAt + KING_RECOVERY) {
    S.evNext = kingAt + KING_RECOVERY;
    return;
  }
  startEvent(evBagNext());
}
const evAlpha = (type) => { const e = S.ev; if (!e || e.type !== type) return 0; return Math.max(0, Math.min(1, e.t / 1, (e.dur - e.t) / 1)); };

// ------------------------------------------------------------------ update
function update(dt) {
  if (S.clockFlash > 0) S.clockFlash -= dt * 0.9; // fades during build phases and menus too
  if (S.mode !== 'play') { if (S.mode === 'end') updateEnding(dt); updateFx(dt); return; }
  for (const [at, dur] of BUILDS) if (S.t >= at && !S.buildsDone.has(at)) { S.buildsDone.add(at); startBuild(dur); }
  if (S.build) { // mice are frozen, the night clock stops; balls already rolling finish their run
    if (!(S.tut && BUILD_STEPS.includes(S.tut.step))) S.build.left -= dt; // the timer waits while the tutorial talks
    updateTut(dt);
    updateBalls(dt); updateFx(dt); updateBuildBar();
    if (S.build.left <= 0) endBuild();
    return;
  }
  S.t += dt * D().pace; // night seconds: the whole schedule below is written in these
  if (S.crackCd > 0) {
    S.crackCd = Math.max(0, S.crackCd - dt);
    if (S.crackCd === 0 && !S.crackHinted && !S.devRun) { S.crackHinted = true; S.banner = { text: tr('crackReady'), life: 2.8, max: 2.8, color: '#ffd36b' }; audio.sfx.chime(); }
  }
  if (S.crackFx && (S.crackFx.t += dt) > CRACK.fx) S.crackFx = null;
  updateTut(dt);
  updateEvent(dt * D().pace);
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
  // Scheduled encounters take priority; their recovery pauses ambient spawns.
  S.spawnT -= dt;
  for (const [ty, at] of S.plan.unlock) if (at > 0 && S.t >= at && !S.forced.has(ty)) { S.forced.add(ty); spawnMouse(ty, (Math.random() - 0.5) * 4); }
  for (const pk of S.plan.packs) {
    if (pk.done || S.t < pk.at) continue;
    pk.done = true;
    const weather = S.ev?.type;
    const relief = weather === 'ice' || weather === 'coal' ? 1 : 0;
    spawnPack(Math.max(3, pk.n + D().pack - relief), pk.form, pk.mice);
    S.spawnT = Math.max(S.spawnT, pk.recovery * D().recovery);
  }
  if (S.t >= S.plan.kingAt && !S.kingSpawned) {
    const kx = between(-1.5, 1.5);
    S.kingSpawned = true; spawnMouse('K', kx); spawnMouse(S.plan.escorts[0], kx - 1.6); spawnMouse(S.plan.escorts[1], kx + 1.6);
    S.spawnT = Math.max(S.spawnT, KING_RECOVERY * D().recovery);
    S.banner = { text: tr('king'), life: 2.5, max: 2.5, color: '#ff6a6a' }; audio.sfx.boss(); audio.playMusic('boss'); // boss theme while he lives
  }

  const encounterNear = S.plan.packs.some((pk) => !pk.done && pk.at - S.t < 2)
    || (!S.kingSpawned && S.plan.kingAt - S.t < 2);
  if (S.spawnT <= 0 && S.t < GAME_TIME - 6 && !encounterNear) {
    const act = Math.max(0, Math.min(S.wave - 1, ACT_SPAWN.length - 1));
    S.spawnT = (ACT_SPAWN[act] + Math.random() * 0.6) * D().spawn;
    spawnMouse(pickType());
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

function damageKing(m, b, push) {
  // Direct hits and ramp landings share the same per-ball damage history.
  m.kingHits ??= new WeakSet();
  if (m.kingHits.has(b)) return false;
  m.kingHits.add(b);
  m.hp--; m.hit = 0.2; m.push = push;
  if (m.hp <= 0) return true;
  const max = D().kingHp;
  // Round half up and quarter to nearest so Easy still has two distinct phases.
  if (m.commandLeft === undefined && m.hp <= Math.ceil(max / 2)) {
    m.commandLeft = KING.commandDelay;
    audio.sfx.boss();
  }
  if (!m.enraged && m.hp <= Math.max(1, Math.round(max / 4))) {
    m.enraged = true;
    m.rageNotice = KING.rageNotice;
    audio.sfx.wave();
  }
  return true;
}

function updateKing(m, dt) {
  if (m.rageNotice > 0) m.rageNotice = Math.max(0, m.rageNotice - dt);
  if (!(m.commandLeft > 0)) return;
  m.commandLeft = Math.max(0, m.commandLeft - dt);
  if (m.commandLeft > 0) return;
  // Spawn behind the King, spread across the lane, with normal vulnerability.
  const x = Math.max(-HALF + 1.2, Math.min(HALF - 1.2, m.x));
  for (const side of [-1, 0, 1]) spawnMouse('i', x + side * 0.8, m.z + 1.4 + Math.abs(side) * 0.35);
}

function hitMouse(b, m) {
  if (m.hitBy === b || m.kingHits?.has(b)) return;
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
    if (b.r < 0.8) { m.hitBy = b; b.dead = true; puff(b.x, b.z, b.r, 14, '#ffffff'); audio.sfx.shatter(); m.hit = 0.15; return; }
    damageKing(m, b, 1.4);
    b.vz *= 0.55; b.r = Math.cbrt(Math.max(0.01, b.r ** 3 - 0.35));
    S.shake = Math.max(S.shake, 10); audio.sfx.thud(b.r);
    puff(m.x, m.z, 1.2, 20, '#ffffff');
    if (m.hp > 0) return;
  }
  knock(b, m);
}

// the mouse goes flying (ball hit or avalanche landing)
function doCrack() {
  if (S.mode !== 'play' || paused || S.build || S.crackCd > 0) { if (S.mode === 'play' && !paused) audio.sfx.deny(); return false; }
  S.crackCd = D().crack; S.crackFx = { t: 0 };
  const wave = { x: NUT_POS.x, z: 0, vz: 6, r: 0.6, hits: 0 }; // stands in for a ball, so mice knocked together score as one combo
  for (const m of S.mice.slice()) {
    if (m.dead || m.under || m.z > CRACK.reach) continue;
    if (m.type === 'K') { m.push = Math.max(m.push || 0, CRACK.kingPush); m.stun = CRACK.kingStun; m.hit = 0.25; continue; }
    if (m.type === 'm' || m.type === 'i' || m.type === 'k') { wave.x = m.x + (Math.random() - 0.5) * 0.6; knock(wave, m); continue; } // fly straight up the slope
    if (m.armor > 0) { // the thimble pops off, as when a ball hits it
      m.armor = 0;
      S.flyers.push({ type: 'cap', d: { h: 0.35 }, x: m.x, z: m.z, h: 0.8, vx: (Math.random() - 0.5) * 3, vz: 2, vh: 5, spin: 12, rot: 0, age: 0 });
    }
    m.push = Math.max(m.push || 0, CRACK.push); m.stun = CRACK.stun; m.hit = 0.25;
  }
  S.bestCombo = Math.max(S.bestCombo, wave.hits);
  if (wave.hits >= 3) S.banner = { text: tr('combo', { n: wave.hits }), life: 1.3, max: 1.3, color: '#bfe9ff' };
  for (let i = 0; i < 26; i++) puff(-HALF + Math.random() * HALF * 2, Math.random() * CRACK.reach, 0.1, 1, '#ffffff');
  popup(NUT_POS.x + 0.6, NUT_POS.z, 1.9, tr('crack'), '#ffd36b');
  S.shake = Math.max(S.shake, 12); audio.sfx.crack(); audio.sfx.thud(1);
  return true;
}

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
  if (m.type === 'K') { S.banner = { text: '👑 +' + pts, life: 2, max: 2, color: '#ffd36b' }; audio.sfx.strike(); audio.playMusic('march'); }
}

// a ball landing after a ramp: everything in the splash falls, shields and thimbles too
function slam(b) {
  const R = 0.9 + b.r * 0.8;
  S.shake = Math.max(S.shake, 6 + b.r * 6); audio.sfx.thud(b.r); audio.sfx.crack();
  puff(b.x, b.z, 0.2, 28, '#ffffff');
  for (const m of S.mice) {
    if (m.dead || m.under || m.imm > 0 || Math.hypot(m.x - b.x, m.z - b.z) > R) continue;
    if (m.type === 'K' && (!damageKing(m, b, 1) || m.hp > 0)) continue;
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
  const king = S.mice.find((m) => m.type === 'K' && !m.dead);
  if (king) updateKing(king, dt);
  for (const m of S.mice) {
    if (m.dead) continue;
    m.phase += dt * 7;
    if (m.hit > 0) m.hit -= dt;
    if (m.imm > 0) m.imm -= dt;
    if (m.push > 0) { const k = Math.min(m.push, 4 * dt); m.z += k; m.push -= k; continue; }
    if (m.stun > 0) { m.stun -= dt; continue; } // dazed by the Nutcracker's crack
    let sp = m.d.speed * D().speed * (m.enraged ? KING.rageSpeed : 1);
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
      const half = PIECES.wall.w / 2, mw = mouseWidth(m), face = w.z + PIECES.wall.d / 2 + m.d.rad;
      if (Math.abs(m.x - w.x) >= half + mw / 2 || m.z < face - 0.05 || nz >= face) continue;
      if (m.type === 'K') { w.hp = 0; continue; }                // the King smashes walls
      if (m.pole) { m.pole = false; m.jumpT = 0.7; audio.sfx.slip(); popup(m.x, m.z, 1.4, '⤴', '#ffd36b'); break; } // jumper vaults it
      nz = face; m.blocked = true;
      if (m.dirWall !== w) { m.dirWall = w; m.dir = wallDetour(m, w, mw); }
      if (m.dir) m.x += m.dir * 1.3 * dt;                          // walk to an end the mouse actually fits past
      w.hp -= (m.type === 't' ? 2 : 0.35) * dt;                   // gnawing; torches melt it fast
      break;
    }
    m.z = nz;
    if (m.d.zig) { m.zt += dt; m.x += Math.cos(m.zt * 1.6) * m.d.zig * dt; }
    else m.x += Math.sin(m.phase * 0.3) * 0.25 * dt;
    if (!m.under && m.jumpT <= 0) for (const w of S.pieces) { // level with a wall: slide along it, never into it
      if (w.kind !== 'wall' || Math.abs(m.z - w.z) >= PIECES.wall.d / 2 + m.d.rad - 0.01) continue;
      const lim = PIECES.wall.w / 2 + mouseWidth(m) / 2, dx = m.x - w.x;
      if (Math.abs(dx) < lim) m.x = w.x + (dx < 0 ? -lim : lim);
    }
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
      if (m.type === 'K' && S.mode === 'play') audio.playMusic('march'); // the King got through: his theme ends too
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

const wallStages = new WeakMap();
function scatterWallSnow(pc, collapse) {
  // Cosmetic fragments use their own deterministic pattern, independent of encounter RNG.
  const count = collapse ? 20 : 7;
  for (let i = 0; i < count; i++) {
    const u = hash(i, pc.x + pc.hp), v = hash(i, pc.z);
    const life = .34 + v * .46;
    S.parts.push({
      x: pc.x + (u - .5) * PIECES.wall.w * .91, z: pc.z + (v - .5) * PIECES.wall.d,
      h: (collapse ? .11 : .45) + v * (collapse ? .56 : .24),
      vx: (u - .5) * (collapse ? 3.3 : 1.8), vz: (v - .52) * 1.9, vh: .45 + u * 1.9,
      size: .042 + u * (collapse ? .15 : .09), life, max: life,
      snowChunk: true, spin: (u - .45) * 13,
    });
  }
}

function updatePieces(dt) {
  for (const pc of S.pieces) {
    if (pc.kind === 'ice') {
      pc.life -= dt;
      for (const m of S.mice) if (m.type === 't' && !m.dead && Math.abs(m.x - pc.x) < 1.2 && Math.abs(m.z - pc.z) < PIECES.ice.d / 2 + 0.8) pc.life -= 5 * dt;
    }
    if (pc.kind === 'wall') {
      const stage = wallDamageStage(pc.hp, pc.max);
      if (pc.hp <= 0 || stage > (wallStages.get(pc) ?? 0)) scatterWallSnow(pc, pc.hp <= 0);
      wallStages.set(pc, stage);
    }
    if ((pc.hp !== undefined && pc.hp <= 0) || (pc.life !== undefined && pc.life <= 0)) { pc.gone = true; puff(pc.x, pc.z, 0.3, 18, pc.kind === 'ice' ? '#bfe9ff' : '#ffffff'); audio.sfx.melt(); }
  }
  if (S.pieces.some((pc) => pc.gone)) S.pieces = S.pieces.filter((pc) => !pc.gone);
}
const pieceRect = (kind, x, z, pad = 0) => { const g = PIECES[kind]; return { x0: x - g.w / 2 - pad, x1: x + g.w / 2 + pad, z0: z - g.d / 2 - pad, z1: z + g.d / 2 + pad }; };
// which way a mouse blocked by wall w should walk: the nearer end it fits past (other walls and the slope edge
// count as obstacles), else the far end, else 0 = no way round, stay and gnaw
function wallDetour(m, w, mw) {
  const half = PIECES.wall.w / 2, limit = HALF - 0.4;  // mice keep their centre within ±limit
  const near = m.x < w.x ? -1 : 1;
  for (const dir of [near, -near]) {
    const cx = w.x + dir * (half + mw / 2);              // centre position that just clears this end
    if (Math.abs(cx) > limit) continue;
    const blocked = S.pieces.some((o) => o !== w && o.kind === 'wall' && Math.abs(o.z - w.z) < PIECES.wall.d + 0.6 &&
      Math.abs(cx - o.x) < PIECES.wall.w / 2 + mw / 2);
    if (!blocked) return dir;
  }
  return 0;
}
function placeProblem(kind, x, z) {
  const g = PIECES[kind];
  if (S.supply < g.cost) return 'cost';
  if (S.pieces.length >= MAX_PIECES) return 'max';
  if (z - g.d / 2 < 2 || z + g.d / 2 > L - 2 || Math.abs(x) + g.w / 2 > HALF - 0.2) return 'edge';
  const r = pieceRect(kind, x, z, 0.15);
  for (const pc of S.pieces) { const q = pieceRect(pc.kind, pc.x, pc.z); if (r.x0 < q.x1 && r.x1 > q.x0 && r.z0 < q.z1 && r.z1 > q.z0) return 'overlap'; }
  if (kind === 'wall') { // walls side by side keep at least one mouse-width apart, so no mouse squeezes through visibly
    const a = pieceRect('wall', x, z);
    for (const pc of S.pieces) {
      if (pc.kind !== 'wall') continue;
      const q = pieceRect('wall', pc.x, pc.z);
      if (a.x0 < q.x1 + WALL_GAP - 1e-6 && a.x1 > q.x0 - WALL_GAP + 1e-6 && a.z0 < q.z1 + 0.6 && a.z1 > q.z0 - 0.6) return 'gap';
    }
  }
  return '';
}
function placePiece(kind, x, z) {
  const why = placeProblem(kind, x, z);
  if (why) { audio.sfx.deny(); popup(x, z, 0.6, why === 'cost' ? '❄ ' + PIECES[kind].cost : why === 'gap' ? '↔' : '✕', '#ff8a8a'); return false; }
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
  dur /= D().pace;
  S.build = { left: dur, max: dur }; S.pack = null; S.supply = SUPPLY_MAX;
  audio.sfx.build();
  document.getElementById('buildbar').classList.remove('hidden');
  bbCache = {}; updateBuildBar();
}
function endBuild() {
  if (!S.build) return;
  S.build = null; S.ghost = null; S.wave++;
  tutOnEndBuild();
  document.getElementById('buildbar').classList.add('hidden');
  S.banner = { text: tr('wave', { n: S.wave, N: WAVES }), life: 1.8, max: 1.8, color: '#ffd36b' };
  audio.sfx.fight();
}
let bbCache = {};
function updateBuildBar() {
  if (!S.build) return;
  const t = Math.max(0, Math.ceil(S.build.left)) + 's';
  if (bbCache.t !== t) {
    bbCache.t = t;
    const countdown = document.getElementById('bb-time');
    countdown.textContent = t;
    countdown.classList.toggle('urgent', S.build.left <= 5);
  }
  if (bbCache.tool !== S.tool || bbCache.lang !== lang) {
    bbCache.tool = S.tool; bbCache.lang = lang;
    document.querySelectorAll('[data-tool]').forEach((el) => {
      const active = el.dataset.tool === S.tool;
      el.classList.toggle('active', active);
      el.setAttribute('aria-pressed', String(active));
    });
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
  for (const id of ['pause', 'crack']) document.getElementById(id).classList.add('hidden');
  showCard('card-pause');
}
function resumeGame() {
  if (!paused) return;
  paused = false;
  showCard(null);
  if (S.build) document.getElementById('buildbar').classList.remove('hidden');
  if (S.tut) document.getElementById('tut').classList.remove('hidden');
  for (const id of ['pause', 'crack']) document.getElementById(id).classList.remove('hidden');
}
function toMenu() {
  paused = false;
  S = newState(); // mode 'title': the slope idles behind the start card
  document.getElementById('buildbar').classList.add('hidden');
  document.getElementById('tut').classList.add('hidden');
  for (const id of ['pause', 'crack']) document.getElementById(id).classList.add('hidden');
  showCard('card-start');
  audio.playMusic('menu');
}
function startGame({ bossTest = false, actTest = false } = {}) {
  paused = false;
  S = newState(); S.mode = 'play';
  for (const id of ['pause', 'crack']) document.getElementById(id).classList.remove('hidden');
  S.devRun = bossTest || actTest;
  if (!S.devRun && !tutSeen()) setTut('tool'); else { S.tut = null; document.getElementById('tut').classList.add('hidden'); }
  if (bossTest) {
    document.getElementById('buildbar').classList.add('hidden');
    S.buildsDone = new Set(BUILDS.map(([at]) => at));
    S.plan = { unlock: [], packs: [], kingAt: Infinity, escorts: [] };
    S.spawnT = S.evNext = Infinity;
    spawnMouse('K', 0, L - 4);
  }
  showCard(null);
  audio.resume(); audio.playMusic(bossTest ? 'boss' : 'march');
}
function startActTest(act) {
  if (!Number.isInteger(act) || act < 1 || act > BUILDS.length) return false;
  startGame({ actTest: true });
  const at = BUILDS[act - 1][0];
  S.t = at;
  S.wave = act - 1;
  S.buildsDone = new Set(BUILDS.slice(0, act - 1).map(([t]) => t));
  S.forced = new Set(S.plan.unlock.filter(([, t]) => t < at).map(([type]) => type));
  S.seen = new Set(S.forced);
  for (const pack of S.plan.packs) if (pack.at < at) pack.done = true;
  S.evNext = Math.max(EV.first, at + 3);
  return true;
}

function endGame(win) {
  if (S.mode !== 'play') return;
  S.mode = 'end'; S.pack = null; S.build = null;
  for (const id of ['pause', 'crack']) document.getElementById(id).classList.add('hidden');
  if (S.tut) finishTut();
  document.getElementById('buildbar').classList.add('hidden');
  // a win: the night music stops so the midnight bell and the fireworks' jingle ring alone; the orchestra comes with the card
  if (!win) audio.sfx.lose(); else { audio.stopMusic(); audio.sfx.win(); }
  startEnding(win);
  let best = 0;
  const bestKey = 'nsn_pov_best_' + S.diff;
  try {
    best = Math.max(S.score, +(localStorage.getItem(bestKey) || 0));
    if (!S.devRun) localStorage.setItem(bestKey, best);
  } catch (e) { best = S.score; }
  S.endFx.show = () => {
    document.getElementById('card-end').setAttribute('data-result', win ? 'win' : 'loss');
    document.getElementById('end-title').textContent = tr(win ? 'win' : 'lose');
    document.getElementById('end-score').textContent = S.score;
    document.getElementById('end-best').textContent = best;
    document.getElementById('end-detail').textContent = tr('d_' + S.diff) + ' · ' + tr('detail', { k: S.kills, c: S.bestCombo });
    if (S.mode !== 'end') return; // the player already left for the menu
    showCard('card-end');
    audio.playMusic(win ? 'victory' : 'menu');
  };
}

// ------------------------------------------------------------------ ending animations
// Win: the midnight blast sweeps every mouse off the slope, fireworks over the terricon, the Nutcracker dances a jig.
// Loss: ornaments shatter, the Nutcracker topples, the mice jump for joy, a red dusk closes in.
// The result card follows when the animation is over, or at once on a tap.
const ENDING = { win: 3.6, loss: 3.0 };
function startEnding(win) {
  S.endFx = { win, t: 0, rockets: [], sparks: [], nextRocket: 0.25, shown: false, laughed: false, show: null };
  S.intro = null; S.ev = null; // no "new mouse" card, event pill or darkness over the ending
  S.banner = { text: tr(win ? 'win' : 'lose'), life: ENDING[win ? 'win' : 'loss'], max: ENDING[win ? 'win' : 'loss'], color: win ? '#ffd36b' : '#ff8a8a' };
  if (win) {
    for (const m of S.mice) {
      if (m.dead || m.type === 'K') continue; // the King is not swept away: the night was survived, not won against him
      S.flyers.push({ type: m.type, d: m.d, x: m.x, z: m.z, h: 0, vx: (Math.random() - 0.5) * 5, vz: 3 + Math.random() * 4, vh: 5 + Math.random() * 4,
        spin: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 8), rot: 0, age: 0 });
      puff(m.x, m.z, 0.4, 8, '#ffffff');
    }
    S.mice = S.mice.filter((m) => m.type === 'K' && !m.dead); S.shake = 10;
  } else {
    S.shake = 16; audio.sfx.crash();
  }
}
function showResult() { if (S.endFx && !S.endFx.shown) { S.endFx.shown = true; if (S.endFx.show) S.endFx.show(); } }
function updateEnding(dt) {
  const e = S.endFx;
  if (!e) return;
  e.t += dt;
  if (e.win) {
    e.nextRocket -= dt;
    if (e.nextRocket <= 0 && e.t < ENDING.win - 0.6) {
      e.nextRocket = 0.3 + Math.random() * 0.25;
      for (let k = 0; k < 2; k++) { // a pair at a time, one on each side of the banner
        // apex between 5 % and 22 % of the screen height (above the banner), whatever the horizon height
        const y0 = Math.max(H * 0.35, yHor + 10), apex = H * (0.05 + Math.random() * 0.17), g = H * 0.9, vy = -Math.sqrt(2 * g * (y0 - apex));
        e.rockets.push({ x: W * (k ? 0.55 + Math.random() * 0.35 : 0.1 + Math.random() * 0.35), y: y0, vy, life: -vy / g + k * 0.12,
          color: ['#ffd36b', '#ff5a6e', '#7cf0a0', '#ffffff', '#9fdcff'][Math.floor(Math.random() * 5)] });
      }
      audio.sfx.firework();
    }
    for (const r of e.rockets) {
      r.y += r.vy * dt; r.vy += H * 0.9 * dt; r.life -= dt;
      if (r.life <= 0) {
        const n = 40, sp = H * (0.3 + Math.random() * 0.15);
        for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + Math.random() * 0.2, v = sp * (0.6 + Math.random() * 0.4);
          e.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random() * 0.4, max: 1.4, color: Math.random() < 0.25 ? '#ffffff' : r.color }); }
        audio.sfx.burst();
      }
    }
    e.rockets = e.rockets.filter((r) => r.life > 0);
    for (const q of e.sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 1.6 * dt; q.vy = q.vy * (1 - 1.6 * dt) + H * 0.25 * dt; q.life -= dt; }
    e.sparks = e.sparks.filter((q) => q.life > 0);
  } else if (!e.laughed && e.t > 0.6) { e.laughed = true; audio.sfx.miceLaugh(); }
  if (e.t >= ENDING[e.win ? 'win' : 'loss']) showResult();
}
function drawEnding(time) {
  const e = S.endFx;
  if (!e) return;
  if (e.win) {
    ctx.globalCompositeOperation = 'lighter';
    for (const r of e.rockets) { ctx.fillStyle = r.color; ctx.beginPath(); ctx.arc(r.x, r.y, 2.5, 0, 6.283); ctx.fill();
      ctx.globalAlpha = 0.4; ctx.fillRect(r.x - 1, r.y, 2, 18); ctx.globalAlpha = 1; }
    const sr = Math.max(2, H * 0.007);
    for (const q of e.sparks) { const a = Math.max(0, q.life / q.max); ctx.fillStyle = q.color;
      ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(q.x, q.y, sr * 3, 0, 6.283); ctx.fill(); // glow
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(q.x, q.y, sr, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  } else { // red dusk closing in from the edges
    const k = Math.min(1, e.t / 1.2);
    ctx.fillStyle = `rgba(90,0,15,${0.28 * k})`; ctx.fillRect(-20, -20, W + 40, H + 40); // the whole night turns red
    const g = ctx.createRadialGradient(W / 2, H * 0.6, Math.min(W, H) * (0.55 - 0.3 * k), W / 2, H * 0.6, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(40,0,8,0)'); g.addColorStop(1, `rgba(25,0,6,${0.9 * k})`);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  }
}

// ------------------------------------------------------------------ rendering
function render(time) {
  ctx.fillStyle = '#1b2440'; ctx.fillRect(0, 0, W, H); // base fill (also covers shake overscan)
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  ctx.drawImage(scenery, -SCENERY_PAD, -SCENERY_PAD, W + 2 * SCENERY_PAD, H + 2 * SCENERY_PAD);
  roadArt?.draw(ctx, S.snow);
  const iceA = evAlpha('ice');
  if (iceA) { // black ice: the slope gets a cold blue glaze
    ctx.fillStyle = `rgba(150,210,255,${0.25 * iceA})`; ctx.fillRect(-20, yHor, W + 40, H - yHor + 20);
  }
  for (const pc of S.pieces) if (pc.kind === 'ice') drawPiece(pc, false, time); // ice lies flat on the slope
  if (S.crackFx) drawCrackWave(S.crackFx.t);
  drawAim(time);
  drawTutMarks(time);
  const items = [];
  for (const m of S.mice) items.push({ z: m.z, f: () => drawMouse(m, time) });
  items.push({ z: NUT_POS.z, f: () => drawNutcracker(time) });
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
  drawEnding(time);
  ctx.restore();
  drawHud(time);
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

// the golden shockwave rolls up the slope from the tree line, wide as the lane
function drawCrackWave(t) {
  const prog = Math.min(1, t / CRACK.wave), z = 0.3 + prog * CRACK.reach, a = Math.max(0, 1 - t / CRACK.fx);
  const pts = []; for (let i = 0; i <= 16; i++) pts.push(P(-HALF + (i / 16) * HALF * 2, z, 0.05));
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, col] of [[0.9, `rgba(255,200,110,${0.22 * a})`], [0.35, `rgba(255,224,150,${0.75 * a})`], [0.12, `rgba(255,247,220,${a})`]]) {
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, pts[8].s * w); ctx.stroke();
  }
  ctx.restore();
}
function nutcrackerBox() { const p = P(NUT_POS.x, NUT_POS.z), s = p.s * 0.95 * mouseVis(); return { p, s }; }
function drawNutcracker(time) {
  const { p, s } = nutcrackerBox();
  const ready = S.mode === 'play' && !S.build && S.crackCd <= 0, fx = S.crackFx ? S.crackFx.t : 9;
  ctx.fillStyle = 'rgba(10,15,40,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.32, s * 0.08, 0, 0, 6.283); ctx.fill();
  if (ready) { // a soft gold ring at his feet: the crack is charged
    const k = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(255,211,107,${0.45 + 0.4 * k})`; ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s * (0.38 + 0.05 * k), s * (0.1 + 0.015 * k), 0, 0, 6.283); ctx.stroke();
  }
  ctx.save(); ctx.translate(p.x, p.y);
  if (fx < 0.35) { const k = Math.sin((fx / 0.35) * Math.PI); ctx.scale(1 + 0.12 * k, 1 - 0.08 * k); } // squash and stretch as he bites
  const end = S.mode === 'end' && S.endFx;
  if (end && end.win) { // a jig: hop on every beat, sway and shuffle side to side
    const t = end.t, beat = Math.abs(Math.sin(t * 7));
    ctx.translate(Math.sin(t * 3.5) * s * 0.14, -beat * s * 0.16); ctx.rotate(Math.sin(t * 7) * 0.16);
    ctx.scale(1 + 0.06 * (1 - beat), 1 - 0.06 * (1 - beat));
  } else if (end) { // knocked over: falls backwards with a small bounce
    const k = Math.min(1, end.t / 0.6), bounce = k < 1 ? 0 : Math.sin(Math.min(1, (end.t - 0.6) / 0.3) * Math.PI) * 0.12;
    ctx.rotate(-(k * k) * 1.4 + bounce);
  }
  drawStoryNutcracker(ctx, s, time, { alive: ready || fx < CRACK.fx || !!(end && end.win) });
  if (fx < 0.6) { // the walnut splits at his jaw and its halves tumble away
    const k = fx / 0.6, nx = 0, ny = -s * 0.94, r = s * 0.045;
    ctx.globalAlpha = 1 - k;
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(nx + side * k * s * 0.25, ny + k * k * s * 0.5); ctx.rotate(side * k * 3);
      ctx.fillStyle = '#9a6a42'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.15, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.fill();
      ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = Math.max(1, r * 0.25); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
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
  let jump = m.jumpT > 0 ? Math.sin((1 - m.jumpT / 0.7) * Math.PI) * 1.6 : 0;
  if (S.mode === 'end' && S.endFx && !S.endFx.win) jump += Math.abs(Math.sin(S.endFx.t * 9 + m.phase)) * 0.45; // victory hops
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
  if (m.stun > 0) { // dazed: three small stars circle over the head
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + i * 2.094, sx = q.x + Math.cos(a) * s * 0.28, sy = q.y - s * (1.12 + 0.06 * Math.sin(a));
      ctx.fillStyle = '#ffd36b'; ctx.beginPath();
      for (let j = 0; j < 10; j++) { const b = j * Math.PI / 5 - Math.PI / 2, r = (j % 2 ? 0.035 : 0.08) * s; ctx.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r); }
      ctx.closePath(); ctx.fill();
    }
  }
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
    drawStoryThimble(ctx, 0, s * 0.5, s * 1.6);
    ctx.restore();
  } else drawMouseFigure(ctx, f.type, p.x, p.y, s, time, true, f.rot, { hp: 0, armor: 0, pole: false, flying: true });
  ctx.globalAlpha = 1;
}

// default look of a fresh mouse of this type (for the intro card and the almanac)
function figState(type) { const d = MICE[type]; return { hp: type === 'K' ? D().kingHp : d.hp || 1, armor: d.armor || 0, pole: !!d.pole, flying: false }; }

// Shared figure renderer for the slope, introduction cards and almanac.
function drawMouseFigure(c, type, x, y, s, t, flash, rot, st) {
  c.save(); c.translate(x, y - s * 0.5); c.rotate(rot); c.translate(0, s * 0.5);
  drawStoryMouse(c, type, s, t, st);

  if (type === 'K') {
    const pips = st.maxHp ?? D().kingHp;
    for (let i = 0; i < pips; i++) {
      c.fillStyle = i < st.hp ? '#ff5a6a' : 'rgba(255,255,255,0.2)';
      c.beginPath(); c.arc((i - (pips - 1) / 2) * s * 0.12, -s * 1.21, s * 0.04, 0, 6.283); c.fill();
    }
  }
  if (flash) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(0, -s * 0.5, s * 0.3, s * 0.5, 0, 0, 6.283); c.fill(); c.globalCompositeOperation = 'source-over'; }
  c.restore();
}

// The same dimensions drive placement, collision and the projected artwork.
function drawPiece(pc, ghost = false, time = 0) {
  const g = PIECES[pc.kind];
  paintPiece(ctx, pc.kind, (u, v, h = 0) => P(pc.x + (u - .5) * g.w, pc.z + (v - .5) * g.d, h), {
    ghost, invalid: ghost && !!placeProblem(pc.kind, pc.x, pc.z), time,
    damage: ghost ? 0 : wallDamageStage(pc.hp, pc.max),
    remaining: ghost || g.life === undefined ? 1 : Math.max(0, pc.life / g.life),
  });
}

function buildToolIcons() {
  for (const el of document.querySelectorAll('[data-tool]')) {
    const icon = el.querySelector('canvas'), kind = el.dataset.tool;
    const c = icon.getContext('2d');
    c.scale(2, 2);
    const rise = kind === 'wall' ? 5 : kind === 'ramp' ? 10 : 23;
    const span = kind === 'ice' ? 19 : 35;
    paintPiece(c, kind, (u, v, h = 0) => ({
      x: 24 + (u - .5) * span * (1 - v * .13) + v * (kind === 'ice' ? 6 : 4),
      y: 28 - rise * v - h * 23,
    }));
  }
}

function drawPart(q) {
  const p = P(q.x, q.z, q.h);
  ctx.globalAlpha = Math.max(0, q.life / q.max);
  const radius = Math.max(1, q.size * p.s);
  if (q.snowChunk) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((q.max - q.life) * q.spin);
    ctx.scale(radius, radius);
    ctx.fillStyle = '#dbeaf4'; ctx.beginPath();
    ctx.moveTo(-1, -.27); ctx.lineTo(-.34, -.91); ctx.lineTo(.76, -.65);
    ctx.lineTo(.95, .31); ctx.lineTo(.19, .75); ctx.lineTo(-.8, .52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8eafc9'; ctx.beginPath();
    ctx.moveTo(-.8, .52); ctx.lineTo(.02, .11); ctx.lineTo(.95, .31); ctx.lineTo(.19, .75); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, 6.283); ctx.fill();
  }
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
const HUD = {
  cream: '#f7ead5', gold: '#efca8f', rim: '#ad8559', frost: '#bce1ef',
  body: '"Trebuchet MS", system-ui, sans-serif',
};

function hudPanel(x, y, w, h, { wood = false, rim = HUD.rim } = {}) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, wood ? '#5c4138f7' : '#283550f7');
  g.addColorStop(.38, wood ? '#422f32f7' : '#1b2740f7');
  g.addColorStop(1, '#101a2df7');
  ctx.fillStyle = '#09122366';
  roundRect(x, y + 3, w, h, 10); ctx.fill();
  ctx.fillStyle = g; ctx.strokeStyle = rim; ctx.lineWidth = 1;
  roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#f7d5a225';
  roundRect(x + 2.5, y + 2.5, w - 5, h - 5, 7); ctx.stroke();
}

function hudIcon(kind, x, y, size, color = HUD.gold) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = .085; ctx.lineCap = 'round';
  if (kind === 'tree') {
    ctx.fillStyle = '#754e40'; ctx.fillRect(-.077, .23, .154, .19);
    ctx.fillStyle = '#24554e'; ctx.beginPath();
    ctx.moveTo(0, -.42);
    ctx.quadraticCurveTo(.05, -.24, .24, -.11); ctx.lineTo(.13, -.115);
    ctx.quadraticCurveTo(.19, .045, .34, .13); ctx.lineTo(.23, .13);
    ctx.quadraticCurveTo(.29, .235, .43, .30); ctx.quadraticCurveTo(0, .46, -.43, .30);
    ctx.quadraticCurveTo(-.28, .24, -.23, .13); ctx.lineTo(-.34, .13);
    ctx.quadraticCurveTo(-.19, .04, -.13, -.115); ctx.lineTo(-.24, -.11);
    ctx.quadraticCurveTo(-.07, -.23, 0, -.42); ctx.fill();
    ctx.strokeStyle = '#afdbd7'; ctx.lineWidth = .046;
    ctx.beginPath(); ctx.moveTo(-.18, -.10); ctx.quadraticCurveTo(-.06, -.15, 0, -.28);
    ctx.moveTo(-.30, .12); ctx.quadraticCurveTo(-.15, .13, -.08, -.02);
    ctx.moveTo(-.37, .29); ctx.quadraticCurveTo(-.21, .32, -.14, .19); ctx.stroke();
    ctx.fillStyle = HUD.gold; ctx.beginPath(); ctx.arc(0, -.39, .064, 0, Math.PI * 2);
    ctx.arc(.17, .15, .035, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc7974'; ctx.beginPath(); ctx.arc(-.082, .22, .040, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'clock') {
    ctx.beginPath(); ctx.arc(0, 0, .385, 0, 2 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -.25); ctx.lineTo(0, 0); ctx.lineTo(.17, .07); ctx.stroke();
  } else if (kind === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .195 : .44;
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(0, -.44);
    }
    ctx.closePath(); ctx.fill();
  } else if (kind === 'crown') {
    ctx.beginPath(); ctx.moveTo(-.38, -.22); ctx.lineTo(-.18, -.08); ctx.lineTo(0, -.32);
    ctx.lineTo(.18, -.08); ctx.lineTo(.38, -.22); ctx.lineTo(.27, .26); ctx.lineTo(-.27, .26); ctx.closePath(); ctx.fill();
  } else if (kind === 'coal') {
    ctx.beginPath(); ctx.moveTo(-.38, .15); ctx.lineTo(-.29, -.22); ctx.lineTo(.15, -.37);
    ctx.lineTo(.38, -.02); ctx.lineTo(.2, .30); ctx.lineTo(-.22, .32); ctx.closePath(); ctx.fill();
  } else if (kind === 'dark') {
    ctx.beginPath(); ctx.moveTo(.17, -.34); ctx.bezierCurveTo(-.45, -.40, -.49, .43, .19, .34);
    ctx.quadraticCurveTo(-.18, .11, .17, -.34); ctx.fill();
  } else if (kind === 'ice') {
    ctx.beginPath(); ctx.moveTo(0, -.40); ctx.lineTo(.28, 0); ctx.lineTo(0, .39);
    ctx.lineTo(-.28, 0); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -.40); ctx.lineTo(0, .39); ctx.stroke();
  } else {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(0, -.38); ctx.lineTo(0, .38);
      ctx.moveTo(0, -.22); ctx.lineTo(-.12, -.31); ctx.moveTo(0, -.22); ctx.lineTo(.12, -.31);
      ctx.stroke(); ctx.rotate(Math.PI / 3);
    }
  }
  ctx.restore();
}

function hudText(text, x, y, size, color = HUD.cream, align = 'left', width) {
  ctx.font = `800 ${size}px ${HUD.body}`;
  ctx.fillStyle = color; ctx.textAlign = align;
  if (width === undefined) ctx.fillText(text, x, y); else ctx.fillText(text, x, y, width);
}

function drawHud(time) {
  if (S.mode === 'title') return;
  ctx.save();
  const narrow = W < 560, short = H <= 460;
  const fs = short ? 14 : narrow ? 15 : 18;
  const margin = narrow ? 8 : 12, top = short ? 6 : 9;
  const h = short ? 30 : narrow ? 32 : 38;
  const cy = top + h / 2;
  ctx.textBaseline = 'middle';

  const maxLives = D().lives;
  const numericLives = narrow || maxLives > 10;
  const lifeWidth = numericLives ? 73 : 19 * maxLives + 17;
  hudPanel(margin, top, lifeWidth, h, { wood: true });
  if (numericLives) {
    hudIcon('tree', margin + 15, cy, 17);
    hudText(`${S.lives} / ${maxLives}`, margin + 27, cy + 1, fs - 2, HUD.cream, 'left', lifeWidth - 31);
  } else for (let i = 0; i < maxLives; i++) {
    ctx.globalAlpha = i < S.lives ? 1 : .25;
    hudIcon('tree', margin + 17 + i * 19, cy, 18);
    ctx.globalAlpha = 1;
  }

  const tot = clockMinutes(), left = (GAME_TIME - S.t) / D().pace; // real seconds to midnight
  const clock = `${String(Math.floor(tot / 60) % 24).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
  const flash = Math.max(0, S.clockFlash || 0);
  const clockWidth = narrow ? 88 : 108, clockX = (W - clockWidth) / 2;
  hudPanel(clockX, top, clockWidth, h, { rim: flash > 0 ? '#f8d68b' : HUD.rim });
  hudIcon('clock', clockX + 17, cy, 15);
  hudText(clock, clockX + 30, cy + 1, fs + 3 + flash, left < 15 || flash > 0 ? HUD.gold : HUD.cream, 'left', clockWidth - 36);

  const score = String(S.score);
  const scoreWidth = Math.max(narrow ? 64 : 78, Math.min(narrow ? 92 : 140, score.length * fs * .6 + 31));
  const scoreX = W - margin - scoreWidth;
  hudPanel(scoreX, top, scoreWidth, h, { wood: true });
  hudIcon('star', scoreX + 15, cy, 16);
  hudText(score, W - margin - 10, cy + 1, fs, HUD.gold, 'right', scoreWidth - 31);

  const secondary = top + h + 8;
  if (S.ev) drawWeather(secondary, fs);
  drawSupply(margin, short, narrow, fs);
  const king = S.mode === 'play' && S.mice.find((m) => m.type === 'K' && !m.dead);
  if (king && !S.build) drawKingHealth(king, fs, narrow, short);
  if (S.intro && !S.build) drawIntro(time, fs, secondary + (S.ev ? 32 : 0));
  if (S.banner) {
    const b = S.banner, a = Math.min(1, b.life / .4, (b.max - b.life) / .15 + .05);
    ctx.globalAlpha = a;
    const size = Math.max(16, Math.min(27, fs * 1.38));
    ctx.font = `800 ${size}px ${HUD.body}`;
    const lines = wrapText(b.text, W * .84).slice(0, 3);
    const w = Math.min(W - 20, Math.max(...lines.map((line) => ctx.measureText(line).width)) + 30);
    const height = lines.length * (size + 3) + 12;
    const y = Math.max(H * .28, secondary + (S.ev ? 32 : 0) + (S.intro && !S.build ? 85 : 3));
    hudPanel((W - w) / 2, y, w, height);
    lines.forEach((line, i) => hudText(line, W / 2, y + 7 + (i + .5) * (size + 3), size, b.color, 'center', w - 20));
  }
  ctx.restore();
}

function drawWeather(y, fs) {
  const event = S.ev;
  const name = tr('ev_' + event.type).split('!')[0].replace(/^[^\p{L}\p{N}]+/u, '');
  const label = `${name} · ${Math.max(0, Math.ceil(event.dur - event.t))}s`;
  const color = { snow: '#d5f5f7', ice: '#8ee1ef', dark: '#d8c1ed', coal: '#f1bf91' }[event.type];
  ctx.font = `800 ${fs - 3}px ${HUD.body}`;
  const w = Math.min(W - 22, ctx.measureText(label).width + 41);
  const x = (W - w) / 2;
  hudPanel(x, y, w, 25, { rim: color });
  hudIcon(event.type, x + 14, y + 12.5, 14, color);
  hudText(label, x + 27, y + 13, fs - 3, color, 'left', w - 33);
}

function drawSupply(x, short, narrow, fs) {
  const w = Math.min(narrow ? 135 : 200, W * .42), h = short ? 37 : 45;
  const y = H - h - (short ? 8 : 12);
  const low = S.supply < 1;
  hudPanel(x, y, w, h, { rim: '#91bed1' });
  hudIcon('snow', x + 14, y + 13, 14, HUD.frost);
  hudText(`${Math.floor(S.supply)} / ${SUPPLY_MAX}`, x + 25, y + 13, fs - 2, low ? '#ffa6a0' : HUD.cream);
  const inset = 8, barWidth = w - inset * 2, barY = y + h - 17, barH = 9;
  ctx.fillStyle = '#0c182b'; ctx.strokeStyle = '#9ecde18e'; ctx.lineWidth = 1;
  roundRect(x + inset, barY, barWidth, barH, 4); ctx.fill(); ctx.stroke();
  const filled = barWidth * S.supply / SUPPLY_MAX;
  if (filled > 0) {
    const ice = ctx.createLinearGradient(0, barY, 0, barY + barH);
    ice.addColorStop(0, low ? '#ffc5b4' : '#f4fbf8');
    ice.addColorStop(.45, low ? '#e88d8b' : '#b9e4ef');
    ice.addColorStop(1, low ? '#ba535d' : '#6daccd');
    ctx.fillStyle = ice;
    roundRect(x + inset, barY, filled, barH, 4); ctx.fill();
  }
}

function drawKingHealth(king, fs, narrow, short) {
  const max = D().kingHp, w = Math.min(228, W * .58), x = (W - w) / 2;
  const y = H - (narrow ? 103 : short ? 43 : 51);
  const command = king.commandLeft > 0;
  const color = command ? '#ffd797' : king.enraged ? '#ff9a80' : '#ed9baf';
  const label = command ? 'king_command' : king.rageNotice > 0 ? 'king_rage' : 'king';
  const full = `${tr(label)}  ${king.hp}/${max}`;
  const bar = (w - 18 - (max - 1) * 3) / max;
  hudPanel(x, y, w, 37, { wood: true, rim: color });
  hudIcon('crown', x + 16, y + 13, 15, color);
  hudText(full, x + 28, y + 13, fs - 4, color, 'left', w - 36);
  for (let i = 0; i < max; i++) {
    ctx.fillStyle = i < king.hp ? color : '#e9b6c528';
    roundRect(x + 9 + i * (bar + 3), y + 24, bar, 5, 2); ctx.fill();
  }
}

function wrapText(text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) { const t2 = line ? line + ' ' + w : w; if (ctx.measureText(t2).width > maxW && line) { lines.push(line); line = w; } else line = t2; }
  if (line) lines.push(line);
  return lines;
}
function drawIntro(time, fs, y) {
  const it = S.intro;
  const age = it.max - it.life;
  const w = Math.min(W - 20, 348), x = (W - w) / 2;
  const h = 72, tx = x + 67, tw = w - 77;
  y -= (1 - Math.min(1, age / .25)) * 10;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, it.life / .4, age / .3 + .05));
  hudPanel(x, y, w, h);
  ctx.fillStyle = '#49687977';
  roundRect(x + 7, y + 7, 51, 58, 8); ctx.fill();
  drawMouseFigure(ctx, it.type, x + 32, y + 60, 40, time * 3, false, 0, figState(it.type));
  const [name, tip] = mname(it.type);
  hudText(tr('newMouse').toUpperCase(), tx, y + 13, 10, HUD.gold, 'left', tw);
  hudText(name, tx, y + 30, fs - 1, HUD.cream, 'left', tw);
  ctx.font = `800 11px ${HUD.body}`;
  wrapText(tip, tw).slice(0, 2).forEach((line, i) => hudText(line, tx, y + 46 + i * 13, 11, '#c9d8e7', 'left', tw));
  ctx.restore();
}
function roundRect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ------------------------------------------------------------------ input
function aimFrom(e) { const w = screenToWorld(e.clientX, e.clientY); S.aim.x = w.x; S.aim.z = w.z; }
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); audio.resume();
  if (S.mode === 'end') { showResult(); return; } // skip the ending animation
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  aimFrom(e);
  if (S.build) { buildTap(S.aim.x, S.aim.z); return; }
  { const { p, s } = nutcrackerBox(); // tapping the Nutcracker himself cracks
    if (e.clientX > p.x - s * 0.4 && e.clientX < p.x + s * 0.4 && e.clientY > p.y - s * 1.5 && e.clientY < p.y + s * 0.1) { doCrack(); return; } }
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
  if (e.code === 'Space' && S.mode === 'play' && !paused) { e.preventDefault(); doCrack(); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (paused) resumeGame(); else pauseGame(); }
});
// browsers allow sound only after the first tap/click/key: start the menu tune on that first gesture
const wakeAudio = () => { audio.resume(); if (S.mode === 'title' && !audio.music) audio.playMusic('menu'); }; // never cut the story's song
window.addEventListener('pointerdown', wakeAudio, true);
window.addEventListener('keydown', wakeAudio, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); }); // phone locked / tab switched

function syncMuteButton() { document.getElementById('mute').setAttribute('aria-pressed', String(audio.isMuted())); }
function toggleMute() { audio.setMuted(!audio.isMuted()); syncMuteButton(); }
document.getElementById('mute').onclick = () => { audio.resume(); toggleMute(); };
document.getElementById('crack').onclick = () => { audio.resume(); doCrack(); };
const bossPreview = new URLSearchParams(window.location.search).get('boss') === '1';
document.getElementById('btn-play').onclick = () => {
  audio.resume(); audio.sfx.click();
  const go = () => startGame({ bossTest: bossPreview });
  if (bossPreview || storySeen()) go(); else { showCard(null); playStory({ tr, audio, onDone: go }); } // the story opens the first night
};
document.getElementById('btn-story').onclick = () => {
  audio.resume(); audio.sfx.click(); showCard(null);
  playStory({ tr, audio, onDone: () => { showCard('card-start'); fitTitle(); audio.playMusic('menu'); } });
};
document.getElementById('btn-again').onclick = () => { audio.sfx.click(); startGame({ bossTest: bossPreview }); };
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
    const el = document.createElement('article'); el.className = ty === 'K' ? 'mouse royal' : 'mouse';
    const c = document.createElement('canvas'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 144, height = 96;
    c.width = width * dpr; c.height = height * dpr;
    c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sz = ty === 'K' ? 69 : ty === 'i' ? 47 : ty === 't' ? 65 : 70;
    const state = figState(ty);
    if (ty === 'K') state.hp = state.maxHp = DIFFS[diff].kingHp;
    drawMouseFigure(g, ty, width / 2, height - 7, sz, 1, false, 0, state);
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
document.getElementById('btn-mice').onclick = () => { audio.sfx.click(); buildAlmanac(); document.getElementById('card-start').classList.add('hidden'); document.getElementById('card-mice').classList.remove('hidden'); };
document.getElementById('btn-back').onclick = () => { audio.sfx.click(); document.getElementById('card-mice').classList.add('hidden'); document.getElementById('card-start').classList.remove('hidden'); };

// ------------------------------------------------------------------ loop
let last = performance.now();
let crackUi = '';
function updateCrackButton() { // cooldown ring, ready glow and disabled state, written only when they change
  const b = document.getElementById('crack');
  const live = S.mode === 'play' && !paused && !S.build, p = S.crackCd > 0 ? 1 - S.crackCd / D().crack : 1;
  const key = `${live}|${p.toFixed(2)}|${lang}`;
  if (key === crackUi) return;
  crackUi = key;
  b.style.setProperty('--p', p.toFixed(3));
  b.classList.toggle('ready', live && S.crackCd <= 0);
  b.disabled = !live || S.crackCd > 0;
  b.setAttribute('aria-label', tr('crack'));
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) update(dt);
  render(now / 1000);
  updateCrackButton();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => { resize(); fitTitle(); });
resize(); applyLang(); buildAlmanac(); buildToolIcons();
syncMuteButton();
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
window.__pov = { doCrack, NUT_POS, CRACK, spawnMouse, WALL_GAP: () => WALL_GAP, mouseWidth, setDiff, get diff() { return diff; }, makePlan, startEvent, pauseGame, resumeGame, toMenu, get paused() { return paused; }, setTut, finishTut, get S() { return S; }, update, startGame, P, screenToWorld, startPack, launch, placePiece, endBuild, PIECES, startActTest, startKingTest: () => startGame({ bossTest: true }) };
