/* Drillion 2P: network relay (TURN) settings.

   WHY THIS EXISTS: two players on different networks often cannot connect directly (home routers with strict NAT,
   school/office firewalls, mobile data). A TURN server relays their traffic when that happens. There is no free TURN
   server that works without an account: the old shared "openrelayproject" credentials no longer work.

   SET-UP (free, about 3 minutes, no credit card; 20 GB/month of relay traffic is plenty for this game):
     1. Sign up at https://dashboard.metered.ca/signup?tool=turnserver
     2. In the dashboard, open "TURN Server" -> copy your app name (the part before .metered.live) and an API key.
     3. Paste them below. The API key is designed to be used in browser code, so it is fine on GitHub Pages.
   Anything else works too: put any {urls, username, credential} TURN entries in `iceServers`. */
window.DRILLION_ICE = {
  metered: { app: 'drillion', apiKey: '43fc6f4b80897d58d8c15706468c9332beeb' },  // credential-scoped key: safe in front-end code
  iceServers: [
    // { urls: 'turn:your.turn.host:443?transport=tcp', username: '...', credential: '...' },
  ],
};
