// Shared environment state: env.t is the time of day (0 = midnight, 0.5 = noon),
// env.night is 0 in daylight and 1 at deep night. Written by <Sky/>, read by cars and traffic.
export const env = { t: 0.26, night: 1 };
export const CYCLE = 240; // seconds for a full day/night cycle
