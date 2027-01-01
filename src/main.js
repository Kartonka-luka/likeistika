import {
  displayName,
  doLogin,
  doLogout,
  doRecover,
  doSetPassword,
  doSignup,
  friendlyError,
  getCurrentUser,
  initAccount,
  isWatched,
  setWatched,
  subscribe,
} from "./account.js";
import { computeNewIds, recommend, relatedTo, sortByNewest } from "./recommend.js";

const GOOGLE_SHEET_URL = "https://docs.google.com/spreadsheets/d/1YQi-vTDIXlqjHKncPBafjCPP4KqkH6By5sTb9taMQs0/edit?usp=sharing";
const FORMSPREE_ENDPOINT = "https://formspree.io/f/mjywlezb";

const LEVEL_SCALE = [
  { code: "A1", desc: "A1 — нулевой уровень (с самого начала)" },
  { code: "A2", desc: "A2 — базовые основы и термины" },
  { code: "B1", desc: "B1 — уверенный вводный университетский уровень" },
  { code: "B2", desc: "B2 — углублённое изучение дисциплины" },
  { code: "C1", desc: "C1 — продвинутый исследовательский уровень" },
  { code: "C2", desc: "C2 — профессионал / экспертный уровень" }
];

const baseDirections = [
  "Математика",
  "Английский язык",
  "Информатика и ИИ",
  "Философия",
  "Экономика",
  "Физика",
  "Биология и генетика",
  "История",
  "Психология",
  "Право и политология",
  "Искусство и культура",
  "Социология",
  "Астрономия и космос",
  "Химия",
  "Медицина и здоровье",
  "Дизайн и архитектура",
  "Лингвистика и языки",
  "Менеджмент и бизнес"
];

const canonicalDirections = new Map(
  baseDirections.map((direction) => [direction.toLocaleLowerCase("ru-RU"), direction])
);
const directionAliases = new Map([
  ["лингвистика", "Лингвистика и языки"]
]);

function normalizeDirection(value) {
  const direction = String(value || "").trim().replace(/\s+/g, " ");
  const key = direction.toLocaleLowerCase("ru-RU");
  return directionAliases.get(key) || canonicalDirections.get(key) || direction;
}

const fallbackItems = [
  {
    id: "demo-v1",
    mediaType: "video",
    docKind: "",
    fileFormat: "",
    fileUrl: "",
    youtubeId: "kqtD5dpn9C8",
    title: "Введение в компьютерные науки и программирование на Python",
    uni: "MIT",
    topic: "Информатика и ИИ",
    year: "2023",
    voice: "Субтитры RU",
    level: "A1",
    essence: "Объяснение алгоритмического мышления с нуля и того, как разбивать сложные задачи на понятные вычислительные шаги.",
    synopsis: [
      "Разница между описанием задачи и пошаговым алгоритмом её решения.",
      "Переменные, типы данных и ветвления как основа логики программ.",
      "Почему понимание принципов важнее заучивания синтаксиса."
    ]
  },
  {
    id: "demo-v2",
    mediaType: "video",
    docKind: "",
    fileFormat: "",
    fileUrl: "",
    youtubeId: "8S0FDjFBj8o",
    title: "Справедливость: моральные дилеммы и выбор",
    uni: "Harvard University",
    topic: "Философия",
    year: "2021",
    voice: "Русский дубляж",
    level: "A2",
    essence: "Разбор классических этических задач, помогающий увидеть, какие принципы стоят за нашими решениями.",
    synopsis: [
      "Мысленные эксперименты и проверка интуитивных представлений о справедливости.",
      "Утилитаризм и фокус на общем результате действий.",
      "Деонтологический подход: когда правило важнее последствий."
    ]
  },
  {
    id: "demo-v3",
    mediaType: "video",
    docKind: "",
    fileFormat: "",
    fileUrl: "",
    youtubeId: "aircAruvnKk",
    title: "Как устроены нейронные сети: визуальный разбор",
    uni: "3Blue1Brown",
    topic: "Математика",
    year: "2022",
    voice: "Русская озвучка",
    level: "B1",
    essence: "Наглядное объяснение того, как числа, веса и слои превращают входные данные в распознанный образ.",
    synopsis: [
      "Нейрон как функция активации над взвешенной суммой сигналов.",
      "Послойное выделение признаков от простых деталей к целому объекту.",
      "Матрицы как удобный способ описывать связи между слоями."
    ]
  },
  {
    id: "demo-f1",
    mediaType: "file",
    docKind: "Учебник",
    fileFormat: "PDF",
    fileUrl: "https://ocw.mit.edu",
    youtubeId: "",
    title: "Линейная алгебра и её приложения: учебное пособие",
    uni: "MIT OpenCourseWare",
    topic: "Математика",
    year: "2023",
    voice: "Оригинал (Eng)",
    level: "B2",
    essence: "Системный учебник по векторным пространствам, собственным значениям, сингулярному разложению и методу наименьших квадратов.",
    synopsis: [
      "Геометрия линейных отображений и разложение матриц.",
      "Ортогональность и проекции в прикладных задачах.",
      "Упражнения с разбором типовых ошибок."
    ]
  },
  {
    id: "demo-f2",
    mediaType: "file",
    docKind: "Статья",
    fileFormat: "PDF",
    fileUrl: "https://plato.stanford.edu",
    youtubeId: "",
    title: "Институты, доверие и политическая устойчивость: обзорная статья",
    uni: "Stanford Encyclopedia",
    topic: "Право и политология",
    year: "2024",
    voice: "Русский перевод",
    level: "C1",
    essence: "Аналитическая статья о том, как формальные правила и общественное доверие влияют на качество государственных решений.",
    synopsis: [
      "Сравнение моделей подотчётности в разных политических системах.",
      "Роль независимых институтов при экономических и социальных спадах.",
      "Ключевые эмпирические выводы последних исследований."
    ]
  },
  {
    id: "demo-f3",
    mediaType: "file",
    docKind: "Книга",
    fileFormat: "EPUB / PDF",
    fileUrl: "https://www.gutenberg.org",
    youtubeId: "",
    title: "Государство и искусство аргументации: хрестоматия",
    uni: "Открытое научное сообщество",
    topic: "Философия",
    year: "2022",
    voice: "Русский язык",
    level: "C2",
    essence: "Глубокая подборка первоисточников и научных комментариев о строении логического доказательства, риторике и гражданской этике.",
    synopsis: [
      "Структура тезиса, посылок и контраргументов.",
      "Типичные логические уловки в публичных спорах.",
      "Академический словарь понятий для семинаров."
    ]
  }
];

let catalogItems = [...fallbackItems];

const state = {
  mediaTab: "videos",
  docKind: "",
  topic: "",
  year: "",
  voice: "",
  level: "",
  uni: "",
  watched: "",
  search: ""
};

