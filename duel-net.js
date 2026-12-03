/* Drillion 2P duel transport: PeerJS (WebRTC) on the default public PeerJS cloud server.
   Protocol (JSON over the data channel):
     host -> guest  { type:'START_GAME', pack:{name,emoji}, first:'host'|'guest', state }
     guest -> host  { type:'SUBMIT_GUESS', word }
     host -> guest  { type:'SYNC_STATE', guesses, currentTurn, winner, ...state, error? }
     either -> host { type:'PLAY_AGAIN' }   (guest asks; host also sends it to tell guest a new match begins,
                                              immediately followed by START_GAME)
     both           { type:'PING' }         (keep-alive so a vanished opponent is noticed quickly)
   The answer lists never leave the host: state only holds guesses, scores, the prompt text and, after the match, a reveal.
   Nothing is ever sent before a data channel's 'open' event: the host's first send happens in the UI's onOpen handler,
   which _attach() only calls from conn.on('open'). */
(function (root) {
  const PREFIX = 'krillion-duel-';
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they read like 1 and 0
  const SERVER_TIMEOUT = 15000;    // reaching the PeerJS signalling server
  const HANDSHAKE_TIMEOUT = 15000; // WebRTC data channel handshake once the peers know about each other
  const RELAY_HINT_AFTER = 5000;   // still negotiating after this long: say a relay is being tried
  const PING_EVERY = 3000, DEAD_AFTER = 10000;

  /* NAT traversal. STUN finds each side's public address; TURN relays traffic when a direct path is impossible
     (symmetric NAT, corporate firewalls, mobile data). Ports 80/443 and the tcp transport get through most firewalls.
     NOTE: the shared "openrelayproject" credentials are a free community account and may be rate-limited or retired.
     If relay connections fail, add your own TURN entries via window.DRILLION_ICE_SERVERS (set before this script loads). */
  const ICE_SERVERS = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  ];
  const iceServers = () => ICE_SERVERS.concat(Array.isArray(root.DRILLION_ICE_SERVERS) ? root.DRILLION_ICE_SERVERS : []);
  /** Options for both `new Peer(...)` calls. secure:true = TLS (wss/https) signalling, required on an https page. */
  const peerOptions = () => ({ debug: 2, secure: true, config: { iceServers: iceServers() } });

  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const validCode = (s) => /^[A-Z]{4}$/.test(s);

  /** Which message types each side may receive. Anything else is ignored. */
  const FROM_GUEST = new Set(['SUBMIT_GUESS', 'PLAY_AGAIN', 'PING']);
  const FROM_HOST = new Set(['START_GAME', 'SYNC_STATE', 'PLAY_AGAIN', 'PING']);

  const SERVER_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed']);
  function describe(err) {
    const t = (err && err.type) || '';
    if (SERVER_ERRORS.has(t)) return 'Could not reach the PeerJS matchmaking server. Check your internet connection and try again.';
    if (t === 'ssl-unavailable') return 'A secure (HTTPS) connection to the matchmaking server is required but unavailable.';
    if (t === 'browser-incompatible') return 'This browser does not support WebRTC, which 2-player mode needs.';
    if (t === 'webrtc') return 'The direct connection failed: a firewall or NAT blocked it and no relay could be reached. Try again, or switch network.';
    return 'Multiplayer error: ' + (t || (err && err.message) || 'unknown');
  }

  class DuelNet {
    /** handlers: onStatus(text), onNote(text) [host: progress while waiting], onRoom(code), onOpen(), onMessage(msg), onClose(reason), onError(text) */
    constructor(handlers) {
      this.h = handlers; this.peer = null; this.conn = null; this.role = null; this.code = '';
      this.lastSeen = 0; this.timers = []; this.closed = false; this.connected = false;
    }
    _t(fn, ms, every) { const id = every ? setInterval(fn, ms) : setTimeout(fn, ms); this.timers.push([id, every]); return id; }
    _clear() { this.timers.forEach(([id, every]) => (every ? clearInterval(id) : clearTimeout(id))); this.timers = []; }
    _ready() { return typeof root.Peer === 'function'; }
    _note(m) { if (!this.closed && this.h.onNote) this.h.onNote(m); }

    /** Host a room. Retries with a new code if the id is taken. */
    host(attempt) {
      if (!this._ready()) return this.h.onError('The multiplayer library could not load. Check your connection and reload.');
      attempt = attempt || 0; this.role = 'host'; this.code = newCode();
      this.h.onStatus('Opening room ' + this.code + '...');
      const peer = (this.peer = new root.Peer(PREFIX + this.code, peerOptions()));
      this._t(() => { if (!peer.open && this.peer === peer && !this.closed) { this.h.onError('Connection timed out after ' + SERVER_TIMEOUT / 1000 + 's reaching the PeerJS server. Try again.'); this.close(); } }, SERVER_TIMEOUT);
      peer.on('open', () => { if (this.peer === peer) this.h.onStatus('ready'); this.h.onRoom && this.h.onRoom(this.code); });
      peer.on('connection', (c) => {
        // nothing is sent until the channel is open
        if (this.conn && this.conn.open) {
          c.on('open', () => { try { c.send({ type: 'SYNC_STATE', error: 'This room is already full.', full: true }); } catch (e) { /* ignore */ } setTimeout(() => c.close(), 300); });
          return;
        }
        this._note('Player 2 found. Establishing the connection...');
        this._attach(c, (why) => { if (this.conn === c) this.conn = null; this._note(why + ' Still waiting: ask them to try again.'); });
      });
      peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && attempt < 4) { try { peer.destroy(); } catch (e) { /* ignore */ } this._clear(); this.host(attempt + 1); return; }
        if (this.closed || this.connected) return; // a running match lives on the data channel; a signalling hiccup is not fatal
        this.h.onError(describe(err));
      });
      // lost the signalling server while waiting: reconnect so the room code stays valid
      peer.on('disconnected', () => { if (!this.closed && !this.connected) { this._note('Reconnecting to the matchmaking server...'); try { peer.reconnect(); } catch (e) { /* ignore */ } } });
    }

    /** Join an existing room by 4-letter code. */
    join(code) {
      code = cleanCode(code);
      if (!validCode(code)) return this.h.onError('Room codes are 4 letters, like WXYZ.');
      if (!this._ready()) return this.h.onError('The multiplayer library could not load. Check your connection and reload.');
      this.role = 'guest'; this.code = code; this.h.onStatus('Contacting the matchmaking server...');
      const peer = (this.peer = new root.Peer(peerOptions()));
      let settled = false;
      const fail = (m) => { if (settled || this.closed) return; settled = true; this.h.onError(m); this.close(); };
      this._t(() => { if (!peer.open) fail('Connection timed out after ' + SERVER_TIMEOUT / 1000 + 's reaching the PeerJS server. Try again.'); }, SERVER_TIMEOUT);
      peer.on('open', () => {
        this.h.onStatus('Looking for room ' + code + '...');
        const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        this._t(() => fail('Connection timed out after ' + HANDSHAKE_TIMEOUT / 1000 + 's. The host may have left, or a firewall is blocking the connection. Try again.'), HANDSHAKE_TIMEOUT);
        this._t(() => { if (!c.open && !settled) this.h.onStatus('Establishing relay connection...'); }, RELAY_HINT_AFTER);
        this._attach(c, (why) => fail(why + ' Try again.'), () => { settled = true; });
      });
      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') return fail('Room not found: "' + code + '". Check the code, or ask your friend to create the room again.');
        if (this.connected) return;
        fail(describe(err));
      });
    }

    /** Wire up a data connection. onEarlyFail(reason) runs if it errors/closes BEFORE the channel opens. */
    _attach(c, onEarlyFail, onOpened) {
      this.conn = c;
      let opened = false, failed = false;
      const early = (why) => { if (opened || failed) return; failed = true; try { c.close(); } catch (e) { /* ignore */ } if (onEarlyFail) onEarlyFail(why); };
      c.on('open', () => {
        if (opened || failed) return;
        opened = true; this.connected = true; this.lastSeen = Date.now(); if (onOpened) onOpened();
        this._t(() => {
          if (!this.connected) return;
          if (Date.now() - this.lastSeen > DEAD_AFTER) return this._lost('Your opponent stopped responding.');
          this.send({ type: 'PING' });
        }, PING_EVERY, true);
        this.h.onOpen(); // the UI moves to "Connected / In game" only from here
      });
      if (this.role === 'host') this._t(() => { if (!opened) early('The connection did not complete in ' + HANDSHAKE_TIMEOUT / 1000 + 's.'); }, HANDSHAKE_TIMEOUT);
      c.on('iceStateChanged', (st) => {
        if (st === 'failed') early('The network blocked the connection (ICE failed).');
        else if (st === 'checking' && !opened && this.role === 'guest') this.h.onStatus('Negotiating a connection with the host...');
      });
      c.on('data', (raw) => {
        this.lastSeen = Date.now();
        let m = raw; if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch (e) { return; } }
        if (!m || typeof m.type !== 'string') return;
        if (!(this.role === 'host' ? FROM_GUEST : FROM_HOST).has(m.type)) return;
        if (m.type === 'PING') return;
        this.h.onMessage(m);
      });
      c.on('close', () => { if (!opened) early('The connection closed before it finished opening.'); else this._lost('Your opponent left the match.'); });
      c.on('error', (err) => { if (!opened) early('Connection error' + (err && err.type ? ' (' + err.type + ')' : '') + '.'); else this._lost('The connection to your opponent was lost.'); });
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

  const api = { DuelNet, PREFIX, newCode, cleanCode, validCode, iceServers, peerOptions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DUELNET = api;
})(typeof window !== 'undefined' ? window : globalThis);
