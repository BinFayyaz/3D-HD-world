// HOT CARS multiplayer relay: free-roam rooms, race lobbies, chat and horns.
// It fans out positions and race state; it is not an authoritative game server.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.MP_PORT || 3001);
const ROOMS = new Set(['downtown', 'docks']);
const MAX_PER_ROOM = 12;
const MAX_RACE = 8;
const CHAT_KEEP = 40;
const rooms = new Map();
const races = new Map();
const chatLog = new Map();
let nextId = 1;
let nextRace = 1;

const clean = (v, n) => String(v ?? '').replace(/[^\w \-.!?,'"]/g, '').trim().slice(0, n);
const num = (v) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const roomOf = (room) => { if (!rooms.has(room)) rooms.set(room, new Map()); return rooms.get(room); };
const code = () => Math.random().toString(36).slice(2, 6).toUpperCase();
const raceOf = (ws) => (ws.p && ws.p.raceId ? races.get(ws.p.raceId) : null);

// Free roam: everyone cruising in the room. In a race: only that race's members.
function peers(ws) {
  const race = raceOf(ws);
  if (race) return [...race.members].filter((w) => w !== ws);
  return [...roomOf(ws.room).values()].filter((w) => w !== ws && !w.p.raceId);
}
const broadcast = (ws, msg, extra = []) => { for (const w of [...peers(ws), ...extra]) send(w, msg); };
const tell = (list, msg) => { for (const w of list) send(w, msg); };

function raceState(race) {
  const members = [...race.members].map((w) => w.p).sort((a, b) => a.slot - b.slot);
  return {
    t: 'race',
    race: {
      id: race.id, public: race.public, started: race.started, host: race.host.p.id,
      code: race.code,
      members: members.map((p) => ({ id: p.id, name: p.name, car: p.car, color: p.color, slot: p.slot, lap: p.lap, cp: p.cp, finished: p.finished, time: p.time })),
    },
  };
}
const raceSummary = (race) => ({ id: race.id, public: race.public, started: race.started, host: race.host.p.name, count: race.members.size, max: MAX_RACE });

function raceListUpdate() {
  for (const players of rooms.values()) {
    for (const w of players.values()) {
      if (w.p.raceId) continue;
      send(w, { t: 'races', list: [...races.values()].filter((r) => r.public && !r.started).map(raceSummary) });
    }
  }
}

function leaveRace(ws, quiet) {
  const race = raceOf(ws);
  if (!race) return;
  race.members.delete(ws);
  ws.p.raceId = null; ws.p.slot = 0; ws.p.lap = 0; ws.p.cp = 0; ws.p.finished = false; ws.p.time = null;
  if (race.members.size === 0) races.delete(race.id);
  else {
    if (race.host === ws) race.host = [...race.members][0];
    if (!quiet) tell([...race.members], raceState(race));
  }
  if (!quiet) send(ws, { t: 'raceGone' });
  raceListUpdate();
}

const server = http.createServer((req, res) => {
  if (req.url && req.url.startsWith('/health')) { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return; }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ server, path: '/mp' });

wss.on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://relay').searchParams;
  const room = ROOMS.has(q.get('room')) ? q.get('room') : 'downtown';
  const players = roomOf(room);
  if (players.size >= MAX_PER_ROOM) { send(ws, { t: 'full' }); ws.close(); return; }
  const p = {
    id: nextId++, name: clean(q.get('name'), 14) || 'DRIVER',
    car: clean(q.get('car'), 12) || 'kaze',
    color: /^#[0-9a-f]{6}$/i.test(q.get('color') || '') ? q.get('color') : '#e11d48',
    x: 0, z: 0, h: 0, l: 0, raceId: null, slot: 0, lap: 0, cp: 0, finished: false, time: null,
  };
  ws.alive = true; ws.p = p; ws.room = room; ws.lastChat = 0;
  players.set(p.id, ws);
  send(ws, { t: 'welcome', id: p.id, room, players: peers(ws).map((w) => w.p), chat: chatLog.get(room) || [], races: [...races.values()].filter((r) => r.public && !r.started).map(raceSummary) });
  broadcast(ws, { t: 'join', p });
  console.log(`[mp] ${p.name} joined ${room} (${players.size} online)`);

  ws.on('message', (buf) => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const race = raceOf(ws);

    if (m.t === 's') {
      const x = num(m.x), z = num(m.z), h = num(m.h);
      if (x === null || z === null || h === null) return;
      p.x = Math.max(-400, Math.min(400, x));
      p.z = Math.max(-400, Math.min(400, z));
      p.h = h;
      p.l = (num(m.l) ?? 0) & 7; // light flags, see src/net.js
      if (race) broadcast(ws, { t: 'rp', id: p.id, name: p.name, car: p.car, color: p.color, x: p.x, z: p.z, h: p.h, l: p.l, lap: p.lap, cp: p.cp, finished: p.finished });
      else broadcast(ws, { t: 'p', id: p.id, x: p.x, z: p.z, h: p.h, l: p.l });
      return;
    }

    if (m.t === 'chat') {
      const now = Date.now();
      if (now - ws.lastChat < 400) return;
      const text = clean(m.text, 160);
      if (!text) return;
      ws.lastChat = now;
      const msg = { t: 'chat', from: p.id, name: p.name, text, ts: now, race: race ? race.id : null };
      if (!race) {
        const log = chatLog.get(room) || [];
        log.push(msg); chatLog.set(room, log.slice(-CHAT_KEEP));
      }
      broadcast(ws, msg, [ws]);
      return;
    }

    if (m.t === 'horn') { broadcast(ws, { t: 'horn', id: p.id, name: p.name }); return; }

    if (m.t === 'races') { send(ws, { t: 'races', list: [...races.values()].filter((r) => r.public && !r.started).map(raceSummary) }); return; }

    if (m.t === 'raceCreate') {
      leaveRace(ws, true);
      const r = { id: 'r' + nextRace++, code: m.public ? null : code(), public: !!m.public, host: ws, members: new Set([ws]), started: false };
      races.set(r.id, r);
      p.raceId = r.id; p.slot = 0;
      send(ws, raceState(r));
      raceListUpdate();
      return;
    }

    if (m.t === 'raceJoin') {
      let r = races.get(String(m.id || ''));
      if (!r && m.code) r = [...races.values()].find((x) => x.code === String(m.code).toUpperCase() && !x.started);
      if (!r) { send(ws, { t: 'err', text: 'That lobby no longer exists' }); return; }
      if (r.started) { send(ws, { t: 'err', text: 'That race already started' }); return; }
      if (r.members.size >= MAX_RACE) { send(ws, { t: 'err', text: 'That lobby is full' }); return; }
      if (!r.public && String(m.code || '').toUpperCase() !== r.code) { send(ws, { t: 'err', text: 'Wrong lobby code' }); return; }
      leaveRace(ws, true);
      r.members.add(ws);
      p.raceId = r.id; p.slot = r.members.size - 1; p.lap = 0; p.cp = 0; p.finished = false; p.time = null;
      tell([...r.members], raceState(r));
      raceListUpdate();
      return;
    }

    if (m.t === 'raceLeave') { leaveRace(ws); return; }

    if (m.t === 'raceStart') {
      if (!race || race.host !== ws) { send(ws, { t: 'err', text: 'Only the host can start' }); return; }
      if (race.members.size < 2) { send(ws, { t: 'err', text: 'Need at least 2 drivers' }); return; }
      race.started = true;
      let i = 0;
      for (const w of race.members) { w.p.slot = i++; w.p.lap = 0; w.p.cp = 0; w.p.finished = false; w.p.time = null; }
      tell([...race.members], raceState(race));
      tell([...race.members], { t: 'raceStart', id: race.id });
      raceListUpdate();
      return;
    }

    if (m.t === 'raceProgress') {
      if (!race) return;
      const cp = num(m.cp), lap = num(m.lap);
      if (cp !== null) p.cp = Math.max(0, Math.round(cp));
      if (lap !== null) p.lap = Math.max(0, Math.round(lap));
      return;
    }

    if (m.t === 'raceFinish') {
      if (!race || p.finished) return;
      const t = num(m.time);
      p.finished = true; p.time = t === null ? null : Math.max(0, t);
      tell([...race.members], { t: 'raceDone', id: p.id, name: p.name, time: p.time });
      tell([...race.members], raceState(race));
      return;
    }
  });

  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => {
    leaveRace(ws, false);
    players.delete(p.id);
    broadcast(ws, { t: 'leave', id: p.id });
    console.log(`[mp] ${p.name} left ${room} (${players.size} online)`);
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    try { ws.ping(); } catch { /* closing */ }
  }
}, 15000);

server.listen(PORT, '0.0.0.0', () => console.log(`HOT CARS multiplayer relay listening on :${PORT}`));
