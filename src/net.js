import { create } from 'zustand';
import { playHorn } from './audio.js';

// Where each room drops you in the district.
export const SPAWNS = { downtown: [0, 20, 0], docks: [-120, 120, 0] };
export const ROOM_LABELS = { downtown: 'DOWNTOWN', docks: 'DOCKS' };

let socket = null;

export const useNet = create((set, get) => ({
  status: 'off', id: null, room: 'downtown', players: [], error: '', notice: '',
  chat: [], races: [], race: null, racePlayers: {},
  connect: ({ room, name, car, color }) => {
    get().disconnect();
    set({ status: 'connecting', room, players: [], error: '', notice: '', chat: [], race: null, racePlayers: {} });
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const q = new URLSearchParams({ room, name: name || 'DRIVER', car, color });
    const ws = new WebSocket(`${proto}://${location.host}/mp?${q}`);
    socket = ws;
    ws.onopen = () => { if (socket === ws) set({ status: 'on' }); };
    ws.onmessage = (e) => {
      if (socket !== ws) return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      const s = get();
      if (m.t === 'welcome') set({ id: m.id, players: (m.players || []).filter(Boolean), chat: m.chat || [], races: m.races || [] });
      else if (m.t === 'join') set({ players: [...s.players.filter((p) => p.id !== m.p.id), m.p] });
      else if (m.t === 'leave') set({ players: s.players.filter((p) => p.id !== m.id), racePlayers: without(s.racePlayers, m.id) });
      else if (m.t === 'p') set({ players: s.players.map((p) => (p.id === m.id ? { ...p, x: m.x, z: m.z, h: m.h, l: m.l } : p)) });
      else if (m.t === 'rp') set({ racePlayers: { ...s.racePlayers, [m.id]: { ...(s.racePlayers[m.id] || {}), id: m.id, name: m.name, car: m.car, color: m.color, x: m.x, z: m.z, h: m.h, l: m.l, lap: m.lap, cp: m.cp, finished: m.finished } } });
      else if (m.t === 'chat') set({ chat: [...s.chat, m].slice(-60) });
      else if (m.t === 'races') set({ races: m.list || [] });
      else if (m.t === 'race') set({ race: m.race });
      else if (m.t === 'raceStart') set({ race: { ...(s.race || {}), started: true }, racePlayers: {} });
      else if (m.t === 'raceDone') set({ notice: `${m.name} finished in ${m.time == null ? '—' : m.time.toFixed(2) + 's'}` });
      else if (m.t === 'raceGone') set({ race: null, racePlayers: {} });
      else if (m.t === 'err') set({ error: m.text });
      else if (m.t === 'horn') playHorn(0.5);
      else if (m.t === 'full') { set({ status: 'off', error: 'That room is full' }); ws.close(); }
    };
    ws.onerror = () => { if (socket === ws) set({ error: 'Could not reach the multiplayer server' }); };
    ws.onclose = () => { if (socket === ws) { socket = null; set({ status: 'off', players: [], racePlayers: {}, id: null, race: null }); } };
  },
  disconnect: () => {
    const ws = socket; socket = null;
    if (ws) { try { ws.close(); } catch { /* already closed */ } }
    set({ status: 'off', players: [], racePlayers: {}, id: null, error: '', race: null, chat: [] });
  },
  send: (msg) => { if (socket && socket.readyState === 1) socket.send(JSON.stringify(msg)); },
  say: (text) => { if (text && text.trim()) get().send({ t: 'chat', text: text.trim().slice(0, 160) }); },
  listRaces: () => get().send({ t: 'races' }),
  createRace: (pub) => { set({ error: '', notice: '' }); get().send({ t: 'raceCreate', public: !!pub }); },
  joinRace: (id, code) => { set({ error: '', notice: '' }); get().send({ t: 'raceJoin', id, code: code || '' }); },
  startRace: () => get().send({ t: 'raceStart' }),
  leaveRace: () => { get().send({ t: 'raceLeave' }); set({ race: null, racePlayers: {}, notice: '' }); },
  progress: (cp, lap) => get().send({ t: 'raceProgress', cp, lap }),
  finish: (time) => get().send({ t: 'raceFinish', time }),
  horn: () => get().send({ t: 'horn' }),
}));

const without = (obj, id) => { const o = { ...obj }; delete o[id]; return o; };

// Lights travel as one small number: 1 = headlights, 2 = brakes, 4 = reverse.
const packLights = (l) => (l.head ? 1 : 0) | (l.brake ? 2 : 0) | (l.reverse ? 4 : 0);
export const unpackLights = (n) => ({ head: !!(n & 1), brake: !!(n & 2), reverse: !!(n & 4) });

export const sendState = (x, z, h, lights) => useNet.getState().send({ t: 's', x, z, h, l: packLights(lights) });
