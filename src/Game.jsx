import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import World from './World.jsx';
import CarModel from './CarModel.jsx';
import { CARS, EVENTS } from './data.js';
import { useStore, live } from './store.js';
import { buildings, LIM } from './world.js';
import RemoteCars from './RemoteCars.jsx';
import RaceTrack from './RaceTrack.jsx';
import Traffic from './traffic.jsx';
import { useNet, sendState, SPAWNS } from './net.js';
import { TRACK, gridSlot, CP_RADIUS } from './race.js';
import { env, isDark, skipDayNight } from './env.js';
import { playHorn } from './audio.js';
import { newCar, placeCar, stepCar } from './physics.js';

export const keys = new Set();
const SPAWN = [0, 20, 0];

function startEvent(id) {
  const e = EVENTS[id]; live.event = e;
  live.race = { status: 'countdown', eventId: id, count: 3, time: 0, cp: 0, total: e.cps.length, result: null, t0: 0 };
  live.cp = e.cps[0];
}
export function stopEvent() { live.event = null; live.cp = null; live.race = { status: 'idle', eventId: null, count: 3, time: 0, cp: 0, total: 0, result: null }; }
export function launchEvent(id) { live.resetTo = EVENTS[id].start; startEvent(id); }

// Peer cars we can bump into: free-roam drivers, or race rivals in a race.
function peerCars() {
  const net = useNet.getState();
  return live.mp ? Object.values(net.racePlayers).filter((p) => p && p.x != null) : net.players.filter((p) => p && p.x != null);
}

