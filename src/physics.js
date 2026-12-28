// Car handling, free of rendering so it can be tuned and tested on its own.
// Units are metres, seconds and radians. Heading 0 faces +z; a positive steer turns left.

const ENGINE = 0.6;         // share of spec.accel that reaches the road
const FOOT_BRAKE = 34;      // m/s² at full pedal
const HAND_BRAKE = 9;       // m/s², rear wheels only
const DRIFT_GRIP = 1.5;     // sideways grip while sliding (spec.grip when planted)
const DRIFT_MIN_SPEED = 8;  // below this the handbrake just stops the car
const MAX_SLIP = 0.6;       // radians of slide before the steering stops adding more

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export const newCar = (x = 0, z = 0, h = 0) => ({
  x, z, h, vx: 0, vz: 0, nitro: 100,
  steer: 0, pedal: 0, yawRate: 0, drift: 0,
});

// Put the car somewhere at a standstill, keeping its nitro.
export const placeCar = (S, x, z, h = 0) => Object.assign(S, newCar(x, z, h), { nitro: S.nitro });

function engineAndBrakes(S, vf, input, spec, dt) {
  const boost = input.nitro && input.throttle && S.nitro > 0;
  S.nitro = boost ? Math.max(0, S.nitro - 25 * dt) : Math.min(100, S.nitro + 6 * dt);
  const braking = input.brake && !input.throttle && vf > 0.5;
  S.pedal += ((braking ? 1 : 0) - S.pedal) * ease(braking ? 9 : 16, dt); // brakes bite progressively

  const top = spec.top * (boost ? 1.3 : 1);
  if (input.throttle && vf < top) {
    // strong off the line, fading towards top speed; handbrake and wheelspin cost drive
    const pull = Math.max(0.06, 1 - Math.pow(Math.max(vf, 0) / top, 3));
    vf = Math.min(top, vf + spec.accel * ENGINE * (boost ? 1.8 : 1) * (input.handbrake ? 0.5 : 1) * (1 - 0.5 * S.drift) * pull * dt);
  } else if (braking) {
    vf = Math.max(0, vf - FOOT_BRAKE * S.pedal * dt);
  } else if (input.brake) {
    vf = Math.max(-spec.top * 0.3, vf - spec.accel * 0.4 * dt); // reverse
  } else {
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), (2.5 + Math.abs(vf) * 0.05 + vf * vf * 0.0015) * dt);
  }
  if (input.handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), HAND_BRAKE * dt);
  return { vf, boost, braking };
}

// Advances the car one step. input: { throttle, brake, handbrake, nitro: bool, steer: -1..1 }
export function stepCar(S, input, spec, dt) {
  let fx = Math.sin(S.h), fz = Math.cos(S.h);
  const along = S.vx * fx + S.vz * fz, across = S.vz * fx - S.vx * fz; // across > 0 slides right
  const { vf, boost, braking } = engineAndBrakes(S, along, input, spec, dt);
  S.vx = fx * vf - fz * across; S.vz = fz * vf + fx * across;

  // A slide starts on the handbrake and can be held on the throttle until the car straightens.
  const slip = Math.atan2(across, Math.abs(vf));
  const sliding = Math.abs(vf) > DRIFT_MIN_SPEED
    && ((input.handbrake && Math.abs(S.steer) > 0.2) || (S.drift > 0.3 && input.throttle && input.steer !== 0 && Math.abs(slip) > 0.05));
  S.drift += ((sliding ? 1 : 0) - S.drift) * ease(sliding ? 10 : 3, dt);

  // Turn the body. The velocity keeps its own direction, which is what makes the car slide.
  S.steer += (input.steer - S.steer) * ease(input.steer ? 7 : 11, dt);
  let turn = S.steer * (1.26 / (1 + Math.abs(vf) / 22)) * Math.min(1, Math.abs(vf) / 4) * Math.sign(vf || 1) * (1 + 0.6 * S.drift);
  if (turn * slip > 0) turn *= clamp(1 - (Math.abs(slip) - MAX_SLIP) / 0.3, 0, 1); // no spinning out
  S.yawRate += (turn - S.yawRate) * ease(10, dt);
  S.h += S.yawRate * dt;

  // Tyres pull the velocity back in line with the body, keeping most of the speed.
  fx = Math.sin(S.h); fz = Math.cos(S.h);
  let f = S.vx * fx + S.vz * fz, r = S.vz * fx - S.vx * fz;
  const speed = Math.hypot(f, r);
  r *= Math.exp(-(spec.grip + (DRIFT_GRIP - spec.grip) * S.drift) * dt);
  f += Math.sign(f) * (Math.sqrt(Math.max(0, speed * speed - r * r)) - Math.abs(f)) * 0.7;
  S.vx = fx * f - fz * r; S.vz = fz * f + fx * r;
  S.x += S.vx * dt; S.z += S.vz * dt;

  return { vf: f, vl: r, boost, braking, reversing: f < -0.3 };
}
