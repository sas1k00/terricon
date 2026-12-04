// Localisation: Kazakh / Russian / English.
// NOTE: Kazakh strings should be proof-read by a native speaker before submission.
const D = {
  ru: {
    title: 'Щелкунчик: Снежная ночь',
    tagline: 'Снег решает всё',
    play: 'Играть',
    best: 'Рекорд',
    controls: 'Тащи по снегу — катай ком. Отпусти — строй снеговика. Тап по снеговику — подкорми снегом. Пробел — «Щёлк!» Щелкунчика.',
    go: 'В бой!',
    lvl1: 'Двор у ёлки', lvl2: 'Угольный район', lvl3: 'Логово Мышиного короля',
    story1: 'Рождественская ночь. Игрушки ожили, а мыши идут к ёлке! Щелкунчик просит помощи: у нас нет оружия, кроме снега.',
    story2: 'Угольный район. Мыши-шахтёры в касках из Караганды греют всё вокруг, а печки на угле топят снеговиков. Береги снег!',
    story3: 'Логово Мышиного короля. Он сам ведёт армию к ёлке. Держись — Щелкунчик с тобой!',
    hud_lives: 'Ёлка', hud_wave: 'Волна', hud_score: 'Очки',
    next_in: 'Следующая волна через {s} с',
    place_first: 'Построй первого снеговика!',
    last_wave: 'Последняя волна!',
    send: 'Позвать сразу', crack: 'Щёлк!', pause: 'Пауза', resume: 'Продолжить', paused: 'Пауза',
    wave_banner: 'Волна {n} / {N}', boss_banner: 'Мышиный король!',
    hint_roll: 'Зажми снег и тащи по соседним клеткам — ком растёт!',
    hint_release: 'Отпусти — ком станет снеговиком. Чем больше ком, тем сильнее снеговик.',
    hint_wait: 'Снеговики бросают снежки в мышей. Мыши идут по тропе к ёлке — не пускай их!',
    hint_bigger: 'Прокати ком по 3–5 клеткам: большой снеговик бьёт сильнее и дальше.',
    hint_trap: 'Отпусти ком на тропе: маленький — сугроб (замедляет), от 3 — лёд (мыши падают).',
    hint_repack: 'Тапни по снеговику — он заберёт снег с соседней клетки и вырастет.',
    hint_crack: 'Щелкунчик у ёлки умеет «Щёлк!» — бьёт всех мышей рядом (тап или пробел).',
    hint_stove: 'Печки на карагандинском угле топят снеговиков рядом. Строй подальше или подкармливай снегом!',
    hint_miner: 'Мыши-шахтёры греют всё вокруг — снеговики рядом тают.',
    hint_cold: 'Мороз в степи слабеет — даже без печек снеговики потихоньку тают.',
    hint_king: 'Мышиный король! Он зовёт подмогу. Используй «Щёлк!» Щелкунчика.',
    res_win: 'Уровень пройден!', res_lose: 'Ёлка пала…', res_victory: 'Победа! Рождество спасено!',
    res_level: 'Очки уровня', res_total: 'Всего очков', res_next: 'Дальше', res_retry: 'Ещё раз',
    res_menu: 'В меню', res_again: 'Играть снова', res_top: 'Лучшие результаты', res_none: 'Пока пусто',
    footer: 'Terricon Valley · Рождественский геймдев-хакатон',
  },
  en: {
    title: 'Nutcracker: Snow Night',
    tagline: 'Snow decides everything',
    play: 'Play',
    best: 'Best',
    controls: 'Drag across snow to roll a ball. Release to build a snowman. Tap a snowman to pack in more snow. Space — the Nutcracker\'s "Crack!"',
    go: 'To battle!',
    lvl1: 'The Tree Yard', lvl2: 'The Coal District', lvl3: 'The Mouse King\'s Lair',
    story1: 'Christmas night. The toys have come alive and the mice are marching on the tree! The Nutcracker needs help — and snow is our only weapon.',
    story2: 'The coal district. Helmeted miner mice from Karaganda warm everything they pass, and coal stoves melt snowmen. Guard your snow!',
    story3: 'The Mouse King\'s lair. He leads the whole army to the tree himself. Hold on — the Nutcracker is with you!',
    hud_lives: 'Tree', hud_wave: 'Wave', hud_score: 'Score',
    next_in: 'Next wave in {s}s',
    place_first: 'Build your first snowman!',
    last_wave: 'Final wave!',
    send: 'Send now', crack: 'Crack!', pause: 'Pause', resume: 'Resume', paused: 'Paused',
    wave_banner: 'Wave {n} / {N}', boss_banner: 'The Mouse King!',
    hint_roll: 'Press on snow and drag across neighbouring tiles — the ball grows!',
    hint_release: 'Let go — the ball becomes a snowman. The bigger the ball, the stronger the snowman.',
    hint_wait: 'Snowmen throw snowballs at mice. The mice follow the trail to the tree — stop them!',
    hint_bigger: 'Roll across 3–5 tiles: a big snowman hits harder and reaches further.',
    hint_trap: 'Release a ball on the trail: small = snowdrift (slows), 3+ = ice (mice slip and fall).',
    hint_repack: 'Tap a snowman — it takes snow from a neighbouring tile and grows.',
    hint_crack: 'The Nutcracker by the tree can "Crack!" — hits every mouse nearby (tap him or press Space).',
    hint_stove: 'Karaganda coal stoves melt nearby snowmen. Build away from them, or keep feeding snow!',
    hint_miner: 'Miner mice heat everything around them — snowmen nearby melt.',
    hint_cold: 'The steppe frost is weakening — even without stoves, snowmen slowly melt.',
    hint_king: 'The Mouse King! He summons helpers. Use the Nutcracker\'s "Crack!"',
    res_win: 'Level cleared!', res_lose: 'The tree has fallen…', res_victory: 'Victory! Christmas is saved!',
    res_level: 'Level score', res_total: 'Total score', res_next: 'Next', res_retry: 'Retry',
    res_menu: 'Menu', res_again: 'Play again', res_top: 'Top scores', res_none: 'Nothing yet',
    footer: 'Terricon Valley · Christmas game jam',
  },
  kk: {
    title: 'Жаңғақ шағушы: Қарлы түн',
    tagline: 'Қар бәрін шешеді',
    play: 'Ойнау',
    best: 'Рекорд',
    controls: 'Қарды сүйреп домалақ жаса. Жіберсең — қар адам тұрады. Қар адамды түртсең — қар қосылады. Бос орын — Жаңғақ шағушының «Сарт!» күші.',
    go: 'Шайқасқа!',
    lvl1: 'Шырша маңы', lvl2: 'Көмір ауданы', lvl3: 'Тышқандар патшасының апаны',
    story1: 'Рождество түні. Ойыншықтар тіріліп, тышқандар шыршаға қарай аттанды! Жаңғақ шағушы көмек сұрайды: бізде қардан басқа қару жоқ.',
    story2: 'Көмір ауданы. Қарағандыдан келген дулығалы шахтёр тышқандар айналасын қыздырады, ал көмір пештері қар адамдарды ерітеді. Қарды сақта!',
    story3: 'Тышқандар патшасының апаны. Ол бүкіл әскерін шыршаға өзі бастап келеді. Шыда — Жаңғақ шағушы сенімен!',
    hud_lives: 'Шырша', hud_wave: 'Толқын', hud_score: 'Ұпай',
    next_in: 'Келесі толқын: {s} с',
    place_first: 'Алғашқы қар адамды жаса!',
    last_wave: 'Соңғы толқын!',
    send: 'Қазір шақыру', crack: 'Сарт!', pause: 'Тоқтату', resume: 'Жалғастыру', paused: 'Тоқтатылды',
    wave_banner: 'Толқын {n} / {N}', boss_banner: 'Тышқандар патшасы!',
    hint_roll: 'Қарды басып, көрші торлар арқылы сүйре — домалақ өседі!',
    hint_release: 'Жіберсең — домалақ қар адамға айналады. Домалақ үлкен болса, қар адам күшті.',
    hint_wait: 'Қар адамдар тышқандарға қар лақтырады. Тышқандар соқпақпен шыршаға барады — өткізбе!',
    hint_bigger: 'Домалақты 3–5 тор арқылы домалат: үлкен қар адам күштірек әрі алысқа жетеді.',
    hint_trap: 'Домалақты соқпаққа жібер: кішісі — қар үйіндісі (баяулатады), 3+ — мұз (тышқандар құлайды).',
    hint_repack: 'Қар адамды түртсең — ол көрші тордан қар алып, өседі.',
    hint_crack: 'Шырша жанындағы Жаңғақ шағушы «Сарт!» дей алады — жақын тышқандардың бәрін ұрады (түрт немесе бос орын).',
    hint_stove: 'Қарағанды көмірімен жанатын пештер жақын қар адамдарды ерітеді. Алыс тұрғыз немесе қар қоса бер!',
    hint_miner: 'Шахтёр тышқандар айналасын қыздырады — жақын қар адамдар ериді.',
    hint_cold: 'Дала аязы әлсіреп барады — пеш болмаса да қар адамдар баяу ериді.',
    hint_king: 'Тышқандар патшасы! Ол көмекшілерін шақырады. Жаңғақ шағушының «Сарт!» күшін қолдан.',
    res_win: 'Деңгей өтілді!', res_lose: 'Шырша құлады…', res_victory: 'Жеңіс! Рождество құтқарылды!',
    res_level: 'Деңгей ұпайы', res_total: 'Жалпы ұпай', res_next: 'Әрі қарай', res_retry: 'Қайта көру',
    res_menu: 'Мәзір', res_again: 'Қайта ойнау', res_top: 'Үздік нәтижелер', res_none: 'Әзір бос',
    footer: 'Terricon Valley · Рождестволық геймдев-хакатон',
  },
};

export const LANGS = ['kk', 'ru', 'en'];
let lang = 'ru';

export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem('nsn_lang'); } catch (e) { /* ignore */ }
  if (saved && D[saved]) lang = saved;
  else {
    const nav = (navigator.language || 'ru').slice(0, 2).toLowerCase();
    lang = D[nav] ? nav : 'en';
  }
  return lang;
}
export const getLang = () => lang;
export function setLang(l) {
  if (!D[l]) return;
  lang = l;
  try { localStorage.setItem('nsn_lang', l); } catch (e) { /* ignore */ }
  document.documentElement.lang = l;
  applyI18n();
}
export function t(key, vars) {
  let s = (D[lang] && D[lang][key]) || D.en[key] || key;
  if (vars) for (const k in vars) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
  return s;
}
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.title = t('title');
  root.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
}
