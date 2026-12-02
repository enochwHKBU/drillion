/* Drillion engine: tiers, answer matching, scoring. Works in browser and Node. */
(function (root) {
  const TIERS = [
    { id: 'plankton', name: 'Plankton', pts: 10, blurb: 'Everyone says this one.' },
    { id: 'clever', name: 'Too Clever', pts: 15, blurb: 'The "obscure" pick everyone makes.' },
    { id: 'schooler', name: 'Schooler', pts: 30, blurb: 'Solid, beyond the obvious.' },
    { id: 'rare', name: 'Rare', pts: 60, blurb: 'Uncommon but recognizable.' },
    { id: 'deep', name: 'Deep Cut', pts: 85, blurb: 'Specialist knowledge.' },
    { id: 'krill', name: 'One in a Drillion', pts: 100, blurb: 'The gem of the trench.' },
  ];
  const TIER_BY_ID = Object.fromEntries(TIERS.map((t) => [t.id, t]));
  const MAX_PER_PROMPT = 100;
  const METERS_PER_POINT = 10;

  function normalize(s) {
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(the|a|an) /, '');
  }

  // light singularization so "octopuses"/"octopus" and "whales"/"whale" match
  function stem(s) {
    return s.split(' ').map((w) => {
      if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
      if (w.length > 4 && /(sses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
      if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
      return w;
    }).join(' ');
  }

  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      let cur = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  /** entries: [{name, aliases?:[], tier:'plankton'|...}] */
  function buildPrompt(text, entries, meta) {
    const keys = []; // {key, stemmed, entry}
    const exact = new Map();
    entries.forEach((e) => {
      [e.name].concat(e.aliases || []).forEach((n) => {
        const k = normalize(n);
        if (!k) return;
        const st = stem(k);
        if (!exact.has(k)) exact.set(k, e);
        if (!exact.has(st)) exact.set(st, e);
        keys.push({ key: st, entry: e });
      });
    });
    return Object.assign({ text, entries, exact, keys }, meta || {});
  }

  /** returns {status:'hit'|'fuzzy'|'miss'|'empty', entry?, tier?, pts?} */
  function judge(prompt, raw) {
    const k = normalize(raw);
    if (!k) return { status: 'empty' };
    const st = stem(k);
    let e = prompt.exact.get(k) || prompt.exact.get(st);
    if (e) return hit('hit', e);
    const max = st.length <= 4 ? 0 : st.length <= 9 ? 1 : 2;
    if (max === 0) return { status: 'miss' };
    let best = max + 1, cand = null, tie = false;
    for (const c of prompt.keys) {
      const d = lev(st, c.key, max);
      if (d < best) { best = d; cand = c.entry; tie = false; }
      else if (d === best && c.entry !== cand) tie = true;
    }
    if (cand && best <= max && !tie) return hit('fuzzy', cand);
    return { status: 'miss' };
  }
  function hit(status, entry) {
    const t = TIER_BY_ID[entry.tier] || TIERS[0];
    return { status, entry, tier: t, pts: t.pts };
  }

  /** Reveal list sorted rarest-first */
  function ranked(prompt) {
    const order = TIERS.map((t) => t.id);
    return prompt.entries.slice().sort((a, b) => order.indexOf(b.tier) - order.indexOf(a.tier));
  }

  /** One-shot rarity from a popularity score (higher = more familiar). */
  function assignTiers(items) {
    // items: [{name, aliases, pop}] -> sets .tier
    const sorted = items.slice().sort((a, b) => b.pop - a.pop);
    const n = sorted.length;
    sorted.forEach((it, i) => {
      const p = n === 1 ? 0.5 : i / (n - 1); // 0 = most familiar
      it.tier = p < 0.08 ? 'plankton' : p < 0.16 ? 'clever' : p < 0.42 ? 'schooler' : p < 0.78 ? 'rare' : 'deep';
    });
    // gem: a handful of the least-familiar entries that still have some footprint
    const gemCount = Math.max(1, Math.round(n * 0.02));
    const pool = sorted.filter((x) => x.pop > 0).slice(-Math.max(gemCount * 3, 3));
    pool.slice(0, gemCount).forEach((x) => (x.tier = 'krill'));
    if (!sorted.some((x) => x.tier === 'krill') && n) sorted[n - 1].tier = 'krill';
    return items;
  }

  function depthFor(points) { return points * METERS_PER_POINT; }

  const api = { TIERS, TIER_BY_ID, MAX_PER_PROMPT, METERS_PER_POINT, normalize, stem, lev,
    buildPrompt, judge, ranked, assignTiers, depthFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KR = api;
})(typeof window !== 'undefined' ? window : globalThis);