let activeLecture = null;
let activeDoc = null;
let dirsExpanded = false;

function normalizeCefrLevel(raw) {
  const val = String(raw || "").trim().toUpperCase();
  const m = val.match(/\b(A1|A2|B1|B2|C1|C2)\b/);
  if (m) return m[1];
  const low = val.toLowerCase();
  if (low.includes("нулев") || low.includes("начал") || low.includes("для всех")) return "A1";
  if (low.includes("базов")) return "A2";
  if (low.includes("средн")) return "B1";
  if (low.includes("углуб")) return "B2";
  if (low.includes("продвин")) return "C1";
  if (low.includes("профес") || low.includes("эксперт")) return "C2";
  return "A1";
}

function getLevelDescription(code) {
  const found = LEVEL_SCALE.find(x => x.code === code);
  return found ? found.desc : code;
}

function buildCsvUrl(sheetUrl) {
  const match = sheetUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return sheetUrl;
  return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
}

function extractYoutubeId(input) {
  const val = String(input || "").trim();
  if (!val) return "";
  if (/^[a-zA-Z0-9_-]{11}$/.test(val)) return val;
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /embed\/([a-zA-Z0-9_-]{11})/,
    /shorts\/([a-zA-Z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = val.match(re);
    if (m) return m[1];
  }
  return "";
}

function buildEmbedUrl(ytId, autoplay) {
  const cleanId = String(ytId || "").trim();
  if (!cleanId) return "";
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    playsinline: "1"
  });
  if (autoplay) {
    params.set("autoplay", "1");
  }
  return `https://www.youtube.com/embed/${cleanId}?${params.toString()}`;
}

function buildWatchUrl(ytId) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(String(ytId || "").trim())}`;
}

function normalizeHttpUrl(raw) {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (/^https?:\/\//i.test(val)) return val;
  if (/^(www\.|drive\.google\.com|docs\.google\.com|arxiv\.org|t\.me)/i.test(val)) {
    return "https://" + val;
  }
  return "";
}

function detectMediaType(rawType, rawUrl, ytId) {
  const t = String(rawType || "").trim().toLowerCase();
  if (["файл", "файлы", "книга", "книги", "статья", "статьи", "учебник", "учебники", "методичка", "документ", "file", "book", "article", "pdf"].includes(t)) {
    return "file";
  }
  if (["видео", "лекция", "лекции", "video", "youtube"].includes(t)) {
    return "video";
  }
  if (ytId) return "video";
  if (rawUrl) return "file";
  return "video";
}

function detectDocKind(rawKind, rawType, title) {
  const combined = `${rawKind || ""} ${rawType || ""} ${title || ""}`.toLowerCase();
  if (combined.includes("учебник") || combined.includes("пособие") || combined.includes("textbook")) return "Учебник";
  if (combined.includes("статья") || combined.includes("article") || combined.includes("журнал")) return "Статья";
  if (combined.includes("методич") || combined.includes("конспект") || combined.includes("гайд")) return "Методичка";
  if (combined.includes("книга") || combined.includes("монограф") || combined.includes("хрестомат") || combined.includes("book")) return "Книга";
  return rawKind ? String(rawKind).trim() : "Книга";
}

function detectFileFormat(rawFormat, rawUrl) {
  const fmt = String(rawFormat || "").trim().toUpperCase();
  if (fmt) return fmt;
  const u = String(rawUrl || "").toLowerCase();
  if (u.endsWith(".pdf")) return "PDF";
  if (u.endsWith(".epub")) return "EPUB";
  if (u.endsWith(".doc") || u.endsWith(".docx")) return "DOCX";
  if (u.includes("drive.google.com") || u.includes("docs.google.com")) return "GOOGLE ДИСК";
  return "ССЫЛКА";
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = "";
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/* ───────────────── Derived data: keys, "new" flags ───────────────── */

function itemKeyFor(item) {
  if (item.youtubeId) return "v:" + item.youtubeId;
  const t = String(item.title || "").toLowerCase().replace(/\s+/g, " ").trim().slice(0, 200);
  return "f:" + t;
}

function parseAddedDate(raw) {
  const val = String(raw || "").trim();
  if (!val) return 0;
  let m = val.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime() || 0;
  m = val.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime() || 0;
  const t = Date.parse(val);
  return Number.isFinite(t) ? t : 0;
}

let newIds = new Set();

function prepareCatalog(items) {
  items.forEach((item, i) => {
    item.topic = normalizeDirection(item.topic);
    item.key = itemKeyFor(item);
    if (typeof item.order !== "number") item.order = i;
    if (typeof item.addedAt !== "number") item.addedAt = 0;
  });
  newIds = computeNewIds(items);
}

const isItemWatched = (item) => isWatched(item.key);
const findItem = (id) => catalogItems.find((x) => x.id === id);

prepareCatalog(catalogItems);

/* ───────────────── Sheet loading ───────────────── */

async function loadLecturesFromSheet() {
  const syncEl = document.getElementById('sync-status');
  const csvUrl = buildCsvUrl(GOOGLE_SHEET_URL);

  try {
    const response = await fetch(csvUrl, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const csvText = await response.text();
    const rows = parseCsv(csvText).filter(r => r.some(c => c.trim() !== ""));

    if (rows.length < 2) {
      syncEl.textContent = "Таблица подключена (пока пустая — показаны демо-материалы)";
      return;
    }

    const headers = rows[0].map(h => h.trim().toLowerCase());
    const findCol = (aliases, fallbackIdx) => {
      const idx = headers.findIndex(h => aliases.includes(h));
      return idx !== -1 ? idx : fallbackIdx;
    };

    const idxYoutube = findCol(["youtubeid", "youtube", "ссылка", "видео", "url", "link", "файл"], 0);
    const idxTitle   = findCol(["title", "название", "лекция", "книга", "заголовок"], 1);
    const idxUni     = findCol(["uni", "вуз", "университет", "источник", "канал", "автор"], 2);
    const idxTopic   = findCol(["topic", "направление", "тема", "категория"], 3);
    const idxYear    = findCol(["year", "год"], 4);
    const idxVoice   = findCol(["voice", "озвучка", "язык"], 5);
    const idxLevel   = findCol(["level", "уровень", "сложность"], 6);
    const idxEssence = findCol(["essence", "суть", "главная суть", "описание", "аннотация"], 7);
    const idxSyn     = findCol(["synopsis", "конспект", "тезисы"], 8);
    const idxType    = findCol(["type", "mediatype", "раздел", "вид"], -1);
    const idxKind    = findCol(["kind", "dockind", "тип", "жанр", "формат материала"], -1);
    const idxFormat  = findCol(["format", "fileformat", "расширение", "формат"], -1);
    const idxFileUrl = findCol(["fileurl", "url_file", "ссылка на файл", "скачать"], -1);
    const idxAdded   = findCol(["добавлено", "дата добавления", "добавлен", "дата", "date", "added", "date added", "dateadded"], -1);

    const parsed = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const rawLink = (r[idxYoutube] || "").trim();
      const title = (r[idxTitle] || "").trim();
      if (!title) continue;

      const ytId = extractYoutubeId(rawLink);
      const explicitFileUrl = idxFileUrl !== -1 ? normalizeHttpUrl(r[idxFileUrl]) : "";
      const fallbackUrl = !ytId ? normalizeHttpUrl(rawLink) : "";
      const fileUrl = explicitFileUrl || fallbackUrl;

      const rawType = idxType !== -1 ? (r[idxType] || "").trim() : "";
      const rawKind = idxKind !== -1 ? (r[idxKind] || "").trim() : "";
      const rawFormat = idxFormat !== -1 ? (r[idxFormat] || "").trim() : "";

      const mediaType = detectMediaType(rawType || rawKind, fileUrl, ytId);
      if (mediaType === "video" && !ytId && !fileUrl) continue;

      const rawSyn = (r[idxSyn] || "").trim();
      const synopsisList = rawSyn
        ? rawSyn.split(/\s*\|\s*|\n+/).map(s => s.trim()).filter(Boolean)
        : [mediaType === "file"
            ? "Краткое описание и ключевые разделы материала."
            : "Конспект для этой лекции готовится ликеистами."];

      parsed.push({
        id: "sheet-" + i,
        order: i,
        addedAt: idxAdded !== -1 ? parseAddedDate(r[idxAdded]) : 0,
        mediaType,
        docKind: mediaType === "file" ? detectDocKind(rawKind, rawType, title) : "",
        fileFormat: mediaType === "file" ? detectFileFormat(rawFormat, fileUrl) : "",
        fileUrl,
        youtubeId: ytId,
        title,
        uni: (r[idxUni] || "Открытый источник").trim(),
        topic: (r[idxTopic] || "Общее знание").trim(),
        year: (r[idxYear] || "2026").trim(),
        voice: (r[idxVoice] || "Русский язык").trim(),
        level: normalizeCefrLevel(r[idxLevel]),
        essence: (r[idxEssence] || "Образовательный материал из свода Ликеистики.").trim(),
        synopsis: synopsisList
      });
    }

    if (parsed.length > 0) {
      catalogItems = parsed;
      prepareCatalog(catalogItems);
      syncEl.textContent = `Синхронизировано с Google Таблицей (${parsed.length})`;
    } else {
      syncEl.textContent = "Таблица подключена, добавьте первую строку с данными";
    }
  } catch (err) {
    syncEl.textContent = "Проверьте доступ к таблице («Все, у кого есть ссылка»)";
  }

  renderSidebarControls();
  applyFilters();
}

/* ───────────────── Helpers ───────────────── */

function escapeAttr(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
const esc = escapeAttr;

function ytThumb(id) {
  return `https://img.youtube.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
}

