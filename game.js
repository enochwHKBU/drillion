/* Drillion game loop: prompt rounds, timer, scoring, depth meter, results. */
(function () {
  const { $, app, esc } = A;
  const ROUNDS = 7, SECONDS = 25;
  let G = null, tick = null;

  const ZONES = [[0, 'Sunlit shallows'], [2000, 'Reef edge'], [4000, 'Twilight zone'], [5500, 'Midnight zone'], [6500, 'The abyss'], [7000, 'Drillion trench']];
  const zoneFor = (m) => ZONES.slice().reverse().find((z) => m >= z[0])[1];

  A.stopTimer = function () { if (tick) { clearInterval(tick); tick = null; } };

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  A.startGame = function (pack) {
    A.stopTimer();
    let prompts = shuffle(pack.prompts.filter((p) => p.entries && p.entries.length >= 5));
    if (!prompts.length) { A.toast('That topic has no playable prompts.'); return; }
    // fewer prompts than rounds: play each once
    prompts = prompts.slice(0, ROUNDS).map((p) => KR.buildPrompt(p.text, p.entries, { source: p.source }));
    G = { pack, prompts, i: 0, total: 0, log: [], used: new Set(), done: false, left: SECONDS };
    renderRound();
  };

  function depthBar() {
    const m = KR.depthFor(G.total), max = KR.depthFor(KR.MAX_PER_PROMPT * G.prompts.length) || 1;
    const top = 6 + Math.min(1, m / max) * 80;
    return `<div class="depth" aria-label="Depth ${m} metres">
      <span class="mark" style="top:4px">0 m</span><span class="mark" style="top:40%">${Math.round(max / 2)} m</span><span class="mark" style="top:80%">${max} m</span>
      <div class="krill" id="krillIcon" style="top:${top}%">🦐</div><div class="dm" id="dm">${m.toLocaleString()} m</div></div>`;
  }

  function renderRound() {
    const p = G.prompts[G.i];
    G.found = false; G.tries = 0; G.left = SECONDS;
    app.innerHTML = `<div class="hud">
      <section class="card stage">
        <div class="topline"><span>${esc(G.pack.emoji || '')} ${esc(G.pack.name)}</span><span>Prompt ${G.i + 1} / ${G.prompts.length}</span><span id="pts">${G.total} pts</span></div>
        <div class="timer" id="timer"><i id="tbar"></i></div>
        <div class="q">${esc(p.text)}</div>
        <div class="hint small">Type an answer and press Enter. Rarer answers sink you deeper.</div>
        <form class="answer" id="form" autocomplete="off">
          <input type="text" id="ans" aria-label="Your answer" maxlength="80" autofocus>
          <button class="btn" id="sub" type="submit">Dive!</button>
        </form>
        <div class="msg" id="msg" aria-live="polite"></div>
        <div id="after"></div>
      </section>${depthBar()}</div>`;
    $('#form').onsubmit = (e) => { e.preventDefault(); submit(); };
    setTimeout(() => $('#ans') && $('#ans').focus(), 30);
    startTimer();
  }

  function startTimer() {
    A.stopTimer();
    const t0 = Date.now();
    tick = setInterval(() => {
      const left = Math.max(0, SECONDS - (Date.now() - t0) / 1000);
      G.left = left;
      const bar = $('#tbar'); if (!bar) return A.stopTimer();
      bar.style.transform = `scaleX(${left / SECONDS})`;
      $('#timer').classList.toggle('low', left < 8);
      if (left <= 0) { A.stopTimer(); finishRound(null); }
    }, 100);
  }

  function submit() {
    if (G.found) return;
    const p = G.prompts[G.i], raw = $('#ans').value;
    const r = KR.judge(p, raw);
    if (r.status === 'empty') return;
    const msg = $('#msg');
    if (r.status === 'miss') {
      G.tries++;
      msg.className = 'msg bad'; void msg.offsetWidth;
      msg.textContent = G.tries > 2 ? 'Not on the list yet. Try a different one, or a safer pick!' : `"${raw.trim()}" is not on the list. Try again!`;
      $('#ans').select(); return;
    }
    const key = r.entry.name;
    if (G.used.has(p.text + '|' + key)) { msg.className = 'msg bad'; msg.textContent = 'You already used that one.'; return; }
    A.stopTimer();
    finishRound(r);
  }

  function finishRound(r) {
    const p = G.prompts[G.i];
    G.found = true;
    const pts = r ? r.pts : 0;
    G.total += pts;
    if (r) G.used.add(p.text + '|' + r.entry.name);
    G.log.push({ text: p.text, answer: r ? r.entry.name : null, tier: r ? r.tier : null, pts, fuzzy: r && r.status === 'fuzzy' });
    const rankedList = KR.ranked(p);
    const gems = rankedList.slice(0, 3);
    $('#sub').disabled = true; $('#ans').disabled = true;
    $('#pts').textContent = G.total + ' pts';
    const icon = $('#krillIcon'), dm = $('#dm');
    const max = KR.depthFor(KR.MAX_PER_PROMPT * G.prompts.length) || 1;
    if (icon) icon.style.top = (6 + Math.min(1, KR.depthFor(G.total) / max) * 80) + '%';
    if (dm) dm.textContent = KR.depthFor(G.total).toLocaleString() + ' m';
    $('#msg').className = 'msg'; $('#msg').textContent = '';
    const last = G.i === G.prompts.length - 1;
    $('#after').innerHTML = `<div class="reveal">
      ${r ? `<span class="badge t-${r.tier.id}">${esc(r.entry.name)} <span>· ${r.tier.name} · +${r.pts} pts (+${r.pts * 10} m)</span></span>
        ${r.status === 'fuzzy' ? `<div class="small muted" style="margin-top:6px">Matched "${esc($('#ans').value)}" to "${esc(r.entry.name)}".</div>` : ''}`
      : `<span class="badge t-plankton">Time's up · +0 pts</span>`}
      <div class="gems small"><b>Deepest answers on this list:</b> ${gems.map((g) => `<span class="chip t-${g.tier}">${esc(g.name)}</span>`).join('')}
        <div class="muted" style="margin-top:6px">${p.entries.length} accepted answers.</div></div>
      <details><summary>See the whole list</summary>${listHtml(rankedList)}</details>
      <p><button class="btn" id="next">${last ? 'Surface and see results' : 'Next prompt'}</button></p></div>`;
    $('#next').onclick = () => { if (last) results(); else { G.i++; renderRound(); } };
    $('#next').focus();
  }

  function listHtml(list) {
    return '<div class="ans-list">' + list.map((e) => `<div><b>${esc(e.name)}</b> <span class="chip t-${e.tier}">${KR.TIER_BY_ID[e.tier].name}</span></div>`).join('') + '</div>';
  }

  function results() {
    const m = KR.depthFor(G.total), best = A.best();
    const newBest = m > best;
    if (newBest) { A.store.set('best', m); A.paintBest(); }
    const maxM = KR.depthFor(KR.MAX_PER_PROMPT * G.prompts.length);
    const share = `Drillion: ${G.pack.name}\n${m.toLocaleString()} m deep (${G.total} pts)\n` + G.log.map((l) => (l.tier ? tierDot(l.tier.id) : '⬜')).join('');
    app.innerHTML = `<section class="card center">
      <h2>${esc(G.pack.emoji || '')} Dive complete</h2>
      <div class="big">${m.toLocaleString()} m</div>
      <div class="zone">${zoneFor(m * (7000 / maxM))}</div>
      <p class="muted">${G.total} of ${KR.MAX_PER_PROMPT * G.prompts.length} points${newBest ? ' &middot; <b>new personal best! 🏅</b>' : ''}</p>
      <table class="table">${G.log.map((l, i) => `<tr><td>${i + 1}. ${esc(l.text)}</td><td>${l.tier ? `<span class="badge t-${l.tier.id}" style="padding:3px 12px;font-size:15px">${esc(l.answer)} · ${l.tier.name}</span>` : '<span class="muted">no answer</span>'}</td><td>${l.pts}</td></tr>`).join('')}</table>
      <p><button class="btn" id="again">Dive again</button> <button class="btn alt" id="copy">Copy result</button> <button class="btn ghost" data-nav="home">Pick another</button></p>
      <pre id="shareTxt" class="small muted" style="white-space:pre-wrap">${esc(share)}</pre></section>`;
    $('#again').onclick = () => A.startGame(G.pack);
    $('#copy').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(share) : Promise.reject()).then(() => A.toast('Copied!'), () => A.toast('Select the text to copy.')); };
  }
  function tierDot(id) { return { plankton: '🟩', clever: '🟨', schooler: '🟦', rare: '🟪', deep: '🟥', krill: '🌟' }[id] || '⬜'; }
})();
