// HOT CARS multiplayer relay: rooms of drivers, position fan-out, no authority over physics.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.MP_PORT || 3001);
const ROOMS = new Set(['downtown', 'docks']);
const MAX_PER_ROOM = 12;
const rooms = new Map();
let nextId = 1;

const clean = (v, n) => String(v ?? '').replace(/[^\w \-.]/g, '').trim().slice(0, n);
const num = (v) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const roomOf = (room) => { if (!rooms.has(room)) rooms.set(room, new Map()); return rooms.get(room); };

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
    x: 0, z: 0, h: 0,
  };
  ws.alive = true;
  ws.p = p;
  players.set(p.id, ws);
  send(ws, { t: 'welcome', id: p.id, room, players: [...players.values()].filter((w) => w !== ws).map((w) => w.p) });
  for (const w of players.values()) if (w !== ws) send(w, { t: 'join', p });
  console.log(`[mp] ${p.name} joined ${room} (${players.size} online)`);

  ws.on('message', (buf) => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (!m || m.t !== 's') return;
    const x = num(m.x), z = num(m.z), h = num(m.h);
    if (x === null || z === null || h === null) return;
    p.x = Math.max(-400, Math.min(400, x));
    p.z = Math.max(-400, Math.min(400, z));
    p.h = h;
    for (const w of players.values()) if (w !== ws) send(w, { t: 'p', id: p.id, x: p.x, z: p.z, h: p.h });
  });
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => {
    players.delete(p.id);
    for (const w of players.values()) send(w, { t: 'leave', id: p.id });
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
