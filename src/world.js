export const BLOCK = 60, ROAD = 14, MIN = -3, MAX = 2, LIM = 176;
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
const r = rng(42);
const NEON = ['#ff2d95', '#00e5ff', '#a855f7', '#ffd400', '#22ff88'];
export const buildings = [];
for (let i = MIN; i <= MAX; i++) for (let j = MIN; j <= MAX; j++) {
  if ((i === 0 && j === 0) || (i === -1 && j === -1)) continue; // plaza + park
  const cx = i * BLOCK + BLOCK / 2, cz = j * BLOCK + BLOCK / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const hw = 5 + r() * 4, hd = 5 + r() * 4;
    buildings.push({ x: cx + sx * 11, z: cz + sz * 11, hw, hd, h: 10 + Math.pow(r(), 1.6) * 60, shade: 0.35 + r() * 0.4, neon: r() < 0.45 ? NEON[Math.floor(r() * NEON.length)] : null });
  }
}
export const roadLines = []; for (let k = MIN; k <= MAX + 1; k++) roadLines.push(k * BLOCK);
