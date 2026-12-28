// Shared environment state: env.t is the time of day (0 = midnight, 0.5 = noon),
// env.night is 0 in daylight and 1 at deep night. Written by <Sky/>, read by cars and traffic.
export const env = { t: 0.26, night: 1, skipTo: null };
export const CYCLE = 240; // seconds for a full day/night cycle

export const isDark = () => env.night > 0.15;
// Fast-forward to noon or midnight, whichever is the other half of the day.
export const skipDayNight = () => { env.skipTo = isDark() ? 0.5 : 0; };

export function advanceClock(dt) {
  if (env.skipTo === null) { env.t = (env.t + dt / CYCLE) % 1; return; }
  const left = (env.skipTo - env.t + 1) % 1, step = dt * 0.25;
  if (step >= left) { env.t = env.skipTo; env.skipTo = null; } else env.t = (env.t + step) % 1;
}