function getItemsForCurrentMediaTab() {
  const type = state.mediaTab === 'files' ? 'file' : 'video';
  return catalogItems.filter(item => item.mediaType === type);
}

function currentMediaType() {
  return state.mediaTab === 'files' ? 'file' : 'video';
}

/* ───────────────── Hero, tabs, sidebar ───────────────── */

function updateHeroAndTabCounters() {
  const videoTotal = catalogItems.filter(i => i.mediaType === "video").length;
  const fileTotal = catalogItems.filter(i => i.mediaType === "file").length;

  document.getElementById('tab-count-videos').textContent = videoTotal;
  document.getElementById('tab-count-files').textContent = fileTotal;

  document.getElementById('tab-btn-videos').classList.toggle('active', state.mediaTab === 'videos');
  document.getElementById('tab-btn-files').classList.toggle('active', state.mediaTab === 'files');
  document.getElementById('doc-kind-strip').classList.toggle('visible', state.mediaTab === 'files');

  const heroTitle = document.getElementById('hero-heading');
  const heroSub = document.getElementById('hero-subtext');

  if (state.mediaTab === 'files') {
    heroTitle.textContent = "Библиотека файлов: учебники, монографии и научные статьи";
    heroSub.textContent = "Фильтруйте книги, учебники и статьи по направлению, уровню от A1 до C2, формату и году или найдите нужный материал через поиск.";
  } else {
    heroTitle.textContent = "Собрание университетских лекций и мудрости наук";
    heroSub.textContent = "Выберите направление или уровень от A1 до C2 слева — каталог перестроится мгновенно, ещё до ввода поискового запроса.";
  }
}

function switchMediaTab(tabKey) {
  if (state.mediaTab === tabKey) return;
  state.mediaTab = tabKey;
  if (tabKey !== 'files') {
    state.docKind = "";
  }
  renderSidebarControls();
  applyFilters();
}

function syncSidebarActiveStates() {
  document.querySelectorAll('#directions-list .dir-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filterVal === state.topic);
  });
  document.querySelectorAll('#sidebar-filters .filter-chip-btn, #doc-kind-strip .filter-chip-btn').forEach(btn => {
    const k = btn.dataset.filterKey;
    btn.classList.toggle('active', state[k] === btn.dataset.filterVal);
  });
  const hintEl = document.getElementById('level-hint');
  hintEl.textContent = state.level
    ? getLevelDescription(state.level)
    : "A1 — нулевой уровень · C2 — профессионал";
}

function renderSidebarControls() {
  const tabItems = getItemsForCurrentMediaTab();
  const allTopics = [...new Set([...baseDirections, ...catalogItems.map((item) => normalizeDirection(item.topic))])];

  const dirContainer = document.getElementById('directions-list');
  dirContainer.innerHTML = allTopics.map(dir => {
    const count = tabItems.filter(l => l.topic === dir).length;
    const isActive = state.topic === dir ? 'active' : '';
    return `
      <button type="button" class="dir-btn ${isActive}" data-filter-key="topic" data-filter-val="${esc(dir)}">
        <span>${esc(dir)}</span>
        <span class="dir-count">${count}</span>
      </button>
    `;
  }).join('');

  const years = [...new Set(tabItems.map(l => l.year).filter(Boolean))].sort((a, b) => b.localeCompare(a));
  renderButtonGroup('year-buttons', years, 'year');

  const voices = [...new Set(tabItems.map(l => l.voice).filter(Boolean))];
  renderButtonGroup('voice-buttons', voices, 'voice');

  const levelBox = document.getElementById('level-buttons');
  levelBox.innerHTML = LEVEL_SCALE.map(lvl => {
    const isActive = state.level === lvl.code ? 'active' : '';
    return `
      <button type="button" class="filter-chip-btn ${isActive}" data-filter-key="level" data-filter-val="${lvl.code}" title="${esc(lvl.desc)}">
        ${lvl.code}
      </button>
    `;
  }).join('');

  const unis = [...new Set(tabItems.map(l => l.uni).filter(Boolean))].sort();
  renderButtonGroup('uni-buttons', unis, 'uni');

  const fileItems = catalogItems.filter(i => i.mediaType === 'file');
  const kinds = [...new Set(["Учебник", "Статья", "Книга", "Методичка", ...fileItems.map(i => i.docKind).filter(Boolean)])];
  renderButtonGroup('doc-kind-buttons', kinds, 'docKind');
  renderProgressBlock();
  syncSidebarActiveStates();
}