function PlayerCar() {
  const group = useRef(); const wheels = useRef(null); const netAcc = useRef(0); const head = useRef(); const tail = useRef();
  const aim = useMemo(() => new THREE.Object3D(), []); // what the headlights point at, carried by the car
  const worldMode = useStore((s) => s.worldMode);
  const spawn = worldMode === 'race' ? gridSlot(0) : useNet.getState().status === 'on' ? SPAWNS[useNet.getState().room] || SPAWN : SPAWN;
  const s = useRef({ ...newCar(...spawn), yaw: 0, rot: 0, pitch: 0, roll: 0 });
  const { selected, paints } = useStore();
  const p = paints[selected]; const spec = CARS[selected];

  useEffect(() => {
    const dn = (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      keys.add(e.code);
      if (e.code === 'KeyC') live.cam = (live.cam + 1) % 3;
      if (e.code === 'KeyR') live.resetTo = live.mp ? gridSlot(mySlot()) : live.event ? live.event.start : [SPAWN[0], SPAWN[1], 0];
      if (e.code === 'KeyL' && !e.repeat) live.head = !live.lights.head;
      if (e.code === 'KeyN' && !e.repeat) skipDayNight();
      if (e.code === 'KeyH' && !e.repeat) { playHorn(0.9); useNet.getState().horn(); }
    };
    const up = (e) => keys.delete(e.code);
    const mm = (e) => { if (e.buttons & 1) s.current.yaw = Math.max(-2, Math.min(2, s.current.yaw - e.movementX * 0.01)); };
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up); window.addEventListener('pointermove', mm);
    const pe = useStore.getState().pendingEvent; if (pe) { launchEvent(pe); useStore.setState({ pendingEvent: null }); }
    if (useNet.getState().status === 'on') live.resetTo = useNet.getState().race ? gridSlot(mySlot()) : spawn;
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('pointermove', mm); keys.clear(); };
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05); const S = s.current; const g = group.current; if (!g) return;
    if (live.resetTo) { const [x, z, h] = live.resetTo; placeCar(S, x, z, h || 0); live.resetTo = null; }
    const R = live.race; const M = live.mp;
    const frozen = (R.status === 'countdown' || R.status === 'finished') || (M && M.status === 'countdown');
    const K = (c) => keys.has(c); const up = (K('KeyW') || K('ArrowUp')) && !frozen, dn = (K('KeyS') || K('ArrowDown')) && !frozen;
    const steerIn = (K('KeyA') || K('ArrowLeft') ? 1 : 0) - (K('KeyD') || K('ArrowRight') ? 1 : 0);
    const hb = K('Space');
    const car = stepCar(S, { throttle: up, brake: dn, handbrake: hb, nitro: K('ShiftLeft') || K('ShiftRight'), steer: steerIn }, spec, dt);
    const { vf } = car;
    const nfx = Math.sin(S.h), nfz = Math.cos(S.h), nrx = -Math.cos(S.h);
    // collisions (circle vs building boxes, world bounds)
    for (const b of buildings) {
      const cx = Math.max(b.x - b.hw, Math.min(S.x, b.x + b.hw)), cz = Math.max(b.z - b.hd, Math.min(S.z, b.z + b.hd));
      const dx = S.x - cx, dz = S.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < 2.4 * 2.4 && (Math.abs(S.x - b.x) < b.hw + 3 && Math.abs(S.z - b.z) < b.hd + 3)) {
        let d = Math.sqrt(d2), nx, nz;
        if (d < 1e-4) { nx = S.x < b.x ? -1 : 1; nz = 0; d = 0; } else { nx = dx / d; nz = dz / d; }
        S.x += nx * (2.4 - d); S.z += nz * (2.4 - d);
        const vn = S.vx * nx + S.vz * nz; if (vn < 0) { S.vx -= 1.35 * vn * nx; S.vz -= 1.35 * vn * nz; S.vx *= 0.85; S.vz *= 0.85; }
      }
    }
    // collisions with other drivers' cars: push apart, lose the speed going into them
    for (const o of peerCars()) {
      const dx = S.x - o.x, dz = S.z - o.z; const d = Math.hypot(dx, dz); const min = 4.1;
      if (d < min && d > 1e-4) {
        const nx = dx / d, nz = dz / d;
        S.x = o.x + nx * min; S.z = o.z + nz * min;
        const vn = S.vx * nx + S.vz * nz;
        if (vn < 0) { S.vx -= 1.25 * vn * nx; S.vz -= 1.25 * vn * nz; }
        S.vx *= 0.82; S.vz *= 0.82;
      }
    }
    if (Math.abs(S.x) > LIM) { S.x = Math.sign(S.x) * LIM; S.vx *= -0.3; } if (Math.abs(S.z) > LIM) { S.z = Math.sign(S.z) * LIM; S.vz *= -0.3; }

    const spd = Math.hypot(S.vx, S.vz);
    g.position.set(S.x, 0, S.z);
    // weight transfer: nose dives under braking, squats under power, body leans out of the turn
    const settle = 1 - Math.exp(-8 * dt);
    S.pitch += ((car.braking ? 0.04 * S.pedal : up ? -0.02 : 0) - S.pitch) * settle;
    S.roll += (S.steer * Math.min(1, spd / 30) * (0.04 + S.drift * 0.03) - S.roll) * settle;
    g.rotation.set(S.pitch, S.h, S.roll, 'YXZ');
    if (!wheels.current) { wheels.current = []; g.traverse((o) => { if (o.name === 'wheel') wheels.current.push(o); }); }
    S.rot += vf * dt / 0.36; wheels.current.forEach((w) => { if (w.position.z > 0) w.rotation.y = S.steer * 0.45; w.children.forEach((c) => (c.rotation.x = S.rot)); });

    // lights: automatic after dark until L overrides them; the override ends once it matches again
    if (live.head === isDark()) live.head = null;
    Object.assign(live.lights, { head: live.head ?? isDark(), brake: car.braking || hb, reverse: car.reversing });
    if (head.current) head.current.intensity = live.lights.head ? 150 + env.night * 1500 : 0;
    if (tail.current) tail.current.intensity = live.lights.brake ? 2 + env.night * 7 : 0;

    // camera
    const cam = state.camera; const mode = live.cam;
    S.yaw *= Math.exp(-1.5 * dt * (keys.size ? 1 : 0.4));
    if (mode === 0) {
      const slide = spd > 5 ? Math.atan2(car.vl, Math.abs(vf)) * 0.5 : 0; // look partly along the slide
      const a = S.h + S.yaw - slide, back = 8.5 + spd * 0.03;
      const tx = S.x - Math.sin(a) * back, tz = S.z - Math.cos(a) * back;
      cam.position.lerp(new THREE.Vector3(tx, 3.6 + spd * 0.01, tz), 1 - Math.exp(-7 * dt));
      cam.lookAt(S.x + nfx * 5, 1.2, S.z + nfz * 5);
      cam.fov += ((62 + (car.boost ? 14 : 0) + spd * 0.2) - cam.fov) * Math.min(1, 4 * dt);
    } else if (mode === 1) {
      cam.position.set(S.x + nfx * 0.9, 1.55, S.z + nfz * 0.9); cam.lookAt(S.x + nfx * 20 + nrx * -S.yaw * 4, 1.4, S.z + nfz * 20); cam.fov = 75;
    } else {
      const a = S.h + 0.9 + state.clock.elapsedTime * 0.2;
      cam.position.lerp(new THREE.Vector3(S.x + Math.sin(a) * 9, 2.2, S.z + Math.cos(a) * 9), 1 - Math.exp(-4 * dt)); cam.lookAt(S.x, 1, S.z); cam.fov = 50;
    }
    cam.updateProjectionMatrix();

    // multiplayer: publish our transform ~12 times a second
    if (useNet.getState().status === 'on') { netAcc.current += dt; if (netAcc.current >= 0.08) { netAcc.current = 0; sendState(S.x, S.z, S.h, live.lights); } }

    // HUD data
    const kmh = spd * 3.6; const gearTop = spec.top / 6; const gear = vf < -0.5 ? 'R' : Math.min(6, 1 + Math.floor(Math.abs(vf) / gearTop));
    const frac = gear === 'R' ? Math.min(1, -vf / (spec.top * 0.3)) : Math.min(1, Math.abs(vf) / gearTop - (gear - 1));
    Object.assign(live, { speed: kmh, gear, rpm: Math.min(1, 0.25 + frac * 0.7 + (up ? 0.05 : 0)), nitro: S.nitro, x: S.x, z: S.z, h: S.h });

    // multiplayer race: countdown, checkpoint gates, laps, finish
    if (M) {
      if (M.status === 'countdown') { M.t0 += dt; if (M.t0 >= 3.6) { M.status = 'running'; M.time = 0; } }
      else if (M.status === 'running') {
        M.time += dt;
        const c = TRACK.cps[M.cp];
        if (c && Math.hypot(S.x - c[0], S.z - c[1]) < CP_RADIUS) {
          M.cp++;
          if (M.cp >= TRACK.cps.length) {
            M.cp = 0; M.lap++;
            if (M.lap > M.laps) { M.status = 'finished'; M.result = { time: M.time }; useNet.getState().finish(M.time); }
          }
          useNet.getState().progress(M.cp, M.lap);
        }
      }
    }

    // solo event logic
    if (!M) {
      if (R.status === 'countdown') {
        R.t0 = (R.t0 || 0) + dt; R.count = 3 - Math.floor(R.t0); if (R.t0 >= 3.6) { R.status = 'running'; R.time = 0; }
      } else if (R.status === 'running') {
        R.time += dt; const e = live.event; const c = e.cps[R.cp];
        if (Math.hypot(S.x - c[0], S.z - c[1]) < 14) {
          R.cp++;
          if (R.cp >= e.cps.length) {
            R.status = 'finished'; const beat = R.time <= e.target;
            const cash = e.reward + (beat ? e.bonus : 0), xp = beat ? 600 : 300;
            const prevBest = useStore.getState().best[e.id];
            useStore.getState().award(e.id, R.time, cash, xp);
            R.result = { time: R.time, cash, xp, beat, record: !prevBest || R.time < prevBest }; live.cp = null;
          } else live.cp = e.cps[R.cp];
        }
      }
    }
  });

  return (
    <group ref={group} position={[SPAWN[0], 0, SPAWN[1]]}>
      <CarModel id={selected} color={p.color} finish={p.finish} lights={live.lights} />
      <primitive object={aim} position={[0, 0, 18]} />
      <spotLight ref={head} target={aim} position={[0, 1.1, 2.2]} angle={0.5} penumbra={0.8} intensity={0} distance={90} color="#fff2d0" />
      <pointLight ref={tail} position={[0, 0.8, -3.2]} intensity={0} distance={9} color="#ff1a30" />
    </group>
  );
}

