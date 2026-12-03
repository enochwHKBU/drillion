/* Drillion app shell: storage, routing, home, topic builder, guide. Game lives in game.js */
(function () {
  const A = (window.A = {});
  const $ = (s, r) => (r || document).querySelector(s);
  A.$ = $;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.esc = esc;
  const app = $('#app');
  A.app = app;

  /* ---------- storage ---------- */
  const store = {
    // Reads fall back to the pre-rebrand "reefdive." keys so saved topics and best depth carry over.
    get(k, d) {
      try {
        const v = localStorage.getItem('drillion.' + k) || localStorage.getItem('reefdive.' + k);
        return v ? JSON.parse(v) : d;
      } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem('drillion.' + k, JSON.stringify(v)); } catch (e) { toast('Could not save (storage full?)'); } },
  };
  A.store = store;
  A.topics = () => store.get('topics', []);
  A.saveTopics = (t) => store.set('topics', t);
  A.best = () => store.get('best', 0);
  function paintBest() { $('#bestVal').textContent = A.best().toLocaleString(); }
  A.paintBest = paintBest;

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  A.toast = toast;

  /* ---------- built-in packs -> runtime shape ---------- */
  function builtinPacks() {
    return PACKS.PACKS.map((p) => ({
      id: p.id, emoji: p.emoji, name: p.name, blurb: p.blurb, builtin: true,
      prompts: p.prompts.map((pr) => TOPICS.fromManualList(pr.text, pr.list)),
    }));
  }
  // Topics published to the GitHub repo (read-only here). Loaded once per page, never blocks first paint.
  A.shared = [];
  A.loadShared = function () {
    if (!window.SHARE) return Promise.resolve();
    return SHARE.loadShared().then((list) => {
      const mineNames = new Set(A.topics().map((t) => t.name.toLowerCase()));
      A.shared = list.filter((t) => !mineNames.has(t.name.toLowerCase()));
      if (A.current === 'home') A.views.home();
    }).catch(() => {});
  };
  A.allPacks = () => builtinPacks().concat(A.shared, A.topics());

  /* ---------- scenery ---------- */
  (function bubbles() {
    const box = $('#bubbles');
    for (let i = 0; i < 18; i++) {
      const b = document.createElement('div'); b.className = 'bubble';
      const s = 8 + Math.random() * 26;
      b.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-duration:${9 + Math.random() * 14}s;animation-delay:${-Math.random() * 20}s;--dx:${(Math.random() - .5) * 80}px`;
      box.appendChild(b);
    }
  })();

  /* ---------- router ---------- */
  A.go = function (view, arg) {
    if (A.stopTimer) A.stopTimer();
    if (A.endDuel) A.endDuel(); // leaving any screen closes an open 2P room
    A.current = view;
    document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.nav === view));
    window.scrollTo(0, 0);
    (A.views[view] || A.views.home)(arg);
  };
  document.addEventListener('click', (e) => {
    const n = e.target.closest('[data-nav]'); if (n) A.go(n.dataset.nav);
  });
  $('#goHome').onclick = () => A.go('home');
  A.views = {};

  /* ---------- home ---------- */
  A.views.home = function () {
    const packs = A.allPacks();
    app.innerHTML = `
      <section class="hero">
        <h1>Drillion</h1>
        <p class="tagline">A Krillion.io-inspired game with customisable topics.</p>
        <p>Name something in the category. Obvious answers barely count &mdash; rare ones sink you deeper. How deep can you drill?</p>
      </section>
      <section class="card lobby">
        <div class="modes">
          <button class="mode on" data-nav="home"><span class="em">🧍</span><b>Solo Mode</b><span class="small muted">Dive alone, pick a topic below</span></button>
          <button class="mode" id="homeCreate"><span class="em">🏠</span><b>Create 2P Room</b><span class="small muted">Invite a friend online</span></button>
          <button class="mode" id="homeJoin"><span class="em">🔑</span><b>Join 2P Room</b><span class="small muted">Enter a room code</span></button>
        </div>
      </section>
      <section class="card">
        <h2>Pick a dive</h2>
        <p class="muted small">Each dive is up to 7 prompts, 25 seconds each. Same rules as the daily dive, but any theme you like.</p>
        <div class="grid">
          ${packs.map((p, i) => packCard(p, i)).join('')}
          <button class="pack" id="mixed"><span class="em">🎲</span><b>Surprise mix</b>
            <span class="meta">Seven prompts drawn from every pack, built-in and your own.</span>
            <span class="row"><span class="chip">random</span></span></button>
          <button class="pack" data-nav="topics"><span class="em">➕</span><b>Make your own</b>
            <span class="meta">Type any topic. We'll build the prompts, answer lists and rarity ranks.</span>
            <span class="row"><span class="chip">new topic</span></span></button>
        </div>
      </section>`;
    app.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => A.startGame(packs[+b.dataset.play])));
    $('#homeCreate').onclick = () => A.go('duel');
    $('#homeJoin').onclick = () => A.go('duel', { room: '' , join: true });
    $('#mixed').onclick = () => {
      const all = [].concat(...packs.map((p) => p.prompts));
      A.startGame({ name: 'Surprise mix', emoji: '🎲', prompts: all });
    };
  };
  function packCard(p, i) {
    return `<button class="pack" data-play="${i}"><span class="em">${esc(p.emoji || '🐚')}</span><b>${esc(p.name)}</b>
      <span class="meta">${esc(p.blurb || '')}</span>
      <span class="row"><span class="chip">${p.prompts.length} prompt${p.prompts.length === 1 ? '' : 's'}</span>
      <span class="chip">${p.builtin ? 'built-in' : p.shared ? 'shared' : 'yours'}</span></span></button>`;
  }

  /* ---------- guide ---------- */
  A.views.guide = function () {
    app.innerHTML = `
      <section class="card"><h2>How scoring works</h2>
        <p>Every prompt has a long list of acceptable answers. Each answer sits in one of six rarity tiers. The more obscure the answer you land, the more points you earn &mdash; and every point is 10 metres of depth.</p>
        <div class="tiers">${KR.TIERS.map((t) => `<div class="trow"><span class="badge t-${t.id}">${t.name}</span><span class="muted">${t.blurb}</span><span class="pts">${t.pts} pts &middot; ${t.pts * 10} m</span></div>`).join('')}</div>
        <p class="muted small">A perfect seven-prompt dive is 700 points and 7,000 m. A wrong or empty answer scores 0, and you can keep trying until the timer runs out.</p>
      </section>
      <section class="card"><h2>Where rarity comes from</h2>
        <p>Krillion builds each answer list from dictionaries, wikis and encyclopedias, then ranks answers by how familiar they are (word-frequency data, plus LLM and manual passes for fuzzy prompts). The top answer is also hand-picked to be fun to land.</p>
        <p>Drillion copies that idea for your own topics. It pulls every article in a matching Wikipedia category as the accepted answers, adds redirect names as aliases, and measures familiarity by the last 60 days of Wikipedia page views. Fewer views means a rarer answer:</p>
        <ul><li>Top 8% most-viewed: Plankton</li><li>Next 8%: Too Clever</li><li>Next 26%: Schooler</li><li>Next 36%: Rare</li><li>Least-viewed: Deep Cut</li><li>A couple of the least-viewed that still have a footprint: One in a Drillion</li></ul>
        <p class="muted small">Typos within a letter or two are forgiven, and plurals are matched. If the typo could match two different answers, it is rejected instead.</p>
      </section>`;
  };

  /* ---------- topic builder ---------- */
  let draft = null; // {name, emoji, prompts}
  const SUGGEST = ['Cephalopods', 'Dog breeds', 'Dinosaurs', 'Programming languages', 'Cheeses', 'Chess openings', 'Rivers of Europe', 'Pixar films', 'Board games', 'Elements'];

  A.views.topics = function () {
    const mine = A.topics();
    app.innerHTML = `
      <section class="card"><h2>🧪 Generate a topic</h2>
        <p class="muted">Type anything. We search Wikipedia for matching categories, collect the members as accepted answers, and rank them by rarity.</p>
        <div class="formrow">
          <div><label for="tTopic">Topic</label><input type="text" id="tTopic" placeholder="e.g. cheeses, dinosaurs, jazz musicians" maxlength="60"></div>
          <div style="max-width:170px"><label for="tCount">Prompts</label>
            <select id="tCount"><option>3</option><option selected>5</option><option>7</option></select></div>
          <button class="btn" id="tGo">Generate</button>
        </div>
        <div class="suggest">${SUGGEST.map((s) => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div id="tStatus"></div><div id="tPreview"></div>
      </section>
      <section class="card"><h2>✍️ Or write your own list</h2>
        <p class="muted">Works fully offline. Paste answers one per line, <b>most familiar first</b>. Rarity is assigned from the order. Add aliases after a bar, like <code>Soccer | Football</code>.</p>
        <label for="mName">Prompt</label><input type="text" id="mName" placeholder="Name a kind of pasta" maxlength="90">
        <label for="mList">Answers (aim for 20+)</label><textarea id="mList" placeholder="Spaghetti&#10;Penne&#10;Fusilli&#10;...&#10;Trofie"></textarea>
        <p><button class="btn alt" id="mAdd">Add prompt to draft</button></p>
      </section>
      <section class="card"><h2>🧺 Saved topics</h2>
        <p class="muted small">Saved on this device. Export a file to share it, or publish it to the GitHub repo so everyone who opens the game gets it.</p>
        <div id="saved">${mine.length ? '' : '<p class="muted">Nothing yet. Generate one above and save it.</p>'}</div>
        <div class="grid">${mine.map((p, i) => `<div class="pack"><span class="em">${esc(p.emoji)}</span><b>${esc(p.name)}</b>
          <span class="meta">${p.prompts.map((x) => esc(x.text)).slice(0, 3).join(' · ')}${p.prompts.length > 3 ? ' …' : ''}</span>
          <span class="row"><button class="btn sm" data-play-mine="${i}">Dive</button>
          <button class="btn sm alt" data-export="${i}">Export</button>
          <button class="btn sm mint" data-pub="${i}">Publish</button>
          <button class="btn sm ghost" data-del="${i}">Delete</button></span></div>`).join('')}</div>
        <div id="pubStatus"></div>
        <p style="margin-top:14px">
          <button class="btn alt" id="impBtn">Import topic file</button>
          ${mine.length > 1 ? '<button class="btn ghost" id="expAll">Export all</button>' : ''}
          <input type="file" id="impFile" accept=".json,application/json" multiple hidden></p>
      </section>
      <section class="card"><h2>🐙 GitHub publishing</h2>
        <p class="muted small">Publishing commits <code>topics/&lt;name&gt;.json</code> to your repo. Create a <b>fine-grained token</b> limited to that one repo with <b>Contents: Read and write</b>. It is kept only in this browser's storage and sent only to api.github.com.</p>
        ${location.protocol === 'file:' ? '<p class="muted small">Tip: open the game from its GitHub Pages address so shared topics load automatically.</p>' : ''}
        <div class="formrow">
          <div><label for="gRepo">Repository</label><input type="text" id="gRepo" placeholder="owner/name" maxlength="100" autocomplete="off"></div>
          <div style="max-width:150px"><label for="gBranch">Branch</label><input type="text" id="gBranch" placeholder="default" maxlength="60" autocomplete="off"></div>
        </div>
        <label for="gToken">Token</label><input type="password" id="gToken" placeholder="github_pat_..." autocomplete="off" spellcheck="false">
        <p><button class="btn alt" id="gSave">Save settings</button> <button class="btn ghost" id="gForget">Forget token</button></p>
      </section>`;
    const gc = SHARE.getConfig();
    $('#gRepo').value = gc.repo; $('#gBranch').value = gc.branch; $('#gToken').value = gc.token;
    $('#gSave').onclick = () => {
      const repo = $('#gRepo').value.trim();
      if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) { toast('Repository should look like owner/name'); return; }
      SHARE.setConfig({ repo, branch: $('#gBranch').value, token: $('#gToken').value, dir: gc.dir });
      toast('Settings saved'); A.loadShared();
    };
    $('#gForget').onclick = () => { SHARE.clearToken(); $('#gToken').value = ''; toast('Token removed from this device'); };
    const pubStat = (m, err) => { $('#pubStatus').innerHTML = m ? `<div class="status ${err ? 'err' : ''}"><span>${esc(m)}</span></div>` : ''; };
    app.querySelectorAll('[data-export]').forEach((b) => (b.onclick = () => SHARE.exportTopic(A.topics()[+b.dataset.export])));
    const expAll = $('#expAll'); if (expAll) expAll.onclick = () => SHARE.exportAll(A.topics());
    app.querySelectorAll('[data-pub]').forEach((b) => (b.onclick = async () => {
      const t = A.topics()[+b.dataset.pub];
      if (!SHARE.getConfig().token) { pubStat('Add your repository and token under GitHub publishing first, or use Export.', true); return; }
      b.disabled = true;
      try { const path = await SHARE.publish(t, (m) => pubStat(m)); pubStat('Published ' + path + '. It appears for everyone once GitHub Pages redeploys (usually a minute).'); }
      catch (e) { pubStat(/fetch|NetworkError|Failed/i.test(e.message) ? 'Could not reach GitHub. Check your connection, or use Export.' : e.message, true); }
      b.disabled = false;
    }));
    $('#impBtn').onclick = () => $('#impFile').click();
    $('#impFile').onchange = async (e) => {
      const files = Array.from(e.target.files || []); let added = 0; const t = A.topics(); const errs = [];
      for (const f of files) {
        try { SHARE.parseImport(await f.text()).forEach((x) => { t.push(x); added++; }); } catch (er) { errs.push(f.name + ': ' + er.message); }
      }
      if (added) { A.saveTopics(t); toast(added + ' topic' + (added === 1 ? '' : 's') + ' imported'); A.views.topics(); }
      if (errs.length) setTimeout(() => pubStat(errs.join(' '), true), 50);
    };
    const stat = $('#tStatus');
    const setStat = (m, err, spin) => { stat.innerHTML = m ? `<div class="status ${err ? 'err' : ''}">${spin ? '<span class="spin"></span>' : ''}<span>${esc(m)}</span></div>` : ''; };
    const run = async () => {
      const topic = $('#tTopic').value.trim(); if (!topic) { setStat('Type a topic first.', true); return; }
      $('#tGo').disabled = true; $('#tPreview').innerHTML = '';
      try {
        const r = await TOPICS.generate(topic, +$('#tCount').value, (m) => setStat(m, false, true));
        draft = { name: topic.replace(/\b\w/g, (c) => c.toUpperCase()), emoji: pickEmoji(topic), prompts: r.prompts };
        setStat('');
        paintDraft();
      } catch (e) {
        setStat(/fetch|network|Failed/i.test(e.message) ? 'Could not reach Wikipedia. Check your connection, or use the manual list below.' : e.message, true);
      }
      $('#tGo').disabled = false;
    };
    $('#tGo').onclick = run;
    $('#tTopic').onkeydown = (e) => { if (e.key === 'Enter') run(); };
    app.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { $('#tTopic').value = b.dataset.s; run(); }));
    $('#mAdd').onclick = () => {
      const text = $('#mName').value.trim(), list = $('#mList').value;
      if (!text || list.split(/\n/).filter((l) => l.trim()).length < 5) { setStat('Need a prompt and at least 5 answers.', true); return; }
      if (!draft) draft = { name: 'My topic', emoji: '🐚', prompts: [] };
      draft.prompts.push(TOPICS.fromManualList(text, list));
      $('#mName').value = ''; $('#mList').value = '';
      setStat(''); paintDraft();
    };
    app.querySelectorAll('[data-play-mine]').forEach((b) => (b.onclick = () => A.startGame(A.topics()[+b.dataset.playMine])));
    app.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      const t = A.topics(); t.splice(+b.dataset.del, 1); A.saveTopics(t); A.views.topics();
    }));
    if (draft) paintDraft();
  };

  function pickEmoji(t) {
    const map = [[/dog|cat|animal|bird|fish|mammal/i, '🐾'], [/film|movie|pixar/i, '🎬'], [/food|cheese|pasta|fruit|dish/i, '🍽️'], [/music|jazz|band|song/i, '🎵'], [/game|chess/i, '🎲'], [/river|country|city|mountain/i, '🗺️'], [/program|software|computer/i, '💻'], [/dino|fossil/i, '🦕'], [/element|chem|physic|science/i, '🔬']];
    for (const [r, e] of map) if (r.test(t)) return e;
    return '🐚';
  }

  function paintDraft() {
    const box = $('#tPreview'); if (!draft) return;
    box.innerHTML = `<div style="margin-top:16px"><h3>Draft: ${esc(draft.name)}</h3>
      ${draft.prompts.map((p, i) => {
        const c = {}; p.entries.forEach((e) => (c[e.tier] = (c[e.tier] || 0) + 1));
        const top = KR.ranked(KR.buildPrompt(p.text, p.entries)).slice(0, 3).map((e) => e.name);
        return `<details><summary>${esc(p.text)} <span class="chip">${p.entries.length} answers</span></summary>
          <p class="small muted">Source: ${esc(p.source || '')}</p>
          <p class="small">${KR.TIERS.map((t) => `<span class="chip">${t.name}: ${c[t.id] || 0}</span>`).join(' ')}</p>
          <p class="small">Rarest: ${top.map(esc).join(', ')}</p>
          <button class="btn sm ghost" data-rm="${i}">Remove prompt</button></details>`;
      }).join('')}
      <p style="margin-top:14px"><button class="btn mint" id="dSave">Save topic</button> <button class="btn ghost" id="dTry">Try it now</button></p></div>`;
    box.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { draft.prompts.splice(+b.dataset.rm, 1); paintDraft(); }));
    $('#dTry').onclick = () => A.startGame(draft);
    $('#dSave').onclick = () => {
      if (!draft.prompts.length) return;
      const t = A.topics();
      t.push({ id: 'u' + Date.now(), name: draft.name, emoji: draft.emoji, blurb: draft.prompts.length + ' prompts you built', prompts: slim(draft.prompts) });
      A.saveTopics(t); draft = null; toast('Topic saved!'); A.views.topics();
    };
  }
  // drop runtime-only fields before saving
  function slim(prompts) {
    return prompts.map((p) => ({ text: p.text, source: p.source, entries: p.entries.map((e) => ({ name: e.name, aliases: e.aliases || [], tier: e.tier, pop: e.pop })) }));
  }

  A.init = function () {
    paintBest();
    if (!(A.checkInvite && A.checkInvite())) A.go('home'); // ?room=WXYZ opens the Join panel
    A.loadShared();
  };
})();