function renderButtonGroup(containerId, values, key) {
  const box = document.getElementById(containerId);
  if (!values.length) {
    box.innerHTML = `<span style="font-size: 12px; color: var(--text-muted);">Нет вариантов</span>`;
    return;
  }
  box.innerHTML = values.map(val => {
    const isActive = state[key] === val ? 'active' : '';
    return `
      <button type="button" class="filter-chip-btn ${isActive}" data-filter-key="${key}" data-filter-val="${esc(val)}">
        ${esc(val)}
      </button>
    `;
  }).join('');
}

/* «Мой прогресс»: все / не просмотрено / просмотрено */
function renderProgressBlock() {
  const tabItems = getItemsForCurrentMediaTab();
  const done = tabItems.filter(isItemWatched).length;
  const total = tabItems.length;
  const isFiles = state.mediaTab === 'files';
  const doneWord = isFiles ? "Прочитано" : "Просмотрено";
  const todoWord = isFiles ? "Не прочитано" : "Не просмотрено";

  document.getElementById('watched-buttons').innerHTML = `
    <button type="button" class="filter-chip-btn" data-filter-key="watched" data-filter-val="">Все</button>
    <button type="button" class="filter-chip-btn" data-filter-key="watched" data-filter-val="unwatched">${todoWord} · ${total - done}</button>
    <button type="button" class="filter-chip-btn" data-filter-key="watched" data-filter-val="watched">${doneWord} · ${done}</button>
  `;

  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('progress-meter').innerHTML = `<span style="width:${pct}%"></span>`;

  const hint = document.getElementById('progress-hint');
  if (getCurrentUser()) {
    hint.textContent = `${doneWord} ${done} из ${total} (${pct}%) · сохраняется в вашем аккаунте`;
  } else {
    hint.innerHTML = `${doneWord} ${done} из ${total}. Отметки хранятся в этом браузере — <button type="button" class="progress-hint-link" onclick="openAccount('signup')">создайте аккаунт</button>, чтобы не потерять их.`;
  }
  syncSidebarActiveStates();
}

function handleFilterChipClick(e) {
  const btn = e.target.closest('[data-filter-key]');
  if (!btn) return;
  const key = btn.dataset.filterKey;
  const val = btn.dataset.filterVal;
  state[key] = state[key] === val ? "" : val;
  syncSidebarActiveStates();
  applyFilters();
}

document.getElementById('sidebar-filters').addEventListener('click', handleFilterChipClick);
document.getElementById('doc-kind-strip').addEventListener('click', handleFilterChipClick);

function clearAllFilters() {
  state.topic = "";
  state.year = "";
  state.voice = "";
  state.level = "";
  state.uni = "";
  state.docKind = "";
  state.watched = "";
  state.search = "";
  document.getElementById('q-search').value = "";
  syncSidebarActiveStates();
  applyFilters();
}

function toggleDirectionsExpand() {
  dirsExpanded = !dirsExpanded;
  const list = document.getElementById('directions-list');
  const btn = document.getElementById('toggle-dirs-btn');
  list.classList.toggle('expanded', dirsExpanded);
  btn.textContent = dirsExpanded ? "Свернуть список" : "Показать все направления";
}

function hasActiveFilters() {
  return Boolean(
    state.topic || state.year || state.voice || state.level || state.uni || state.watched || state.search ||
    (state.mediaTab === 'files' && state.docKind)
  );
}

/* ───────────────── Filtering & grid ───────────────── */

function applyFilters() {
  updateHeroAndTabCounters();
  state.search = document.getElementById('q-search').value.trim().toLowerCase();

  const filtered = getItemsForCurrentMediaTab().filter(item => {
    if (state.topic && item.topic !== state.topic) return false;
    if (state.year && item.year !== state.year) return false;
    if (state.voice && item.voice !== state.voice) return false;
    if (state.level && item.level !== state.level) return false;
    if (state.uni && item.uni !== state.uni) return false;
    if (state.mediaTab === 'files' && state.docKind && item.docKind !== state.docKind) return false;
    if (state.watched === 'watched' && !isItemWatched(item)) return false;
    if (state.watched === 'unwatched' && isItemWatched(item)) return false;
    if (state.search) {
      const hay = `${item.title} ${item.uni} ${item.topic} ${item.docKind} ${item.fileFormat} ${item.essence} ${item.voice} ${item.level} ${getLevelDescription(item.level)} ${item.synopsis.join(" ")}`.toLowerCase();
      if (!hay.includes(state.search)) return false;
    }
    return true;
  });

  renderActiveSummary();
  renderShelves();
  renderGrid(filtered);
}

function renderActiveSummary() {
  const summary = document.getElementById('active-filters-summary');
  const labels = [
    ['docKind', 'Формат'],
    ['topic', 'Направление'],
    ['year', 'Год'],
    ['voice', 'Язык/озвучка'],
    ['level', 'Уровень'],
    ['uni', 'Вуз/источник'],
    ['watched', 'Прогресс']
  ];
  const watchedLabels = { watched: "уже изучено", unwatched: "ещё не изучено" };
  const pills = labels
    .filter(([k]) => state[k] && (k !== 'docKind' || state.mediaTab === 'files'))
    .map(([k, title]) => {
      const displayVal = k === 'level' ? getLevelDescription(state[k]) : k === 'watched' ? watchedLabels[state[k]] : state[k];
      return `<span class="active-pill">${title}: <strong>${esc(displayVal)}</strong></span>`;
    });

  summary.innerHTML = pills.join('');
}

function getDocGlyph(kind) {
  if (kind === "Учебник") return "📘";
  if (kind === "Статья") return "📄";
  if (kind === "Методичка") return "🗂";
  return "📕";
}

function watchToggleHtml(item) {
  const on = isItemWatched(item);
  const label = on ? "Убрать отметку" : (item.mediaType === 'file' ? "Отметить прочитанным" : "Отметить просмотренным");
  return `<button type="button" class="card-watch-toggle" title="${label}" aria-label="${label}" aria-pressed="${on}" onclick="event.stopPropagation(); toggleWatchedById('${esc(item.id)}')">✓</button>`;
}

