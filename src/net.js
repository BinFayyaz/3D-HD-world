import { create } from 'zustand';

// Where each room drops you in the district.
export const SPAWNS = { downtown: [0, 20, 0], docks: [-120, 120, 0] };
export const ROOM_LABELS = { downtown: 'DOWNTOWN', docks: 'DOCKS' };

let socket = null;

export const useNet = create((set, get) => ({
  status: 'off', id: null, room: 'downtown', players: [], error: '',
  connect: ({ room, name, car, color }) => {
    get().disconnect();
    set({ status: 'connecting', room, players: [], error: '' });
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const q = new URLSearchParams({ room, name: name || 'DRIVER', car, color });
    const ws = new WebSocket(`${proto}://${location.host}/mp?${q}`);
    socket = ws;
    ws.onopen = () => { if (socket === ws) set({ status: 'on' }); };
    ws.onmessage = (e) => {
      if (socket !== ws) return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      const s = get();
      if (m.t === 'welcome') set({ id: m.id, players: (m.players || []).filter(Boolean) });
      else if (m.t === 'join') set({ players: [...s.players.filter((p) => p.id !== m.p.id), m.p] });
      else if (m.t === 'leave') set({ players: s.players.filter((p) => p.id !== m.id) });
      else if (m.t === 'p') set({ players: s.players.map((p) => (p.id === m.id ? { ...p, x: m.x, z: m.z, h: m.h } : p)) });
      else if (m.t === 'full') { set({ status: 'off', error: 'That room is full' }); ws.close(); }
    };
    ws.onerror = () => { if (socket === ws) set({ error: 'Could not reach the multiplayer server' }); };
    ws.onclose = () => { if (socket === ws) { socket = null; set({ status: 'off', players: [], id: null }); } };
  },
  disconnect: () => {
    const ws = socket; socket = null;
    if (ws) { try { ws.close(); } catch { /* already closed */ } }
    set({ status: 'off', players: [], id: null, error: '' });
  },
  send: (msg) => { if (socket && socket.readyState === 1) socket.send(JSON.stringify(msg)); },
}));

export const sendState = (x, z, h) => useNet.getState().send({ t: 's', x, z, h });
