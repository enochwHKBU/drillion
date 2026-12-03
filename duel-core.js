/* Drillion 2P duel: host-authoritative match state. No networking and no DOM in here.
   The answer lists (KR prompts) live ONLY inside this object on the host; snapshot() never includes them
   except for the reveal after the match ends. */
(function (root) {
  const KR = root.KR || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const TURN_SECONDS = 25;
  const MAX_ROUNDS = 3;            // prompts per match
  const MIN_TURNS = 4, MAX_TURNS = 6; // each prompt stays up for 4-6 turns (alternating players)
  const other = (r) => (r === 'host' ? 'guest' : 'host');

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

  class DuelHost {
    /** pack: {name, emoji, prompts:[{text, entries, source}]}; first: 'host'|'guest' */
    constructor(pack, first) {
      const ok = (pack.prompts || []).filter((p) => p.entries && p.entries.length >= 5);
      // a prompt now lasts several turns, so prefer ones with plenty of accepted answers
      const roomy = ok.filter((p) => p.entries.length >= 12);
      const usable = shuffle(roomy.length >= 2 ? roomy : ok).slice(0, MAX_ROUNDS);
      if (!usable.length) throw new Error('That topic has no playable prompts.');
      this.pack = { name: pack.name, emoji: pack.emoji || '' };
      this.prompts = usable.map((p) => KR.buildPrompt(p.text, p.entries, { source: p.source }));
      // turns per prompt: random 4-6, total forced even so both players get the same number of turns
      this.plan = this.prompts.map(() => randInt(MIN_TURNS, MAX_TURNS));
      if (this.plan.reduce((a, b) => a + b, 0) % 2) {
        const i = this.plan.length - 1;
        this.plan[i] += this.plan[i] === MIN_TURNS ? 1 : -1;
      }
      this.first = first || 'host';
      this.guesses = [];      // every attempt, including misses (a miss does not end the turn)
      this.turnsTaken = 0;    // completed turns: a scoring answer or a timeout
      this.used = this.prompts.map(() => new Set());
      this.scores = { host: 0, guest: 0 };
      this.winner = null;
      this.notice = '';
      this.deadline = Date.now() + TURN_SECONDS * 1000;
    }

    get rounds() { return this.prompts.length; }
    get totalTurns() { return this.plan.reduce((a, b) => a + b, 0); }
    /** index of the prompt currently being played */
    get round() {
      let t = this.turnsTaken;
      for (let i = 0; i < this.plan.length; i++) { if (t < this.plan[i]) return i; t -= this.plan[i]; }
      return this.plan.length - 1;
    }
    /** 0-based turn number inside the current prompt */
    get roundTurn() {
      let t = this.turnsTaken;
      for (let i = 0; i < this.plan.length; i++) { if (t < this.plan[i]) return t; t -= this.plan[i]; }
      return this.plan[this.plan.length - 1];
    }
    get over() { return this.turnsTaken >= this.totalTurns; }
    /** strict alternation: `first` plays turn 1, then the turn passes after every completed turn */
    get currentTurn() {
      if (this.over) return null;
      return this.turnsTaken % 2 === 0 ? this.first : other(this.first);
    }

    /** returns {ok:true} or {ok:false, error} (state unchanged on error). A wrong answer is logged but keeps the turn. */
    submit(role, word) {
      if (this.over) return { ok: false, error: 'The match is over.' };
      if (role !== this.currentTurn) return { ok: false, error: "It's not your turn." };
      if (typeof word !== 'string') return { ok: false, error: 'Invalid guess.' };
      word = word.trim().slice(0, 80);
      const prompt = this.prompts[this.round];
      const r = KR.judge(prompt, word);
      if (r.status === 'empty') return { ok: false, error: 'Type an answer first.' };
      if (r.status !== 'miss') {
        const key = r.entry.name;
        if (this.used[this.round].has(key)) {
          const who = (this.guesses.find((g) => g.round === this.round && g.answer === key) || {}).by;
          return { ok: false, error: `"${key}" was already played${who ? (who === role ? ' by you' : ' by your opponent') : ''}. Try another.` };
        }
        this.used[this.round].add(key);
        this._log(role, word, { status: r.status, answer: key, tier: r.tier.id, pts: r.pts });
        this.scores[role] += r.pts;
        this._endTurn();
      } else {
        // wrong answer: record it, keep the same player on the clock (deadline is NOT reset)
        this._log(role, word, { status: 'miss', answer: null, tier: null, pts: 0 });
      }
      return { ok: true };
    }

    /** the turn timer ran out */
    timeout() {
      if (this.over) return false;
      this._log(this.currentTurn, '', { status: 'timeout', answer: null, tier: null, pts: 0 });
      this._endTurn();
      return true;
    }

    _log(role, word, res) {
      this.guesses.push(Object.assign({ n: this.guesses.length + 1, turn: this.turnsTaken + 1, by: role, round: this.round, prompt: this.prompts[this.round].text, word }, res));
    }
    _endTurn() {
      this.turnsTaken++;
      this.notice = '';
      this.deadline = Date.now() + TURN_SECONDS * 1000;
      if (this.over) {
        const d = this.scores.host - this.scores.guest;
        this.winner = d > 0 ? 'host' : d < 0 ? 'guest' : 'tie';
      }
    }

    /** What guests are allowed to see. */
    snapshot() {
      const s = {
        guesses: this.guesses, currentTurn: this.currentTurn, winner: this.winner, scores: this.scores,
        round: this.round, rounds: this.rounds, prompt: this.over ? null : this.prompts[this.round].text,
        roundTurn: this.roundTurn, roundTurns: this.plan[this.round],
        totalTurns: this.totalTurns, turnsTaken: this.turnsTaken,
        secondsLeft: this.over ? 0 : Math.max(0, Math.round((this.deadline - Date.now()) / 1000)),
        notice: this.notice,
      };
      if (this.over) s.reveal = this.reveal();
      return s;
    }

    /** the hidden answers, only after the match: each prompt's rarest three */
    reveal() {
      return this.prompts.map((p) => ({ prompt: p.text, total: p.entries.length, top: KR.ranked(p).slice(0, 3).map((e) => ({ name: e.name, tier: e.tier })) }));
    }
  }

  const api = { DuelHost, TURN_SECONDS, MAX_ROUNDS, other };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DUEL = api;
})(typeof window !== 'undefined' ? window : globalThis);
