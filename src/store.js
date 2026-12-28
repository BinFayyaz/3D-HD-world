import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CARS } from './data.js';

export const useStore = create(
  persist(
    (set, get) => ({
      cash: 2000, xp: 0, owned: ['kaze'], selected: 'kaze',
      paints: { kaze: { color: '#e11d48', finish: 'gloss' }, vortex: { color: '#3b82f6', finish: 'metallic' }, phantom: { color: '#111827', finish: 'matte' } },
      best: {}, quality: 'high', started: false,
      driverName: 'DRIVER', mpRoom: 'downtown',
      screen: 'menu', pendingEvent: null, worldMode: 'free',
      go: (screen) => set({ screen }),
      setDriverName: (driverName) => set({ driverName: driverName.slice(0, 14) }),
      setMpRoom: (mpRoom) => set({ mpRoom }),
      startWorld: (pendingEvent = null) => set({ screen: 'world', pendingEvent, started: true, worldMode: 'free' }),
      startRaceWorld: () => set({ screen: 'world', pendingEvent: null, started: true, worldMode: 'race' }),
      select: (id) => get().owned.includes(id) && set({ selected: id }),
      buy: (id) => {
        const { cash, owned } = get(); const c = CARS[id];
        if (owned.includes(id) || cash < c.price) return false;
        set({ cash: cash - c.price, owned: [...owned, id], selected: id }); return true;
      },
      paint: (id, p) => set({ paints: { ...get().paints, [id]: { ...get().paints[id], ...p } } }),
      setQuality: (quality) => set({ quality }),
      award: (eventId, time, cash, xp) => {
        const b = get().best[eventId];
        set({ cash: get().cash + cash, xp: get().xp + xp, best: { ...get().best, [eventId]: b ? Math.min(b, time) : time } });
      },
    }),
    { name: 'hotcars-save', partialize: ({ screen, pendingEvent, worldMode, ...s }) => s }
  )
);
// live.head: null = automatic headlights, true/false = switched by the driver
// mutable per-frame game state shared between the 3D loop and the HUD
export const live = { speed: 0, rpm: 0, gear: 1, nitro: 100, cam: 0, x: 0, z: 0, h: 0, head: null, lights: { head: false, brake: false, reverse: false }, race: { status: 'idle', eventId: null, count: 3, time: 0, cp: 0, total: 0, result: null }, cp: null, event: null, mp: null };