function renderGrid(list) {
  const grid = document.getElementById('lectures-grid');
  const word = state.mediaTab === 'files' ? 'материалов' : 'лекций';
  document.getElementById('count-label').innerHTML = `Показано ${word}: <strong>${list.length}</strong>`;

  if (!list.length) {
    let emptyMsg = state.mediaTab === 'files'
      ? "По выбранным параметрам книг или статей пока не найдено. Смените фильтр, уровень или нажмите «Сбросить всё»."
      : "По выбранным параметрам лекций пока не найдено. Выберите другое направление, уровень или нажмите «Сбросить всё».";
    if (state.watched === 'watched' && !getItemsForCurrentMediaTab().some(isItemWatched)) {
      emptyMsg = "Здесь появятся материалы, которые вы отметите как просмотренные. Откройте любую лекцию — отметка ставится автоматически.";
    }
    grid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1 / -1; padding: 24px 0;">${emptyMsg}</p>`;
    return;
  }

  if (state.mediaTab === 'files') {
    grid.innerHTML = list.map(item => {
      const on = isItemWatched(item);
      return `
      <div class="card ${on ? 'is-watched' : ''}" onclick="openDocModal('${esc(item.id)}')">
        ${watchToggleHtml(item)}
        <div class="doc-cover-box">
          ${on ? '<span class="watched-badge">✓ Прочитано</span>' : ''}
          <div class="doc-glyph">${getDocGlyph(item.docKind)}</div>
          <span class="doc-format-badge">${esc(item.fileFormat || "ФАЙЛ")}</span>
          <span class="doc-year-mini">${esc(item.year)}</span>
        </div>
        <div class="card-content">
          <div>
            <div class="card-title">${esc(item.title)}</div>
            <div class="card-uni">${esc(item.uni)}</div>
            <div class="doc-preview-text">${esc(item.essence)}</div>
          </div>
          <div class="card-tags">
            ${newIds.has(item.id) ? '<span class="chip chip-new">Новинка</span>' : ''}
            <span class="chip">${esc(item.docKind || "Файл")}</span>
            <span class="chip chip-level" title="${esc(getLevelDescription(item.level))}">${esc(item.level)}</span>
            <span class="chip chip-muted">${esc(item.topic)}</span>
          </div>
        </div>
      </div>
    `;
    }).join('');
    return;
  }

  grid.innerHTML = list.map(item => {
    const on = isItemWatched(item);
    return `
    <div class="card ${on ? 'is-watched' : ''}" onclick="openFloating('${esc(item.id)}')">
      ${watchToggleHtml(item)}
      <div class="thumb-box">
        <img src="${ytThumb(item.youtubeId)}" alt="${esc(item.title)}" loading="lazy">
        ${on ? '<span class="watched-badge">✓ Просмотрено</span>' : ''}
        <span class="year-chip">${esc(item.year)}</span>
      </div>
      <div class="card-content">
        <div>
          <div class="card-title">${esc(item.title)}</div>
          <div class="card-uni">${esc(item.uni)}</div>
        </div>
        <div class="card-tags">
          ${newIds.has(item.id) ? '<span class="chip chip-new">Новинка</span>' : ''}
          <span class="chip">${esc(item.topic)}</span>
          <span class="chip chip-level" title="${esc(getLevelDescription(item.level))}">${esc(item.level)}</span>
          <span class="chip chip-muted">${esc(item.voice)}</span>
        </div>
      </div>
    </div>
  `;
  }).join('');
}

/* ───────────────── Shelves: «Новые» и «Рекомендуем» ───────────────── */

function miniCardHtml(item, { reason = "", showNew = false } = {}) {
  const on = isItemWatched(item);
  const open = item.mediaType === 'file' ? `openDocModal('${esc(item.id)}')` : `openFloating('${esc(item.id)}')`;
  const thumb = item.mediaType === 'file'
    ? `<div class="mini-thumb doc"><div class="doc-glyph">${getDocGlyph(item.docKind)}</div><span class="doc-format-badge">${esc(item.fileFormat || "ФАЙЛ")}</span>`
    : `<div class="mini-thumb"><img src="${ytThumb(item.youtubeId)}" alt="" loading="lazy">`;
  return `
    <article class="mini-card ${on ? 'is-watched' : ''}" onclick="${open}" tabindex="0" onkeydown="if(event.key==='Enter'){${open}}">
      ${thumb}
        ${showNew && newIds.has(item.id) ? '<span class="badge-new">Новинка</span>' : ''}
        ${on ? '<span class="watched-badge" style="left:auto;right:6px;">✓</span>' : ''}
        <span class="year-chip">${esc(item.level)}</span>
      </div>
      <div class="mini-body">
        <div class="mini-title">${esc(item.title)}</div>
        <div class="mini-uni">${esc(item.uni)} · ${esc(item.topic)}</div>
        ${reason ? `<div class="mini-reason">${esc(reason)}</div>` : ''}
      </div>
    </article>
  `;
}

function renderShelves() {
  const shelves = document.getElementById('shelves');
  const hide = hasActiveFilters();
  shelves.classList.toggle('hidden', hide);
  if (hide) return;

  const type = currentMediaType();
  const isFiles = type === 'file';
  const tabItems = catalogItems.filter(i => i.mediaType === type);

  // Новые поступления
  const newest = sortByNewest(tabItems).slice(0, 10);
  const hasDates = tabItems.some(i => i.addedAt);
  document.getElementById('shelf-new-title').textContent = isFiles ? "✦ Новые книги и статьи" : "✦ Новые лекции";
  document.getElementById('shelf-new-sub').textContent = hasDates
    ? "Самые свежие поступления по дате добавления"
    : "Последние материалы, добавленные в свод";
  document.getElementById('shelf-new').classList.toggle('hidden', newest.length === 0);
  document.getElementById('shelf-new-row').innerHTML = newest.map(item => miniCardHtml(item, { showNew: true })).join('');

  // Рекомендации
  const reco = recommend(catalogItems, isItemWatched, { mediaType: type, limit: 10, newIds });
  const watchedCount = catalogItems.filter(isItemWatched).length;
  const titleEl = document.getElementById('shelf-reco-title');
  const subEl = document.getElementById('shelf-reco-sub');
  if (reco.personal) {
    titleEl.textContent = "❖ Рекомендуем вам";
    subEl.textContent = `Подобрано по ${watchedCount} ${plural(watchedCount, ["изученному материалу", "изученным материалам", "изученным материалам"])}: темы, уровень и следующий шаг`;
  } else {
    titleEl.textContent = "❖ С чего начать";
    subEl.textContent = getCurrentUser()
      ? "Откройте пару лекций — и подборка станет персональной"
      : "Откройте пару лекций — и подборка станет персональной. Войдите, чтобы она сохранялась на всех устройствах";
  }
  const recoRow = document.getElementById('shelf-reco-row');
  if (!reco.items.length) {
    recoRow.innerHTML = `<p class="shelf-empty">Вы изучили всё в этом разделе — новые ${isFiles ? 'книги' : 'лекции'} появятся здесь, как только их добавят в свод. 🎓</p>`;
  } else {
    recoRow.innerHTML = reco.items.map(({ item, reason }) => miniCardHtml(item, { reason })).join('');
  }
}

