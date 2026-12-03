/* Drillion 2P duel UI: lobby (create/join), host-authoritative match screen, rematch, disconnect handling.
   Depends on: A (app.js), KR (engine.js), DUEL (duel-core.js), DUELNET (duel-net.js). Solo mode is untouched. */
(function () {
  const { $, esc, app } = A;
  const other = DUEL.other;
  let D = null; // live session: {net, role, packObj, pack, engine, state, stateAt, first, tick, over}

  function inviteLink(code) {
    const u = new URL(location.href); u.search = ''; u.hash = '';
    return u.toString() + '?room=' + code;
  }
  function copyText(text, okMsg) {
    const done = () => A.toast(okMsg || 'Copied!');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy this:', text));
    else window.prompt('Copy this:', text);
  }
  function endSession() {
    if (!D) return;
    clearInterval(D.tick); try { D.net.close(); } catch (e) { /* ignore */ }
    D = null;
  }
  A.endDuel = endSession;

  /* ---------- lobby ---------- */
  A.views.duel = function (opts) {
    endSession();
    opts = opts || {};
    const packs = A.allPacks().filter((p) => p.prompts && p.prompts.length);
    app.innerHTML = `
      <section class="hero"><h1>2-Player Duel</h1>
        <p>Take turns answering the same prompt. On your turn, keep guessing until you land an answer or the 25 seconds run out. Rarer answers score more, and an answer can only be played once per prompt. Highest total wins.</p></section>
      <section class="card lobby">
        <h2>🆚 Choose how to play</h2>
        <div class="modes">
          <button class="mode" data-nav="home"><span class="em">🧍</span><b>Solo Mode</b><span class="small muted">The classic 7-prompt dive</span></button>
          <button class="mode on" id="mCreate"><span class="em">🏠</span><b>Create 2P Room</b><span class="small muted">Get a code to share</span></button>
          <button class="mode" id="mJoin"><span class="em">🔑</span><b>Join 2P Room</b><span class="small muted">Enter a friend's code</span></button>
        </div>
        <div id="lobbyBody"></div>
      </section>`;
    const body = $('#lobbyBody');
    const setMode = (m) => { $('#mCreate').classList.toggle('on', m === 'create'); $('#mJoin').classList.toggle('on', m === 'join'); (m === 'create' ? createPanel : joinPanel)(); };

    function createPanel() {
      body.innerHTML = `<label for="dPack">Topic for this match</label>
        <select id="dPack">${packs.map((p, i) => `<option value="${i}">${esc(p.emoji || '')} ${esc(p.name)}</option>`).join('')}</select>
        <p style="margin-top:14px"><button class="btn" id="dCreate">Create room</button></p><div id="dStat"></div>`;
      $('#dCreate').onclick = () => {
        $('#dCreate').disabled = true; $('#dPack').disabled = true;
        startHosting(packs[+$('#dPack').value], $('#dStat'), createPanel);
      };
    }
    function joinPanel() {
      body.innerHTML = `<label for="dCode">Room code</label>
        <div class="formrow"><input type="text" id="dCode" placeholder="WXYZ" maxlength="4" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:.3em;font-size:24px;text-align:center">
        <button class="btn" id="dJoin">Join room</button></div><div id="dStat"></div>`;
      const inp = $('#dCode');
      inp.oninput = () => { inp.value = DUELNET.cleanCode(inp.value); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') $('#dJoin').click(); };
      $('#dJoin').onclick = () => startJoining(inp.value, $('#dStat'), joinPanel);
      if (opts.room) { inp.value = DUELNET.cleanCode(opts.room); }
      setTimeout(() => inp.focus(), 30);
    }
    $('#mCreate').onclick = () => setMode('create');
    $('#mJoin').onclick = () => setMode('join');
    setMode(opts.room || opts.join ? 'join' : 'create');
  };

  const stat = (box, msg, err) => { box.innerHTML = msg ? `<div class="status ${err ? 'err' : ''}">${err ? '' : '<span class="spin"></span>'}<span>${esc(msg)}</span></div>` : ''; };
  // a failed connection: show why, plus a Try again button that re-runs the same action
  function failed(box, msg, retry) {
    stat(box, msg, true);
    if (!retry) return;
    const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'Try again'; b.style.marginTop = '10px';
    b.onclick = retry; box.appendChild(b);
  }

  /* ---------- host ---------- */
  function startHosting(packObj, box, reset) {
    const net = new DUELNET.DuelNet({
      onStatus: (m) => m !== 'ready' && stat(box, m),
      onRoom: (code) => {
        box.innerHTML = `<div class="roombox"><div class="muted small">Room code</div><div class="code">${esc(code)}</div>
          <p><button class="btn alt" id="dCopy">Copy invite link</button> <button class="btn ghost" id="dCopyCode">Copy code</button></p>
          <div class="status"><span class="spin"></span><span id="dWait">Waiting for Player 2 to join...</span></div>
          <p><button class="btn sm ghost" id="dCancel">Cancel</button></p></div>`;
        $('#dCopy').onclick = () => copyText(inviteLink(code), 'Invite link copied!');
        $('#dCopyCode').onclick = () => copyText(code, 'Code copied!');
        $('#dCancel').onclick = () => { endSession(); reset(); };
      },
      onNote: (m) => { const w = $('#dWait'); if (w) w.textContent = m; },
      onOpen: () => beginMatch('host'), // first send (START_GAME) happens here, i.e. only after conn 'open'
      onMessage: (m) => hostGets(m),
      onClose: (why) => lost(why),
      onError: (m) => { endSession(); reset(); failed($('#dStat'), m, () => { $('#dCreate').click(); }); },
    });
    D = { net, role: 'host', packObj, first: 'host', over: false };
    net.host();
  }
  function beginMatch(first) {
    try { D.engine = new DUEL.DuelHost(D.packObj, first); } catch (e) { A.toast(e.message); endSession(); return A.go('duel'); }
    D.first = first; D.pack = { name: D.packObj.name, emoji: D.packObj.emoji || '' };
    D.state = D.engine.snapshot(); D.stateAt = Date.now();
    D.net.send({ type: 'START_GAME', pack: D.pack, first, state: D.state });
    renderMatch(); startTick();
  }
  function hostGets(m) {
    if (!D || !D.engine) return;
    if (m.type === 'SUBMIT_GUESS') {
      const r = D.engine.submit('guest', m.word);
      if (!r.ok) return D.net.send(Object.assign({ type: 'SYNC_STATE', error: r.error }, D.engine.snapshot()));
      publish();
    } else if (m.type === 'PLAY_AGAIN' && D.engine.over) rematch();
  }
  function publish() {
    D.state = D.engine.snapshot(); D.stateAt = Date.now();
    D.net.send(Object.assign({ type: 'SYNC_STATE' }, D.state));
    renderMatch();
  }
  function rematch() {
    D.net.send({ type: 'PLAY_AGAIN' });
    beginMatch(other(D.first)); // swap who goes first
  }

  /* ---------- guest ---------- */
  function startJoining(raw, box, reset) {
    const code = DUELNET.cleanCode(raw);
    if (!DUELNET.validCode(code)) { stat(box, 'Room codes are 4 letters, like WXYZ.', true); return; }
    $('#dJoin').disabled = true;
    const net = new DUELNET.DuelNet({
      onStatus: (m) => stat(box, m),
      onOpen: () => stat(box, 'Connected! Waiting for the host to start...'), // 'connected' is only shown once conn 'open' fires
      onMessage: (m) => guestGets(m),
      onClose: (why) => lost(why),
      onError: (m) => { endSession(); reset(); const inp = $('#dCode'); if (inp) inp.value = code; failed($('#dStat'), m, () => { $('#dJoin').click(); }); },
    });
    D = { net, role: 'guest', over: false };
    net.join(code);
  }
  function guestGets(m) {
    if (!D) return;
    if (m.type === 'START_GAME') { D.pack = m.pack || { name: 'Duel', emoji: '' }; D.first = m.first; D.state = m.state; D.stateAt = Date.now(); renderMatch(); startTick(); }
    else if (m.type === 'SYNC_STATE') {
      if (m.full) { endSession(); A.go('duel'); setTimeout(() => stat($('#dStat'), m.error, true), 30); return; }
      if (m.error) {
        // a rejected guess: keep the board, show why, and hand the input back (it is still our turn)
        const g = $('#dMsg'); if (g) { g.textContent = m.error; g.className = 'msg bad'; }
        D.state = Object.assign({}, m, { error: undefined }); D.stateAt = Date.now();
        const inp = $('#dAns'); if (inp && myTurn()) { inp.disabled = false; inp.focus(); inp.select(); }
        return;
      }
      D.state = m; D.stateAt = Date.now(); renderMatch();
    } else if (m.type === 'PLAY_AGAIN') { const b = $('#dAgainBox'); if (b) b.innerHTML = '<div class="status"><span class="spin"></span><span>Starting the next match...</span></div>'; }
  }

  /* ---------- shared: match screen ---------- */
  function me() { return D.role; }
  function myTurn() { const s = D.state; return !!s && !s.winner && s.currentTurn === me(); }
  const nameOf = (r) => (r === me() ? 'You' : 'Opponent');

  function renderMatch() {
    const s = D.state; if (!s) return;
    const over = !!s.winner;
    D.over = over;
    const last = s.guesses.filter((g) => g.round === s.round);
    app.innerHTML = `<section class="card stage duel">
      <div class="topline"><span>${esc(D.pack.emoji || '')} ${esc(D.pack.name)}</span><span>Prompt ${Math.min(s.round + 1, s.rounds)} / ${s.rounds}${over ? '' : ` &middot; turn ${s.roundTurn + 1} / ${s.roundTurns}`}</span><span>Room ${esc(D.net.code)}</span></div>
      <div class="scoreboard"><div class="pl ${s.currentTurn === me() ? 'on' : ''}"><b>You</b><span id="scMe">${s.scores[me()]}</span></div>
        <div class="vs">VS</div><div class="pl ${s.currentTurn && s.currentTurn !== me() ? 'on' : ''}"><b>Opponent</b><span id="scOp">${s.scores[other(me())]}</span></div></div>
      ${over ? '' : `<div class="turnbanner ${myTurn() ? 'mine' : 'theirs'}" id="dBanner">${myTurn() ? 'Your Turn' : "Opponent's Turn"}<small id="dClock"></small></div>
      <div class="timer" id="timer"><i id="tbar"></i></div>
      <div class="q">${esc(s.prompt || '')}</div>
      <form class="answer" id="dForm" autocomplete="off"><input type="text" id="dAns" aria-label="Your answer" maxlength="80" ${myTurn() ? '' : 'disabled'} placeholder="${myTurn() ? 'Your answer...' : 'Waiting for your opponent...'}">
        <button class="btn" type="submit" ${myTurn() ? '' : 'disabled'}>Play</button></form>
      <div class="msg ${liveMsg(s) ? 'bad' : ''}" id="dMsg" aria-live="polite">${esc(liveMsg(s))}</div>`}
      <div id="dAgainBox">${over ? endHtml(s) : ''}</div>
      <h3 class="small" style="margin-top:14px">Turns so far</h3>
      <div class="hist">${s.guesses.length ? s.guesses.slice().reverse().map(histRow).join('') : '<div class="muted small">No turns yet.</div>'}</div>
    </section>`;
    if (!over) {
      $('#dForm').onsubmit = (e) => { e.preventDefault(); submitGuess(); };
      if (myTurn()) setTimeout(() => $('#dAns') && $('#dAns').focus(), 30);
    } else {
      const a = $('#dAgain'); if (a) a.onclick = playAgain;
      const l = $('#dLeave'); if (l) l.onclick = () => { endSession(); A.go('duel'); };
    }
    void last; paintTop();
  }
  // wrong answers keep the turn: tell the player on the clock, and let the waiting player watch
  function liveMsg(s) {
    const g = s.guesses[s.guesses.length - 1];
    if (!g || g.status !== 'miss' || g.turn !== s.turnsTaken + 1) return s.notice || '';
    return g.by === me() ? `"${g.word}" is not on the list. Keep trying until time runs out!` : `Opponent tried "${g.word}" and missed. Still their turn.`;
  }
  function histRow(g) {
    const body = g.status === 'miss' ? `<span class="muted">"${esc(g.word)}" was not on the list</span>`
      : g.status === 'timeout' ? '<span class="muted">ran out of time</span>'
      : `<span class="badge t-${g.tier}" style="padding:2px 10px;font-size:14px">${esc(g.answer)} · ${esc(KR.TIER_BY_ID[g.tier].name)} · +${g.pts}</span>`;
    return `<div class="hrow"><span class="who ${g.by === me() ? 'me' : 'op'}">${nameOf(g.by)}</span><span class="small muted">${esc(g.prompt)}</span>${body}</div>`;
  }
  function endHtml(s) {
    const verdict = s.winner === 'tie' ? "It's a tie!" : s.winner === me() ? 'You win! 🏆' : 'Your opponent wins';
    return `<div class="reveal"><h2>${verdict}</h2>
      <p>${s.scores[me()]} to ${s.scores[other(me())]} points &middot; the match took <b>${s.turnsTaken}</b> turns.</p>
      <div class="small"><b>Deepest answers that were on each list:</b>${(s.reveal || []).map((r) => `<div style="margin-top:6px">${esc(r.prompt)}: ${r.top.map((t) => `<span class="chip t-${t.tier}">${esc(t.name)}</span>`).join(' ')}</div>`).join('')}</div>
      <p style="margin-top:14px"><button class="btn" id="dAgain">Play again</button> <button class="btn ghost" id="dLeave">Leave room</button></p>
      ${D.role === 'host' ? '<p class="small muted">The next match swaps who goes first.</p>' : '<p class="small muted">The host starts the next match with a fresh topic order.</p>'}</div>`;
  }
  function playAgain() {
    const b = $('#dAgain'); if (b) b.disabled = true;
    if (D.role === 'host') rematch(); else D.net.send({ type: 'PLAY_AGAIN' });
  }
  function submitGuess() {
    if (!myTurn()) return;
    const inp = $('#dAns'), word = inp.value.trim(); if (!word) return;
    if (D.role === 'host') {
      const r = D.engine.submit('host', word);
      if (!r.ok) { const m = $('#dMsg'); m.textContent = r.error; m.className = 'msg bad'; inp.select(); return; }
      publish();
    } else { D.net.send({ type: 'SUBMIT_GUESS', word }); inp.value = ''; inp.disabled = true; }
  }

  /* ---------- clock (host enforces the turn timer; guest just displays it) ---------- */
  function startTick() {
    clearInterval(D.tick);
    D.tick = setInterval(() => {
      if (!D || !D.state) return;
      if (D.role === 'host' && D.engine && !D.engine.over && Date.now() > D.engine.deadline + 300) { D.engine.timeout(); publish(); return; }
      paintTop();
    }, 250);
  }
  function paintTop() {
    if (!D || !D.state || D.over) return;
    const left = D.role === 'host' && D.engine ? Math.max(0, (D.engine.deadline - Date.now()) / 1000) : Math.max(0, D.state.secondsLeft - (Date.now() - D.stateAt) / 1000);
    const bar = $('#tbar'), clk = $('#dClock'), t = $('#timer');
    if (bar) bar.style.transform = `scaleX(${Math.min(1, left / DUEL.TURN_SECONDS)})`;
    if (t) t.classList.toggle('low', left < 8);
    if (clk) clk.textContent = Math.ceil(left) + 's';
  }

  /* ---------- connection loss ---------- */
  function lost(why) {
    if (!D) return;
    const wasOver = D.over;
    endSession();
    app.innerHTML = `<section class="card center"><h2>${wasOver ? 'Opponent left' : 'Match ended early'}</h2>
      <p>${esc(why || 'The connection was lost.')}</p>
      <p><button class="btn" id="dBack">Back to the lobby</button> <button class="btn ghost" data-nav="home">Solo mode</button></p></section>`;
    $('#dBack').onclick = () => A.go('duel');
  }

  /* ---------- entry points ---------- */
  A.checkInvite = function () {
    const room = DUELNET.cleanCode(new URLSearchParams(location.search).get('room') || '');
    if (room) { A.go('duel', { room }); return true; }
    return false;
  };
})();
