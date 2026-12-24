// Recommendations and "new arrivals" — computed in the browser from the catalog
// (Google Sheet) and the user's viewing history.

export const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const levelIdx = (code) => Math.max(0, LEVEL_ORDER.indexOf(code));

/**
 * Newest items first. Uses the optional "added" date from the sheet when
 * present, otherwise sheet order (rows added later are at the bottom).
 */
export function sortByNewest(items) {
  return [...items].sort((a, b) => {
    if (a.addedAt && b.addedAt && a.addedAt !== b.addedAt) return b.addedAt - a.addedAt;
    if (a.addedAt && !b.addedAt) return -1;
    if (!a.addedAt && b.addedAt) return 1;
    return b.order - a.order;
  });
}

/** Set of item ids considered "new" — the latest N of each media type. */
export function computeNewIds(items, perType = 8) {
  const ids = new Set();
  for (const type of ["video", "file"]) {
    sortByNewest(items.filter((i) => i.mediaType === type))
      .slice(0, perType)
      .forEach((i) => ids.add(i.id));
  }
  return ids;
}

function buildProfile(watchedItems) {
  const topics = new Map();
  const unis = new Map();
  const voices = new Map();
  const topicLevel = new Map(); // highest level reached per topic
  let levelSum = 0;

  for (const item of watchedItems) {
    topics.set(item.topic, (topics.get(item.topic) || 0) + 1);
    unis.set(item.uni, (unis.get(item.uni) || 0) + 1);
    voices.set(item.voice, (voices.get(item.voice) || 0) + 1);
    topicLevel.set(item.topic, Math.max(topicLevel.get(item.topic) ?? 0, levelIdx(item.level)));
    levelSum += levelIdx(item.level);
  }

  const total = watchedItems.length || 1;
  const maxTopic = Math.max(1, ...topics.values());
  return {
    total: watchedItems.length,
    topics,
    unis,
    voices,
    topicLevel,
    avgLevel: Math.round(levelSum / total),
    maxTopic,
  };
}

function levelFit(diff) {
  if (diff === 1) return 1.3; // следующий шаг
  if (diff === 0) return 1;
  if (diff === -1) return 0.45;
  if (diff === 2) return 0.35;
  return 0.05;
}

/**
 * Personal recommendations.
 * @param {Array} catalog all items
 * @param {(item) => boolean} isWatched
 * @param {{ mediaType?: string, limit?: number, newIds?: Set<string>, exclude?: Set<string> }} opts
 * @returns {{ personal: boolean, items: Array<{ item, reason: string }> }}
 */
export function recommend(catalog, isWatched, opts = {}) {
  const { mediaType, limit = 10, newIds = new Set(), exclude = new Set() } = opts;
  const watchedItems = catalog.filter(isWatched);
  const pool = catalog.filter(
    (i) => !isWatched(i) && !exclude.has(i.id) && (!mediaType || i.mediaType === mediaType),
  );

  if (!watchedItems.length) {
    return { personal: false, items: starterPicks(pool, limit, newIds) };
  }

  const p = buildProfile(watchedItems);
  const scored = pool.map((item) => {
    const topicHits = p.topics.get(item.topic) || 0;
    const baseLevel = p.topicLevel.has(item.topic) ? p.topicLevel.get(item.topic) : p.avgLevel;
    const diff = levelIdx(item.level) - baseLevel;

    let score = 0;
    score += (topicHits / p.maxTopic) * 3;
    score += Math.min(1, (p.unis.get(item.uni) || 0) / 2) * 0.8;
    score += Math.min(1, (p.voices.get(item.voice) || 0) / p.total) * 0.4;
    score += levelFit(diff) * (topicHits ? 1.4 : 0.6);
    if (newIds.has(item.id)) score += 0.5;

    let reason;
    if (topicHits && diff === 1) reason = `Следующий шаг: ${item.level} по «${item.topic}»`;
    else if (topicHits) reason = `Вы изучали «${item.topic}»`;
    else if (p.unis.has(item.uni)) reason = `Ещё от ${item.uni}`;
    else if (newIds.has(item.id)) reason = "Новинка в своде";
    else reason = `Расширить кругозор: ${item.topic}`;

    return { item, score, reason };
  });

  scored.sort((a, b) => b.score - a.score);

  // Diversity: at most 3 picks per topic before filling the rest.
  const perTopic = new Map();
  const picked = [];
  const rest = [];
  for (const s of scored) {
    const n = perTopic.get(s.item.topic) || 0;
    if (n < 3) {
      picked.push(s);
      perTopic.set(s.item.topic, n + 1);
    } else rest.push(s);
    if (picked.length >= limit) break;
  }
  const items = [...picked, ...rest].slice(0, limit).map(({ item, reason }) => ({ item, reason }));
  return { personal: true, items };
}

/** Cold start: beginner-friendly items, one per topic, newest first. */
function starterPicks(pool, limit, newIds) {
  const ordered = sortByNewest(pool).sort((a, b) => levelIdx(a.level) - levelIdx(b.level));
  const seen = new Set();
  const out = [];
  for (const item of ordered) {
    if (seen.has(item.topic)) continue;
    seen.add(item.topic);
    out.push({
      item,
      reason: levelIdx(item.level) <= 1 ? `С нуля: ${item.topic}` : newIds.has(item.id) ? "Новинка в своде" : item.topic,
    });
    if (out.length >= limit) break;
  }
  if (out.length < limit) {
    for (const item of ordered) {
      if (out.some((o) => o.item === item)) continue;
      out.push({ item, reason: item.topic });
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** "Смотреть дальше" on the lecture page: same topic first, then personal picks. */
export function relatedTo(current, catalog, isWatched, limit = 4) {
  const sameType = catalog.filter((x) => x.mediaType === current.mediaType && x.id !== current.id);
  const cur = levelIdx(current.level);
  const rank = (x) =>
    (x.topic === current.topic ? 10 : 0) +
    (isWatched(x) ? -6 : 0) +
    (levelIdx(x.level) - cur === 1 ? 2 : levelIdx(x.level) === cur ? 1.5 : 0) +
    (x.uni === current.uni ? 1 : 0);
  return sameType.sort((a, b) => rank(b) - rank(a)).slice(0, limit);
}
