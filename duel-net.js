/* Drillion 2P duel transport: PeerJS (WebRTC) on the default public PeerJS cloud server.
   Protocol (JSON over the data channel):
     host -> guest  { type:'START_GAME', pack:{name,emoji}, first:'host'|'guest', state }
     guest -> host  { type:'SUBMIT_GUESS', word }
     host -> guest  { type:'SYNC_STATE', guesses, currentTurn, winner, ...state, error? }
     either -> host { type:'PLAY_AGAIN' }   (guest asks; host also sends it to tell guest a new match begins,
                                              immediately followed by START_GAME)
     both           { type:'PING' }         (keep-alive so a vanished opponent is noticed quickly)
   The answer lists never leave the host: state only holds guesses, scores, the prompt text and, after the match, a reveal. */
(function (root) {
  const PREFIX = 'krillion-duel-';
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they read like 1 and 0
  const CONNECT_TIMEOUT = 12000, PING_EVERY = 3000, DEAD_AFTER = 10000;

  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const validCode = (s) => /^[A-Z]{4}$/.test(s);

  /** Which message types each side may receive. Anything else is ignored. */
  const FROM_GUEST = new Set(['SUBMIT_GUESS', 'PLAY_AGAIN', 'PING']);
  const FROM_HOST = new Set(['START_GAME', 'SYNC_STATE', 'PLAY_AGAIN', 'PING']);

  class DuelNet {
    /** handlers: onStatus(text), onOpen(), onMessage(msg), onClose(reason), onError(text) */
    constructor(handlers) {
      this.h = handlers; this.peer = null; this.conn = null; this.role = null; this.code = '';
      this.lastSeen = 0; this.timers = []; this.closed = false; this.connected = false;
    }
    _t(fn, ms, every) { const id = every ? setInterval(fn, ms) : setTimeout(fn, ms); this.timers.push([id, every]); return id; }
    _clear() { this.timers.forEach(([id, every]) => (every ? clearInterval(id) : clearTimeout(id))); this.timers = []; }
    _ready() { return typeof root.Peer === 'function'; }

    /** Host a room. Retries with a new code if the id is taken. */
    host(attempt) {
      if (!this._ready()) return this.h.onError('The multiplayer library could not load. Check your connection and reload.');
      attempt = attempt || 0; this.role = 'host'; this.code = newCode();
      this.h.onStatus('Opening room ' + this.code + '...');
      const peer = (this.peer = new root.Peer(PREFIX + this.code, { debug: 0 }));
      this._t(() => { if (!peer.open && this.peer === peer && !this.closed) { this.h.onError('Could not reach the PeerJS server. Check your connection and try again.'); this.close(); } }, CONNECT_TIMEOUT);
      peer.on('open', () => { if (this.peer === peer) this.h.onStatus('ready'); this.h.onRoom && this.h.onRoom(this.code); });
      peer.on('connection', (c) => {
        if (this.conn && this.conn.open) { c.on('open', () => { try { c.send({ type: 'SYNC_STATE', error: 'This room is already full.', full: true }); } catch (e) { /* ignore */ } setTimeout(() => c.close(), 300); }); return; }
        this._attach(c);
      });
      peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && attempt < 4) { try { peer.destroy(); } catch (e) { /* ignore */ } this._clear(); this.host(attempt + 1); return; }
        if (this.closed) return;
        this.h.onError(err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed' ? 'Lost contact with the PeerJS server. Try again in a moment.' : 'Multiplayer error: ' + (err.type || err.message));
      });
      peer.on('disconnected', () => { if (!this.closed && !this.connected) { try { peer.reconnect(); } catch (e) { /* ignore */ } } });
    }

    /** Join an existing room by 4-letter code. */
    join(code) {
      code = cleanCode(code);
      if (!validCode(code)) return this.h.onError('Room codes are 4 letters, like WXYZ.');
      if (!this._ready()) return this.h.onError('The multiplayer library could not load. Check your connection and reload.');
      this.role = 'guest'; this.code = code; this.h.onStatus('Connecting to room ' + code + '...');
      const peer = (this.peer = new root.Peer({ debug: 0 }));
      let settled = false;
      const fail = (m) => { if (settled || this.closed) return; settled = true; this.h.onError(m); this.close(); };
      this._t(() => fail('Could not connect to room ' + code + '. The host may have left, or a firewall is blocking the connection.'), CONNECT_TIMEOUT + 6000);
      peer.on('open', () => {
        const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        c.on('open', () => { settled = true; });
        this._attach(c);
      });
      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') return fail('No room "' + code + '" found. Check the code, or ask your friend to create the room again.');
        if (this.connected) return;
        fail(err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed' ? 'Could not reach the PeerJS server. Check your connection and try again.' : 'Multiplayer error: ' + (err.type || err.message));
      });
    }

    _attach(c) {
      this.conn = c;
      c.on('open', () => {
        this.connected = true; this.lastSeen = Date.now();
        this._t(() => {
          if (!this.connected) return;
          if (Date.now() - this.lastSeen > DEAD_AFTER) return this._lost('Your opponent stopped responding.');
          this.send({ type: 'PING' });
        }, PING_EVERY, true);
        this.h.onOpen();
      });
      c.on('data', (raw) => {
        this.lastSeen = Date.now();
        let m = raw; if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch (e) { return; } }
        if (!m || typeof m.type !== 'string') return;
        if (!(this.role === 'host' ? FROM_GUEST : FROM_HOST).has(m.type)) return;
        if (m.type === 'PING') return;
        this.h.onMessage(m);
      });
      c.on('close', () => this._lost('Your opponent left the match.'));
      c.on('error', () => this._lost('The connection to your opponent was lost.'));
    }
    _lost(reason) { if (this.closed || !this.connected) return; this.connected = false; this._clear(); this.h.onClose(reason); }

    send(msg) { try { if (this.conn && this.conn.open) { this.conn.send(msg); return true; } } catch (e) { /* ignore */ } return false; }

    close() {
      this.closed = true; this.connected = false; this._clear();
      try { this.conn && this.conn.close(); } catch (e) { /* ignore */ }
      try { this.peer && this.peer.destroy(); } catch (e) { /* ignore */ }
      this.conn = null; this.peer = null;
    }
  }

  const api = { DuelNet, PREFIX, newCode, cleanCode, validCode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DUELNET = api;
})(typeof window !== 'undefined' ? window : globalThis);