function plural(n, forms) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return forms[0];
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
  return forms[2];
}

document.getElementById('shelves').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shelf]');
  if (!btn) return;
  const row = document.getElementById(btn.dataset.shelf);
  row.scrollBy({ left: Number(btn.dataset.dir) * row.clientWidth * 0.8, behavior: 'smooth' });
});

/* ───────────────── Watched marks ───────────────── */

let toastTimer = null;
function showToast(text, actionLabel = "", onAction = null) {
  const el = document.getElementById('toast');
  const actionBtn = document.getElementById('toast-action');
  document.getElementById('toast-text').textContent = text;
  actionBtn.textContent = actionLabel;
  actionBtn.onclick = () => {
    el.classList.remove('show');
    if (onAction) onAction();
  };
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
}

async function setItemWatched(item, value, { silent = false } = {}) {
  const ok = await setWatched(item.key, value);
  if (!ok) {
    showToast("Не удалось сохранить отметку. Попробуйте ещё раз.");
    return;
  }
  if (silent) return;
  const isFile = item.mediaType === 'file';
  if (value) {
    showToast(isFile ? "Отмечено как прочитанное" : "Отмечено как просмотренное", "Отменить", () => setItemWatched(item, false, { silent: true }));
  } else {
    showToast("Отметка снята", "Вернуть", () => setItemWatched(item, true, { silent: true }));
  }
}

function autoMarkWatched(item) {
  if (!item || isItemWatched(item)) return;
  setItemWatched(item, true);
}

function toggleWatchedById(id) {
  const item = findItem(id);
  if (item) setItemWatched(item, !isItemWatched(item));
}

function toggleWatchedActive(where) {
  const item = where === 'doc' ? activeDoc : activeLecture;
  if (item) setItemWatched(item, !isItemWatched(item));
}

function syncWatchButtons() {
  const fb = document.getElementById('floating-watch-btn');
  if (activeLecture) {
    const on = isItemWatched(activeLecture);
    fb.textContent = on ? "✓ Просмотрено" : "○ Отметить";
    fb.classList.toggle('on', on);
    fb.title = on ? "Убрать отметку о просмотре" : "Отметить просмотренным";

    const sb = document.getElementById('static-watch-btn');
    sb.textContent = on ? "✓ Просмотрено" : "○ Отметить просмотренным";
    sb.classList.toggle('on', on);
  }
  const db = document.getElementById('doc-watch-btn');
  if (db && activeDoc) {
    const on = isItemWatched(activeDoc);
    db.textContent = on ? "✓ Прочитано" : "○ Отметить прочитанным";
    db.classList.toggle('on', on);
  }
}

/* ───────────────── Document modal ───────────────── */

function openDocModal(id) {
  const item = findItem(id);
  if (!item) return;
  activeDoc = item;

  document.getElementById('doc-modal-title').textContent = item.title;
  document.getElementById('doc-modal-meta').textContent = `${item.uni} · ${item.year} · ${item.voice}`;
  document.getElementById('doc-modal-essence').textContent = item.essence;

  document.getElementById('doc-modal-chips').innerHTML = `
    ${newIds.has(item.id) ? '<span class="chip chip-new">Новинка</span>' : ''}
    <span class="chip">${esc(item.docKind || "Файл")}</span>
    <span class="chip chip-level">${esc(getLevelDescription(item.level))}</span>
    <span class="chip chip-muted">${esc(item.fileFormat || "Документ")}</span>
    <span class="chip chip-muted">${esc(item.topic)}</span>
  `;

  document.getElementById('doc-modal-synopsis').innerHTML = item.synopsis
    .map(s => `<li>${esc(s)}</li>`).join('');

  const actionsEl = document.getElementById('doc-modal-actions');
  const watchBtn = `<button type="button" class="btn-watch" id="doc-watch-btn" onclick="toggleWatchedActive('doc')"></button>`;
  if (item.fileUrl) {
    actionsEl.innerHTML = `
      <a class="btn-primary-link" id="doc-open-link" href="${esc(item.fileUrl)}" target="_blank" rel="noopener noreferrer">
        ↗ Открыть / скачать материал (${esc(item.fileFormat || "Файл")})
      </a>
      ${watchBtn}
      <button type="button" class="btn-silver" onclick="closeDocModal()">Закрыть</button>
    `;
    document.getElementById('doc-open-link').addEventListener('click', () => autoMarkWatched(item));
  } else {
    actionsEl.innerHTML = `
      <span style="font-size: 12.5px; color: var(--text-muted);">Ссылка на файл пока не указана в таблице.</span>
      ${watchBtn}
      <button type="button" class="btn-silver" onclick="closeDocModal()">Закрыть</button>
    `;
  }
  syncWatchButtons();
  document.getElementById('doc-modal-backdrop').classList.add('active');
}

function closeDocModal() {
  document.getElementById('doc-modal-backdrop').classList.remove('active');
  activeDoc = null;
}

function handleBackdropClick(e) {
  if (e.target.id === 'doc-modal-backdrop') {
    closeDocModal();
  }
}

/* ───────────────── Video player ───────────────── */

function openFloating(id) {
  const item = findItem(id);
  if (!item || !item.youtubeId) return;
  activeLecture = item;
  document.getElementById('floating-title').textContent = item.title;
  document.getElementById('floating-uni').textContent = `${item.uni} · ${item.level}`;
  document.getElementById('floating-yt-link').href = buildWatchUrl(item.youtubeId);
  const frame = document.getElementById('floating-frame');
  frame.src = "";
  requestAnimationFrame(() => {
    frame.src = buildEmbedUrl(item.youtubeId, true);
  });
  document.getElementById('floating-win').classList.add('active');
  syncWatchButtons();
  autoMarkWatched(item);
}

function closeFloating() {
  document.getElementById('floating-win').classList.remove('active');
  document.getElementById('floating-frame').src = '';
}

(function enableDrag() {
  const win = document.getElementById('floating-win');
  const bar = document.getElementById('floating-bar');
  let drag = false, dx = 0, dy = 0;

  bar.addEventListener('mousedown', (e) => {
    if (e.target.closest('button, a')) return;
    drag = true;
    const r = win.getBoundingClientRect();
    dx = e.clientX - r.left;
    dy = e.clientY - r.top;
    win.style.right = 'auto';
    win.style.bottom = 'auto';
  });

  document.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const x = Math.max(0, Math.min(window.innerWidth - win.offsetWidth, e.clientX - dx));
    const y = Math.max(0, Math.min(window.innerHeight - win.offsetHeight, e.clientY - dy));
    win.style.left = x + 'px';
    win.style.top = y + 'px';
  });

  document.addEventListener('mouseup', () => {
    drag = false;
  });

  window.addEventListener('resize', () => {
    if (!win.classList.contains('active') || !win.style.left) return;
    const maxLeft = Math.max(0, window.innerWidth - win.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - win.offsetHeight);
    win.style.left = Math.min(parseFloat(win.style.left) || 0, maxLeft) + 'px';
    win.style.top = Math.min(parseFloat(win.style.top) || 0, maxTop) + 'px';
  });
})();