function mySlot() {
  const net = useNet.getState();
  const me = net.race && net.race.members.find((m) => m.id === net.id);
  return me ? me.slot : 0;
}

function Checkpoint() {
  const ref = useRef();
  useFrame((st) => {
    const m = ref.current; if (!m) return; m.visible = !!live.cp;
    if (live.cp) { m.position.set(live.cp[0], 6, live.cp[1]); m.rotation.y = st.clock.elapsedTime; m.scale.setScalar(1 + Math.sin(st.clock.elapsedTime * 4) * 0.05); }
  });
  return (
    <group ref={ref} visible={false}>
      <mesh><cylinderGeometry args={[13, 13, 12, 24, 1, true]} /><meshBasicMaterial color="#00e5ff" transparent opacity={0.22} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} /></mesh>
      <mesh position={[0, -5.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[13, 0.25, 8, 40]} /><meshBasicMaterial color="#ff2d95" toneMapped={false} /></mesh>
    </group>
  );
}

export default function Game() {
  const quality = useStore((s) => s.quality);
  const worldMode = useStore((s) => s.worldMode);

  // begin a multiplayer race once the host starts it
  useEffect(() => {
    if (worldMode !== 'race') return;
    const begin = () => {
      const net = useNet.getState();
      if (!net.race || !net.race.started) return;
      live.mp = { status: 'countdown', t0: 0, time: 0, cp: 0, lap: 1, laps: TRACK.laps, result: null };
      live.resetTo = gridSlot(mySlot());
    };
    begin();
    const unsub = useNet.subscribe((st) => { if (st.race && st.race.started && !live.mp) begin(); });
    return () => { unsub(); live.mp = null; };
  }, [worldMode]);

  return (
    <Canvas shadows={quality === 'high'} dpr={quality === 'high' ? [1, 2] : 1} camera={{ position: [0, 4, 30], fov: 62, far: 700 }} gl={{ antialias: quality === 'high', toneMapping: THREE.ACESFilmicToneMapping }}>
      <World quality={quality} />
      <Traffic />
      <PlayerCar />
      <RemoteCars race={worldMode === 'race'} />
      {worldMode === 'race' && <RaceTrack />}
      <Checkpoint />
    </Canvas>
  );
}
