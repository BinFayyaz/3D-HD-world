// The race circuit: a rectangle loop around four city blocks, driven anti-clockwise.
// Start line sits on the road at z = 120 heading -x; checkpoints are road intersections.
export const TRACK = {
  id: 'city-loop',
  name: 'CITY LOOP',
  laps: 2,
  start: [0, 120, -Math.PI / 2],
  cps: [[-120, 120], [-120, 0], [-120, -120], [0, -120], [120, -120], [120, 0], [120, 120], [0, 120]],
};

// Grid slots behind the start line, two per row.
export function gridSlot(i) {
  const row = Math.floor(i / 2);
  const side = i % 2 ? 1 : -1;
  return [8 + row * 9, 120 + side * 3.5, -Math.PI / 2];
}

export const CP_RADIUS = 15;
