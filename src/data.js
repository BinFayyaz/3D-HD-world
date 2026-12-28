export const CARS = {
  kaze: { id: 'kaze', name: 'KAZE S13', price: 0, top: 48, accel: 20, grip: 7, nitro: 1.0, dims: [1.9, 0.6, 4.2], cabin: [1.5, 0.5, 2.0], blurb: 'Balanced drift-friendly starter.' },
  vortex: { id: 'vortex', name: 'VORTEX GT', price: 12000, top: 58, accel: 26, grip: 8, nitro: 1.2, dims: [2.0, 0.55, 4.5], cabin: [1.6, 0.45, 1.8], blurb: 'Fast, planted grand tourer.' },
  phantom: { id: 'phantom', name: 'PHANTOM R', price: 30000, top: 68, accel: 32, grip: 9, nitro: 1.5, dims: [2.1, 0.5, 4.7], cabin: [1.6, 0.4, 1.6], blurb: 'Low, wide and brutally quick.' },
};
export const PAINTS = ['#e11d48', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#ec4899', '#f1f5f9', '#111827'];
export const FINISHES = ['gloss', 'metallic', 'matte'];
export const EVENTS = {
  drag: { id: 'drag', name: 'Drag Strip', type: 'Drag race', desc: '300 m straight-line sprint down Main Avenue.', start: [0, 160, Math.PI], cps: [[0, -140]], target: 8.5, reward: 1500, bonus: 1000 },
  street: { id: 'street', name: 'Downtown Dash', type: 'Street race', desc: 'Point-to-point run through 5 checkpoints.', start: [-180, -120, 0], cps: [[-180, 120], [0, 120], [0, -60], [120, -60], [120, -120]], target: 55, reward: 2500, bonus: 1500 },
};
export const levelOf = (xp) => 1 + Math.floor(xp / 1000);
