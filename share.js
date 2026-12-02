/* Drillion sharing: export/import topic files, publish to a GitHub repo, load shared topics. */
(function (root) {
  const FORMAT = 'drillion-topic';
  const KEY = 'drillion.github';

  /* ---------- helpers ---------- */
  const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'topic';

  function b64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function unb64(s) {
    const bin = atob(String(s).replace(/\s/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  /* ---------- config ---------- */
  function guessRepo() {
    // https://owner.github.io/repo/  ->  owner/repo
    const m = /^([^.]+)\.github\.io$/i.exec(location.hostname || '');
    const seg = (location.pathname || '').split('/').filter(Boolean)[0];
    return m && seg && !/\.html?$/i.test(seg) ? m[1] + '/' + seg : '';
  }
  function getConfig() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { /* ignore */ }
    return { repo: c.repo || guessRepo(), branch: c.branch || '', token: c.token || '', dir: c.dir || 'topics' };
  }
  function setConfig(c) {
    try { localStorage.setItem(KEY, JSON.stringify({ repo: c.repo.trim(), branch: (c.branch || '').trim(), token: (c.token || '').trim(), dir: (c.dir || 'topics').replace(/^\/+|\/+$/g, '') })); return true; } catch (e) { return false; }
  }
  function clearToken() { const c = getConfig(); c.token = ''; setConfig(c); }

  /* ---------- topic <-> file ---------- */
  function toFile(topic) {
    return {
      format: FORMAT, version: 1,
      id: topic.id, name: topic.name, emoji: topic.emoji, blurb: topic.blurb || '',
      prompts: topic.prompts.map((p) => ({
        text: p.text, source: p.source || '',
        entries: p.entries.map((e) => ({ name: e.name, aliases: e.aliases || [], tier: e.tier })),
      })),
    };
  }
  /** Validate untrusted JSON and return a clean topic, or throw. */
  function fromFile(obj) {
    if (!obj || obj.format !== FORMAT || !Array.isArray(obj.prompts)) throw new Error('This is not a Drillion topic file.');
    const TIERS = ['plankton', 'clever', 'schooler', 'rare', 'deep', 'krill'];
    const clip = (s, n) => String(s == null ? '' : s).slice(0, n);
    const prompts = obj.prompts.slice(0, 40).map((p) => ({
      text: clip(p.text, 120), source: clip(p.source, 160),
      entries: (Array.isArray(p.entries) ? p.entries : []).slice(0, 2000).map((e) => ({
        name: clip(e.name, 120),
        aliases: (Array.isArray(e.aliases) ? e.aliases : []).slice(0, 12).map((a) => clip(a, 120)),
        tier: TIERS.includes(e.tier) ? e.tier : 'schooler',
      })).filter((e) => e.name),
    })).filter((p) => p.text && p.entries.length >= 5);
    if (!prompts.length) throw new Error('No playable prompts in that file.');
    return { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: clip(obj.name || 'Imported topic', 60), emoji: clip(obj.emoji || '🐚', 8), blurb: clip(obj.blurb || prompts.length + ' prompts', 120), prompts };
  }

  /* ---------- export (device) ---------- */
  function download(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportTopic(topic) { download(slug(topic.name) + '.drillion.json', JSON.stringify(toFile(topic), null, 1)); }
  function exportAll(topics) {
    download('drillion-topics.json', JSON.stringify({ format: FORMAT + '-bundle', version: 1, topics: topics.map(toFile) }, null, 1));
  }
  /** Parse a file's text; supports a single topic or a bundle. Returns an array of clean topics. */
  function parseImport(text) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('That file is not valid JSON.'); }
    if (o && o.format === FORMAT + '-bundle' && Array.isArray(o.topics)) return o.topics.map(fromFile);
    return [fromFile(o)];
  }

  /* ---------- GitHub ---------- */
  async function gh(cfg, method, path, body) {
    const res = await fetch('https://api.github.com/repos/' + cfg.repo + '/contents/' + path + (method === 'GET' && cfg.branch ? '?ref=' + encodeURIComponent(cfg.branch) : ''), {
      method,
      headers: Object.assign({ Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, cfg.token ? { Authorization: 'Bearer ' + cfg.token } : {}, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404 && method === 'GET') return null;
    if (!res.ok) {
      let msg = ''; try { msg = (await res.json()).message; } catch (e) { /* ignore */ }
      if (res.status === 401) throw new Error('GitHub rejected the token. Check it has not expired.');
      if (res.status === 403 || res.status === 404) throw new Error('GitHub refused the write (' + (msg || res.status) + '). The token needs "Contents: Read and write" on ' + cfg.repo + '.');
      throw new Error('GitHub error ' + res.status + (msg ? ': ' + msg : ''));
    }
    return res.json();
  }
  async function putFile(cfg, path, text, message) {
    const existing = await gh(cfg, 'GET', path);
    const body = { message, content: b64(text) };
    if (existing && existing.sha) body.sha = existing.sha;
    if (cfg.branch) body.branch = cfg.branch;
    return gh(cfg, 'PUT', path, body);
  }

  /** Commit topics/<slug>.json and refresh topics/index.json. Returns the file path. */
  async function publish(topic, onStatus) {
    const cfg = getConfig();
    if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo)) throw new Error('Set the repository as owner/name first.');
    if (!cfg.token) throw new Error('Add a GitHub token first.');
    const name = slug(topic.name) + '.json';
    const path = cfg.dir + '/' + name;
    onStatus && onStatus('Committing ' + path + '...');
    await putFile(cfg, path, JSON.stringify(toFile(topic)), 'Add topic: ' + topic.name);
    onStatus && onStatus('Updating the topic index...');
    const idxPath = cfg.dir + '/index.json';
    const cur = await gh(cfg, 'GET', idxPath);
    let idx = { topics: [] };
    try { if (cur && cur.content) idx = JSON.parse(unb64(cur.content)); } catch (e) { /* rebuild */ }
    idx.topics = (idx.topics || []).filter((t) => t.file !== name);
    idx.topics.push({ file: name, name: topic.name, emoji: topic.emoji, prompts: topic.prompts.length, updated: new Date().toISOString().slice(0, 10) });
    idx.topics.sort((a, b) => a.name.localeCompare(b.name));
    await putFile(cfg, idxPath, JSON.stringify(idx, null, 1), 'Update topic index');
    return path;
  }

  /** Remove a published topic from the repo and the index. */
  async function unpublish(topic) {
    const cfg = getConfig();
    if (!cfg.token) throw new Error('Add a GitHub token first.');
    const name = slug(topic.name) + '.json';
    const f = await gh(cfg, 'GET', cfg.dir + '/' + name);
    if (f && f.sha) await gh(cfg, 'DELETE', cfg.dir + '/' + name, Object.assign({ message: 'Remove topic: ' + topic.name, sha: f.sha }, cfg.branch ? { branch: cfg.branch } : {}));
    const cur = await gh(cfg, 'GET', cfg.dir + '/index.json');
    if (cur && cur.content) {
      const idx = JSON.parse(unb64(cur.content));
      idx.topics = (idx.topics || []).filter((t) => t.file !== name);
      await putFile(cfg, cfg.dir + '/index.json', JSON.stringify(idx, null, 1), 'Update topic index');
    }
  }

  /* ---------- load shared topics (read-only, no token needed) ---------- */
  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }
  /** Same-site topics/ folder first (GitHub Pages); falls back to the repo through raw.githubusercontent.com. */
  async function loadShared() {
    const cfg = getConfig();
    const bases = [cfg.dir + '/'];
    if (/^[\w.-]+\/[\w.-]+$/.test(cfg.repo)) bases.push('https://raw.githubusercontent.com/' + cfg.repo + '/' + (cfg.branch || 'main') + '/' + cfg.dir + '/');
    for (const base of bases) {
      if (!/^https?:/i.test(base) && location.protocol === 'file:') continue;
      try {
        const idx = await getJSON(base + 'index.json');
        const out = [];
        for (const t of (idx.topics || []).slice(0, 60)) {
          try { const topic = fromFile(await getJSON(base + encodeURIComponent(t.file))); topic.id = 'shared:' + t.file; topic.shared = true; out.push(topic); } catch (e) { /* skip bad file */ }
        }
        return out;
      } catch (e) { /* try next base */ }
    }
    return [];
  }

  const api = { slug, getConfig, setConfig, clearToken, toFile, fromFile, exportTopic, exportAll, parseImport, publish, unpublish, loadShared, guessRepo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SHARE = api;
})(typeof window !== 'undefined' ? window : globalThis);