function goStaticFromFloating() {
  if (!activeLecture) return;
  closeFloating();
  openStatic(activeLecture.id);
}

function openStatic(id) {
  const item = findItem(id);
  if (!item) return;
  activeLecture = item;

  document.getElementById('catalog-section').style.display = 'none';
  document.getElementById('static-section').classList.add('active');

  const staticFrame = document.getElementById('static-frame');
  const ytLink = document.getElementById('static-yt-link');
  if (item.youtubeId) {
    staticFrame.src = buildEmbedUrl(item.youtubeId, false);
    ytLink.href = buildWatchUrl(item.youtubeId);
    ytLink.style.display = 'inline-flex';
  } else {
    staticFrame.src = '';
    ytLink.style.display = 'none';
  }

  document.getElementById('static-title').textContent = item.title;
  document.getElementById('static-uni').textContent = `${item.uni} · ${item.year}`;
  document.getElementById('static-essence').textContent = item.essence;

  document.getElementById('static-chips').innerHTML = `
    <span class="chip">${esc(item.topic)}</span>
    <span class="chip chip-level">${esc(getLevelDescription(item.level))}</span>
    <span class="chip chip-muted">${esc(item.voice)}</span>
  `;

  document.getElementById('static-synopsis').innerHTML = item.synopsis
    .map(s => `<li>${esc(s)}</li>`).join('');

  renderRelated();
  syncWatchButtons();
  autoMarkWatched(item);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderRelated() {
  const item = activeLecture;
  if (!item) return;
  const related = relatedTo(item, catalogItems, isItemWatched, 4);
  const box = document.getElementById('related-list');
  if (!related.length) {
    box.innerHTML = `<p style="font-size: 12.5px; color: var(--text-muted);">Других лекций в своде пока нет.</p>`;
    return;
  }
  box.innerHTML = related.map(r => {
    const on = isItemWatched(r);
    return `
      <div class="related-card" onclick="openStatic('${esc(r.id)}')" style="${on ? 'opacity:.6' : ''}">
        <img src="${ytThumb(r.youtubeId)}" alt="${esc(r.title)}" loading="lazy">
        <div>
          <div class="related-title">${esc(r.title)}</div>
          <div class="related-uni">${esc(r.uni)} · ${esc(r.level)}${on ? ' · ✓' : ''}</div>
        </div>
      </div>
    `;
  }).join('');
}

function showCatalog() {
  document.getElementById('static-frame').src = '';
  document.getElementById('static-section').classList.remove('active');
  document.getElementById('catalog-section').style.display = 'block';
}

function toggleMobileFilters() {
  const sidebar = document.getElementById('sidebar-filters');
  const checkbox = document.getElementById('mobile-filters-toggle');
  const hint = document.querySelector('.mobile-filters-hint');
  const isOpen = checkbox.checked;
  sidebar.classList.toggle('mobile-open', isOpen);
  hint.textContent = isOpen ? 'Свернуть' : 'Открыть';
}

/* ───────────────── Account UI ───────────────── */

function updateAccountButton() {
  const user = getCurrentUser();
  const name = displayName(user);
  document.getElementById('account-label').textContent = user ? name : "Войти";
  const letter = user ? (name.trim()[0] || "◉") : "◉";
  document.getElementById('account-avatar').textContent = letter;
  document.getElementById('account-btn').title = user ? `Аккаунт: ${user.email}` : "Войти или создать аккаунт";
}

function setAuthStatus(text) {
  document.getElementById('auth-status').textContent = text || "";
}

function setAuthView(view) {
  document.querySelectorAll('#auth-backdrop .auth-view').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });
  document.querySelectorAll('#auth-tabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.authView === view));
  document.getElementById('auth-tabs').classList.toggle('hidden', !['login', 'signup'].includes(view));

  const titles = {
    login: ["Вход для ликеистов", "История просмотров и рекомендации — на всех устройствах"],
    signup: ["Новый аккаунт", "Отмечайте изученное и получайте персональные подборки"],
    recover: ["Восстановление пароля", "Пришлём ссылку для сброса на вашу почту"],
    reset: ["Новый пароль", "Задайте пароль, чтобы продолжить"],
    account: ["Мой аккаунт", "Ваш прогресс в своде Ликеистики"]
  };
  const [t, sub] = titles[view] || titles.login;
  document.getElementById('auth-title').textContent = t;
  document.getElementById('auth-subtitle').textContent = sub;
  document.getElementById('reset-note').textContent = "Придумайте новый пароль для аккаунта.";
  if (view === 'account') renderAccountPanel();
  setAuthStatus("");

  const firstInput = document.querySelector(`#auth-backdrop .auth-view[data-view="${view}"] input`);
  if (firstInput && document.getElementById('auth-backdrop').classList.contains('active')) {
    setTimeout(() => firstInput.focus(), 30);
  }
}

function openAccount(view) {
  document.getElementById('auth-backdrop').classList.add('active');
  setAuthView(view || (getCurrentUser() ? 'account' : 'login'));
}

function closeAccount() {
  document.getElementById('auth-backdrop').classList.remove('active');
  setAuthStatus("");
}

function handleAuthBackdrop(e) {
  if (e.target.id === 'auth-backdrop') closeAccount();
}

function renderAccountPanel() {
  const user = getCurrentUser();
  if (!user) return;
  const name = displayName(user);
  document.getElementById('account-name').textContent = name;
  document.getElementById('account-email').textContent = user.email || "";
  document.getElementById('account-avatar-lg').textContent = name.trim()[0] || "◉";

  const done = catalogItems.filter(isItemWatched);
  const videos = done.filter(i => i.mediaType === 'video').length;
  const files = done.filter(i => i.mediaType === 'file').length;
  const topics = new Set(done.map(i => i.topic)).size;
  document.getElementById('account-stats').innerHTML = `
    <div class="stat-tile"><div class="stat-num">${videos}</div><div class="stat-label">лекций просмотрено</div></div>
    <div class="stat-tile"><div class="stat-num">${files}</div><div class="stat-label">книг и статей</div></div>
    <div class="stat-tile"><div class="stat-num">${topics}</div><div class="stat-label">${plural(topics, ["направление", "направления", "направлений"])}</div></div>
  `;
}

async function withBusy(form, fn) {
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    await fn();
  } catch (err) {
    setAuthStatus(friendlyError(err));
  } finally {
    if (btn) btn.disabled = false;
  }
}

