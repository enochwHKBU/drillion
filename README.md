# Drillion

A [Krillion.io](https://krillion.io)-inspired browser game with **customisable topics**. Name answers to a prompt ("Name a marine mammal") and the rarer your answer, the deeper you dive. Play solo or challenge a friend in a **2-player online duel**.

No build step and no backend: it's plain HTML/CSS/JavaScript that runs on any static host (e.g. GitHub Pages).

## Features

- **Solo dive** – 7 rounds, 25 seconds each. Answers are scored by rarity tier and converted into depth (10 m per point) through zones from *Sunlit shallows* to the *Drillion trench*.
- **Rarity tiers** – Plankton (10), Too Clever (15), Schooler (30), Rare (60), Deep Cut (85), One in a Drillion (100).
- **Forgiving matching** – accent/case/punctuation-insensitive, with aliases and stemming.
- **Built-in packs** – curated topics such as Ocean Life (`packs.js`).
- **Topic builder** – type any topic and Drillion builds prompts from Wikipedia categories, ranking answers by page views to assign tiers (`topics.js`).
- **Sharing** – export/import topic files (`drillion-topic` JSON), publish to a GitHub repo, and load shared topics from `topics/` (`share.js`).
- **2-player duel** – peer-to-peer over WebRTC using [PeerJS](https://peerjs.com). Players alternate turns (25 s each) over 3 prompts; the host is authoritative and answer lists never leave the host until the reveal.

## Run locally

```bash
npm start        # python -m http.server 8765
```

Then open <http://localhost:8765>. Any static file server works; Node is only needed to refresh the vendored PeerJS (`npm install && npm run vendor:peerjs`).

## Project layout

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css` | Page shell and styling |
| `app.js` | App shell: storage (`localStorage`), routing, home, topic builder, guide |
| `game.js` | Solo game loop: rounds, timer, scoring, depth meter, results |
| `engine.js` | Tiers, answer normalisation/matching, scoring (browser and Node) |
| `packs.js` | Built-in topic packs, answers ordered most → least familiar |
| `topics.js` | Wikipedia-based topic generator |
| `share.js` | Topic export/import and GitHub publishing |
| `duel.js` | Duel UI: lobby, match screen, rematch, disconnects |
| `duel-core.js` | Host-authoritative duel state (no DOM, no networking) |
| `duel-net.js` | PeerJS transport and message protocol |
| `duel-config.js` | TURN relay configuration |
| `topics/` | Shared topic files (`index.json` lists them) |
| `vendor/peerjs.min.js` | Vendored PeerJS 1.5.4 |

## Duel networking

Players on strict NATs or firewalls need a TURN relay. Configure one in `duel-config.js`, either with a free [Metered](https://dashboard.metered.ca/signup?tool=turnserver) app name and API key, or by adding your own `{urls, username, credential}` entries to `iceServers`. Invite links look like `…/?room=CODE`.

## Adding a shared topic

Build a topic in the app, export it, drop the JSON file in `topics/`, and add it to `topics/index.json`.

## License

Released under [CC0 1.0 Universal](LICENSE).
