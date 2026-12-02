/* Topic generator: user topic -> Wikipedia categories -> answers ranked by pageviews -> prompts. */
(function (root) {
  const KR = root.KR || require('./engine.js');
  const API = 'https://en.wikipedia.org/w/api.php';

  async function wiki(params) {
    const qs = new URLSearchParams(Object.assign({ format: 'json', origin: '*' }, params));
    const res = await fetch(API + '?' + qs.toString());
    if (!res.ok) throw new Error('Wikipedia request failed (' + res.status + ')');
    return res.json();
  }

  const BAD_CAT = /(wikipedia|articles|stubs?|redirects|templates|wikiproject|infobox|lists? of|navigational|disambiguation|maintenance|commons|userbox|user |wikipedians|by country|by year|by century|by nationality|by decade|^category:\s*\d)/i;
  const BAD_PAGE = /^(list of|lists of|category:|outline of|index of|timeline of|template:|portal:|family tree of|history of|glossary of|comparison of|timeline|index)|\b(in popular culture|terminology|brining|knife|press|museum|festival)$/i;

  /** Find candidate categories for a topic string. */
  async function findCategories(topic, max) {
    const d = await wiki({ action: 'query', list: 'search', srsearch: topic, srnamespace: 14, srlimit: 20 });
    const hits = (d.query && d.query.search) || [];
    // try the topic itself as a category title first (plural/singular, capitalised)
    const cap = topic.trim().replace(/\s+/g, ' ');
    const guesses = [cap, cap + 's', cap.replace(/s$/i, '')].map((g) => 'Category:' + g.charAt(0).toUpperCase() + g.slice(1));
    const pages = Array.from(new Set(guesses.concat(hits.map((h) => h.title)))).filter((t) => !BAD_CAT.test(t));
    const topicWords = KR.normalize(topic).split(' ').filter(Boolean).map(KR.stem);
    const rel = (title) => {
      const tw = KR.normalize(title.replace(/^Category:/i, '')).split(' ').map(KR.stem);
      const hit = topicWords.filter((w) => tw.includes(w)).length / (topicWords.length || 1);
      const extra = Math.max(0, tw.length - topicWords.length);
      return hit * 10 - extra * 1.5 - (/ (originating|in|of|by|from)\b/i.test(title) ? 3 : 0);
    };
    // check sizes
    if (!pages.length) return [];
    const info = await wiki({ action: 'query', prop: 'categoryinfo', titles: pages.slice(0, 20).join('|') });
    const out = [];
    const byId = (info.query && info.query.pages) || {};
    Object.values(byId).forEach((p) => {
      const ci = p.categoryinfo;
      if (ci && (ci.pages >= 12 || (ci.subcats >= 3 && ci.pages + ci.subcats * 5 >= 25))) out.push({ title: p.title, pages: ci.pages, subcats: ci.subcats || 0 });
    });
    // most relevant (closest to the topic words) first, then bigger
    const size = (c) => c.pages + c.subcats * 10;
    out.sort((a, b) => (rel(b.title) - rel(a.title)) || (size(b) - size(a)));
    return out.slice(0, max || 4);
  }

  async function rawMembers(cat, type, cap) {
    const out = [];
    let cont = {};
    while (out.length < cap) {
      const d = await wiki(Object.assign({ action: 'query', list: 'categorymembers', cmtitle: cat, cmtype: type, cmlimit: 500 }, cont));
      ((d.query && d.query.categorymembers) || []).forEach((m) => out.push(m.title));
      if (d.continue) cont = d.continue; else break;
    }
    return out;
  }

  const STOPW = new Set(['list', 'of', 'by', 'the', 'and', 'in', 'a', 'an', 'for', 'type', 'kind', 'common', 'named']);

  /** Links of a "List of ..." article, kept only if the linked page sits in a category that mentions the list's subject. */
  async function listMembers(listTitle, limit) {
    const subject = KR.normalize(listTitle.replace(/^List of /i, '')).split(' ').filter((w) => w && !STOPW.has(w)).map(KR.stem);
    const links = [];
    let cont = {};
    for (let g = 0; g < 4; g++) {
      const d = await wiki(Object.assign({ action: 'query', prop: 'links', titles: listTitle, pllimit: 500, plnamespace: 0, redirects: 1 }, cont));
      Object.values((d.query && d.query.pages) || {}).forEach((p) => (p.links || []).forEach((l) => links.push(l.title)));
      if (d.continue) cont = d.continue; else break;
    }
    const uniq = Array.from(new Set(links)).filter((t) => !BAD_PAGE.test(t)).slice(0, 700);
    const ok = [];
    for (let i = 0; i < uniq.length; i += 50) {
      const batch = uniq.slice(i, i + 50);
      let c2 = {};
      const cats = {};
      for (let g = 0; g < 8; g++) {
        const d = await wiki(Object.assign({ action: 'query', prop: 'categories', cllimit: 500, clshow: '!hidden', titles: batch.join('|') }, c2));
        Object.values((d.query && d.query.pages) || {}).forEach((p) => {
          (cats[p.title] = cats[p.title] || []).push(...(p.categories || []).map((c) => c.title));
        });
        if (d.continue) c2 = d.continue; else break;
      }
      batch.forEach((t) => {
        const hit = (cats[t] || []).some((ct) => {
          const stems = KR.normalize(ct.replace(/^Category:/i, '')).split(' ').map(KR.stem);
          return subject.some((s) => s.length > 3 && stems.includes(s));
        });
        if (hit) ok.push(t);
      });
    }
    return ok.slice(0, limit || 400);
  }

  /** Find "List of <topic>" articles. */
  async function findLists(topic) {
    const d = await wiki({ action: 'query', list: 'search', srsearch: 'intitle:"list of" ' + topic, srnamespace: 0, srlimit: 8 });
    const tw = KR.normalize(topic).split(' ').filter(Boolean).map(KR.stem);
    return ((d.query && d.query.search) || []).map((h) => h.title).filter((t) => /^List of /i.test(t)).filter((t) => {
      const lw = KR.normalize(t).split(' ').map(KR.stem);
      return tw.every((w) => lw.includes(w)) && !/\b(by country|by year|in popular culture|fictional)\b/i.test(t);
    }).slice(0, 2);
  }

  /** Pages of a category; if it is mostly sub-categories, also dip one level into them. */
  async function members(cat, limit) {
    limit = limit || 400;
    if (/^List of /i.test(cat)) return listMembers(cat, limit);
    const topicName = cat.replace(/^Category:/i, '');
    const key = KR.normalize(topicName).split(' ').map(KR.stem).join(' ');
    const SUB_BAD = /(wikipedia|articles|stubs?|redirects|templates|wikiproject|infobox|navigational|disambiguation|maintenance|commons|userbox|wikipedians|\bdishes\b|\bsandwiches\b|\bmuseums?\b|\bcompanies\b|\bmedia\b|\bin popular culture\b)/i;
    let names = (await rawMembers(cat, 'page', limit)).filter((t) => !BAD_PAGE.test(t));
    if (names.length < 60) {
      // Dip into sub-categories (e.g. "Cheeses by country" -> "French cheeses"), at most two levels.
      let subs = (await rawMembers(cat, 'subcat', 60)).filter((t) => !SUB_BAD.test(t));
      const expanded = [];
      for (const s of subs.slice(0, 6)) {
        if (/\bby\b/i.test(s)) {
          const inner = (await rawMembers(s, 'subcat', 50).catch(() => [])).filter((t) => !SUB_BAD.test(t));
          expanded.push(...inner);
        } else expanded.push(s);
      }
      const targets = Array.from(new Set(expanded)).slice(0, 24);
      const lists = await Promise.all(targets.map((s) => rawMembers(s, 'page', 60).catch(() => [])));
      lists.forEach((l) => l.forEach((t) => { if (!BAD_PAGE.test(t)) names.push(t); }));
    }
    return Array.from(new Set(names))
      .filter((t) => KR.normalize(t).split(' ').map(KR.stem).join(' ') !== key && KR.normalize(t) !== KR.normalize(topicName))
      .slice(0, limit);
  }

  async function pageviews(titles) {
    const pop = {};
    for (let i = 0; i < titles.length; i += 50) {
      const batch = titles.slice(i, i + 50);
      let cont = {};
      for (let guard = 0; guard < 12; guard++) {
        const d = await wiki(Object.assign({ action: 'query', prop: 'pageviews', pvipdays: 60, titles: batch.join('|'), redirects: 1 }, cont));
        const q = (d.query && d.query.pages) || {};
        Object.values(q).forEach((p) => {
          if (!p.pageviews) return;
          const sum = Object.values(p.pageviews).reduce((s, v) => s + (v || 0), 0);
          pop[p.title] = (pop[p.title] || 0) + sum;
        });
        // map normalized/redirected titles back to the originals
        const map = {};
        ((d.query && d.query.normalized) || []).forEach((n) => (map[n.to] = n.from));
        ((d.query && d.query.redirects) || []).forEach((r) => (map[r.to] = map[r.from] || r.from));
        Object.keys(map).forEach((to) => { if (pop[to] != null) pop[map[to]] = pop[to]; });
        if (d.continue) cont = d.continue; else break;
      }
    }
    return pop;
  }

  async function redirects(titles) {
    const al = {};
    for (let i = 0; i < titles.length; i += 50) {
      const batch = titles.slice(i, i + 50);
      try {
        const d = await wiki({ action: 'query', prop: 'redirects', rdlimit: 500, rdnamespace: 0, titles: batch.join('|') });
        Object.values((d.query && d.query.pages) || {}).forEach((p) => {
          al[p.title] = (p.redirects || []).map((r) => r.title).filter((t) => t.length < 40).slice(0, 8);
        });
      } catch (e) { /* aliases are a bonus */ }
    }
    return al;
  }

  function cleanName(title) {
    return title.replace(/\s*\([^)]*\)\s*$/, '').trim();
  }

  function singular(word) {
    const w = word;
    if (/ies$/i.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/(sses|xes|zes|ches|shes)$/i.test(w)) return w.slice(0, -2);
    if (/men$/i.test(w)) return w.slice(0, -3) + 'man';
    if (/s$/i.test(w) && !/(ss|us|is)$/i.test(w)) return w.slice(0, -1);
    return w;
  }
  const PREP = /\b(of|in|by|from|that|about|set|based|for|on|at|with|featuring|directed|written|produced|named|located|used|during|originating|born|founded|established|known|found|native|endemic|released|published|using|having|who|which|where)\b/i;

  function article(w) { return /^[aeiou]/i.test(w) ? 'an' : 'a'; }

  /** "Category:Cephalopods" -> "Name a cephalopod" */
  function promptTextFor(catTitle) {
    let t = catTitle.replace(/^Category:/i, '').replace(/^lists? of\s+/i, '').trim();
    const m = t.match(PREP);
    let head = t, tail = '';
    if (m) { head = t.slice(0, m.index).trim(); tail = ' ' + t.slice(m.index); }
    if (!head) { head = t; tail = ''; }
    const words = head.split(' ');
    words[words.length - 1] = singular(words[words.length - 1]);
    head = words.join(' ');
    head = head.charAt(0).toLowerCase() + head.slice(1);
    // keep proper-noun-ish tails as-is
    return 'Name ' + article(head) + ' ' + head + tail;
  }

  function letterVariants(entries, baseText) {
    const out = [];
    const counts = {};
    entries.forEach((e) => {
      const c = KR.normalize(e.name).charAt(0).toUpperCase();
      if (/[A-Z]/.test(c)) counts[c] = (counts[c] || 0) + 1;
    });
    const letters = Object.keys(counts).filter((c) => counts[c] >= 8);
    letters.sort((a, b) => counts[b] - counts[a]);
    letters.slice(0, 2).forEach((L) => {
      const sub = entries.filter((e) => KR.normalize(e.name).charAt(0).toUpperCase() === L);
      out.push({ text: baseText + ' starting with ' + L, entries: sub, letter: L });
    });
    return out;
  }

  /** Build entries from a category title. */
  async function entriesFromCategory(cat, onStatus) {
    onStatus && onStatus('Collecting answers from ' + cat.replace('Category:', '') + '...');
    const titles = await members(cat, 400);
    if (titles.length < 12) return [];
    onStatus && onStatus('Measuring how familiar ' + titles.length + ' answers are...');
    const [pop, al] = await Promise.all([pageviews(titles), redirects(titles)]);
    const items = titles.map((t) => {
      const nm = cleanName(t);
      const aliases = [t].concat(al[t] || []).filter((a) => KR.normalize(a) !== KR.normalize(nm));
      return { name: nm, aliases, pop: pop[t] || 0 };
    });
    // de-dupe on normalized name (keep the most-viewed)
    const seen = new Map();
    items.forEach((it) => {
      const k = KR.normalize(it.name);
      if (!seen.has(k) || seen.get(k).pop < it.pop) seen.set(k, it);
    });
    const uniq = Array.from(seen.values());
    KR.assignTiers(uniq);
    return uniq;
  }

  /**
   * Generate up to `count` prompts for a topic string.
   * Returns {prompts:[{text, entries, source}], categories:[...]}
   */
  async function generate(topic, count, onStatus) {
    count = count || 5;
    onStatus && onStatus('Searching the reef for "' + topic + '"...');
    const [catHits, listHits] = await Promise.all([
      findCategories(topic, Math.max(3, Math.ceil(count / 2) + 1)),
      findLists(topic).catch(() => []),
    ]);
    // curated "List of ..." articles are usually cleaner than raw categories, so try them first
    const cats = listHits.map((t) => ({ title: t, pages: 0, subcats: 0 })).concat(catHits);
    if (!cats.length) throw new Error('No good source found for "' + topic + '". Try a broader topic, or paste your own list.');
    const prompts = [];
    const extras = [];
    for (const c of cats) {
      if (prompts.length >= count) break;
      let entries;
      try { entries = await entriesFromCategory(c.title, onStatus); } catch (e) { continue; }
      if (entries.length < 12) continue;
      const text = promptTextFor(c.title);
      if (prompts.some((p) => p.text === text)) continue;
      prompts.push({ text, entries, source: c.title });
      for (const v of letterVariants(entries, text)) {
        const sub = v.entries.map((e) => ({ name: e.name, aliases: e.aliases, pop: e.pop }));
        KR.assignTiers(sub);
        extras.push({ text: v.text, entries: sub, source: c.title + ' (letter ' + v.letter + ')' });
      }
    }
    // distinct categories first, then "starting with X" variants to fill the dive
    for (const x of extras) { if (prompts.length >= count) break; prompts.push(x); }
    if (!prompts.length) throw new Error('Found categories but they were too small to play. Try another topic.');
    return { prompts: prompts.slice(0, count), categories: cats };
  }

  /** Manual list: lines ordered most-familiar -> least-familiar, or "name | alias | alias". */
  function fromManualList(promptText, rawLines) {
    const lines = rawLines.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const total = lines.length;
    const items = lines.map((l, i) => {
      const parts = l.split('|').map((x) => x.trim()).filter(Boolean);
      return { name: parts[0], aliases: parts.slice(1), pop: total - i };
    });
    KR.assignTiers(items);
    return { text: promptText, entries: items, source: 'your list' };
  }

  const api = { generate, findCategories, entriesFromCategory, promptTextFor, fromManualList, cleanName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TOPICS = api;
})(typeof window !== 'undefined' ? window : globalThis);