function submitLogin(e) {
  e.preventDefault();
  const form = e.target;
  const data = new FormData(form);
  setAuthStatus("Входим...");
  withBusy(form, async () => {
    const user = await doLogin(String(data.get('email')).trim(), String(data.get('password')));
    form.reset();
    closeAccount();
    showToast(`С возвращением, ${displayName(user)}!`);
  });
}

function submitSignup(e) {
  e.preventDefault();
  const form = e.target;
  const data = new FormData(form);
  const email = String(data.get('email')).trim();
  setAuthStatus("Создаём аккаунт...");
  withBusy(form, async () => {
    const user = await doSignup(String(data.get('name')).trim(), email, String(data.get('password')));
    form.reset();
    if (user.confirmedAt) {
      closeAccount();
      showToast(`Добро пожаловать в Ликеистику, ${displayName(user)}!`);
    } else {
      setAuthStatus(`Почти готово! Мы отправили письмо на ${email} — перейдите по ссылке из него, чтобы подтвердить аккаунт.`);
    }
  });
}

function submitRecover(e) {
  e.preventDefault();
  const form = e.target;
  const email = String(new FormData(form).get('email')).trim();
  setAuthStatus("Отправляем письмо...");
  withBusy(form, async () => {
    await doRecover(email);
    setAuthStatus("Если аккаунт с таким email существует, ссылка для сброса пароля уже в пути. Проверьте почту.");
  });
}

function submitNewPassword(e) {
  e.preventDefault();
  const form = e.target;
  const password = String(new FormData(form).get('password'));
  setAuthStatus("Сохраняем...");
  withBusy(form, async () => {
    await doSetPassword(password);
    form.reset();
    closeAccount();
    showToast("Пароль сохранён. Вы вошли в аккаунт.");
  });
}

async function submitLogout() {
  await doLogout().catch(() => {});
  closeAccount();
  showToast("Вы вышли из аккаунта");
}

function showWatchedOnly() {
  closeAccount();
  showCatalog();
  state.watched = 'watched';
  syncSidebarActiveStates();
  applyFilters();
  document.getElementById('lectures-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function handleAuthCallbackResult(result) {
  if (!result) return;
  switch (result.type) {
    case 'confirmation':
      showToast("Email подтверждён — добро пожаловать в Ликеистику!");
      break;
    case 'oauth':
      showToast("Вы вошли в аккаунт");
      break;
    case 'recovery':
      openAccount('reset');
      break;
    case 'email_change':
      showToast("Email обновлён");
      break;
    case 'error':
      showToast(result.message);
      break;
  }
}

/* ───────────────── Global wiring ───────────────── */

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  closeDocModal();
  closeAccount();
});

subscribe(() => {
  updateAccountButton();
  renderProgressBlock();
  applyFilters();
  syncWatchButtons();
  if (document.getElementById('static-section').classList.contains('active')) renderRelated();
  if (document.getElementById('auth-backdrop').classList.contains('active') && getCurrentUser()) {
    const accountView = document.querySelector('#auth-backdrop .auth-view[data-view="account"]');
    if (accountView.classList.contains('active')) renderAccountPanel();
  }
});


const tabsData = {
  feedback: {
    label: "Обратная связь",
    title: "Обратная связь и предложения по каталогу",
    p1: "Присылайте ссылки на лекции, учебники и статьи, которых пока не хватает в своде Ликеистики.",
    p2: "Мы учитываем пожелания ликеистов при добавлении новых направлений и материалов."
  },
  support: {
    label: "Техподдержка",
    title: "Техподдержка",
    p1: "Сообщите, если видео недоступно, ссылка на файл не открывается или вы заметили опечатку.",
    p2: "Постараемся быстро исправить проблему."
  },
  volunteer: {
    label: "Набор в волонтёры",
    title: "Набор в волонтёры",
    p1: "Ищем тех, кто готов помогать с отбором лекций, книг и статей, оформлением конспектов и проверкой переводов.",
    p2: "Напишите, какие направления вам интересны и сколько времени готовы уделять."
  },
  ads: {
    label: "Рекламодателям",
    title: "Рекламодателям и партнёрам",
    p1: "Предлагаем аккуратные форматы поддержки проекта для вузов, издательств и образовательных инициатив.",
    p2: "Без агрессивных всплывающих баннеров, мешающих просмотру и чтению."
  }
};

let currentTabKey = "feedback";

function setTab(key) {
  currentTabKey = key;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === key));
  const d = tabsData[key];
  document.getElementById('tab-copy').innerHTML = `<h4>${d.title}</h4><p>${d.p1}</p><p>${d.p2}</p>`;
}

function jumpToTab(key) {
  setTab(key);
  document.getElementById('footer-hub').scrollIntoView({ behavior: 'smooth' });
}

async function submitForm(e) {
  e.preventDefault();
  const form = document.getElementById('hub-form');
  const statusEl = document.getElementById('hub-status');
  const submitBtn = document.getElementById('hub-submit-btn');

  const nameVal = document.getElementById('hub-name').value.trim();
  const contactVal = document.getElementById('hub-contact').value.trim();
  const messageVal = document.getElementById('hub-message').value.trim();
  const sectionLabel = tabsData[currentTabKey]?.label || currentTabKey;

  submitBtn.disabled = true;
  statusEl.textContent = "Отправка сообщения...";

  try {
    const response = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        section: sectionLabel,
        name: nameVal,
        contact: contactVal,
        message: messageVal
      })
    });

    if (response.ok) {
      statusEl.textContent = "Письмо отправлено! Спасибо за обращение в Ликеистику.";
      form.reset();
    } else {
      const data = await response.json().catch(() => null);
      statusEl.textContent = data?.error || "Не удалось отправить сообщение. Попробуйте ещё раз.";
    }
  } catch (err) {
    statusEl.textContent = "Ошибка сети при отправке. Проверьте подключение к интернету.";
  } finally {
    submitBtn.disabled = false;
  }
}

Object.assign(window, {
  showCatalog, jumpToTab, setTab, submitForm, clearAllFilters, toggleDirectionsExpand,
  toggleMobileFilters,
  switchMediaTab, applyFilters, openDocModal, closeDocModal, handleBackdropClick,
  openFloating, closeFloating, goStaticFromFloating, openStatic,
  toggleWatchedById, toggleWatchedActive,
  openAccount, closeAccount, handleAuthBackdrop, setAuthView,
  submitLogin, submitSignup, submitRecover, submitNewPassword, submitLogout, showWatchedOnly,
});

renderSidebarControls();
applyFilters();
setTab('feedback');
updateAccountButton();
loadLecturesFromSheet();
initAccount()
  .then(handleAuthCallbackResult)
  .catch((err) => console.warn("Аккаунты недоступны", err))
  .finally(updateAccountButton);
