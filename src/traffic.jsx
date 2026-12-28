import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import CarModel from './CarModel.jsx';
import { BLOCK, ROAD } from './world.js';
import { live } from './store.js';
import { env, isDark } from './env.js';

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // +z, +x, -z, -x
const RIGHT = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // right-hand side vector per direction
const LANE = 3.5, TURN_R = 3.5, HALF = ROAD / 2, WALK = HALF + 1.8, BOUND = 120;
const ACCEL = 5, BRAKE = 14, PHASE = [8, 1.5, 8, 1.5]; // green NS, amber NS, green EW, amber EW
const LAMP = ['#ff2d3d', '#ffb020', '#22ff88'];
const NODES = [-120, -60, 0, 60, 120];
const PAINT = [['kaze', '#e11d48', 'gloss'], ['vortex', '#3b82f6', 'metallic'], ['phantom', '#111827', 'matte'], ['kaze', '#22c55e', 'metallic'], ['vortex', '#f59e0b', 'gloss'], ['phantom', '#a855f7', 'metallic'], ['kaze', '#06b6d4', 'gloss'], ['vortex', '#f1f5f9', 'matte']];
const SPAWN = [[0, 0, -30], [1, 0, 30], [2, 60, -30], [3, -60, 30], [0, -120, 90], [1, 120, -90], [2, -60, -90], [3, 60, -90]]; // [dir, roadLine, along]

// live handles for debugging in development (see main.jsx)
export const traffic = { bots: [], peds: [], signals: [] };

// shared traffic-light state, advanced once per frame from Traffic's single useFrame
export const signals = [];
traffic.signals = signals;
for (const sx of [-120, 0, 120]) for (const sz of [-120, 0, 120]) signals.push({ x: sx, z: sz, phase: 0, greenNS: true, timer: (Math.abs(sx) + Math.abs(sz)) * 0.02 });

const sgnOf = (d) => (d <= 1 ? 1 : -1); // travel sign on the world axis
const uOf = (d, x, z) => (d === 0 ? z : d === 1 ? x : d === 2 ? -z : -x); // along-axis coordinate, always increasing
const nextNode = (u) => Math.floor(u / BLOCK) * BLOCK + BLOCK;

function inCone(x, z, fx, fz, reach, lat, ox, oz) {
  const dx = ox - x, dz = oz - z, f = dx * fx + dz * fz;
  return f > 0.4 && f < reach && Math.abs(dz * fx - dx * fz) < lat;
}

function signalAt(x, z) {
  for (const s of signals) if (Math.abs(s.x - x) < 1 && Math.abs(s.z - z) < 1) return s;
  return null;
}

function syncBot(b) {
  if (b.d === 0) { b.x = b.line - LANE; b.z = b.u; }
  else if (b.d === 1) { b.x = b.u; b.z = b.line + LANE; }
  else if (b.d === 2) { b.x = b.line + LANE; b.z = -b.u; }
  else { b.x = -b.u; b.z = b.line - LANE; }
  b.h = b.d * Math.PI * 0.5;
}

function syncPed(p) {
  if (p.d === 0) { p.x = p.c; p.z = p.u; }
  else if (p.d === 1) { p.x = p.u; p.z = p.c; }
  else if (p.d === 2) { p.x = p.c; p.z = -p.u; }
  else { p.x = -p.u; p.z = p.c; }
  p.h = p.d * Math.PI * 0.5;
}

function makeBots() {
  return SPAWN.map(([d, line, u], i) => {
    const b = { d, line, u, v: 6, h: d * Math.PI * 0.5, x: 0, z: 0, turn: -1, arc: null, node: nextNode(u), lights: { head: false, brake: false, reverse: false }, cruise: 12 + (i % 4) * 1.8, id: PAINT[i][0], color: PAINT[i][1], finish: PAINT[i][2] };
    syncBot(b); return b;
  });
}

function makePeds() {
  const out = [];
  for (let i = 0; i < 40; i++) {
    const d = i % 4, line = NODES[i % 5], c = line + (i % 2 ? 1 : -1) * WALK;
    const p = { d, line, c, u: ((i * 53) % 200) - 100, v: 1.1 + (i % 5) * 0.12, x: 0, z: 0, h: 0, node: 0 };
    p.node = Math.floor((p.u + WALK) / BLOCK) * BLOCK + BLOCK;
    syncPed(p); out.push(p);
  }
  return out;
}

// straight / left / right, never a U-turn, never towards the edge of the city
function pickTurn(b) {
  const C = b.node, L = (b.d + 1) % 4, R = (b.d + 3) % 4;
  const okS = Math.abs(C + BLOCK) <= BOUND;
  const okL = Math.abs(b.line + BLOCK * sgnOf(L)) <= BOUND;
  const okR = Math.abs(b.line + BLOCK * sgnOf(R)) <= BOUND;
  const r = Math.random() * ((okS ? 1 : 0) + (okL ? 1 : 0) + (okR ? 1 : 0) || 1);
  const nd = okS && r < 1 ? b.d : okL && r < (okS ? 2 : 1) ? L : okR ? R : b.d;
  return nd === b.d ? 0 : nd === L ? 1 : 2;
}

function startArc(b, right) {
  const [rx, rz] = RIGHT[b.d], s = right ? 1 : -1;
  const cx = b.x + rx * TURN_R * s, cz = b.z + rz * TURN_R * s;
  const a0 = Math.atan2(b.z - cz, b.x - cx);
  b.arc = { cx, cz, a0, a: a0, sweep: s * Math.PI * 0.5, nd: right ? (b.d + 3) % 4 : (b.d + 1) % 4, line: sgnOf(b.d) * b.node, pline: b.line };
}

function stepBot(b, dt, bots, peds) {
  const [fx, fz] = DIRS[b.d];
  const C = b.node, dist = C - b.u;
  let want = b.cruise;
  if (!b.arc && dist > 0 && dist < 22) {
    const s = signalAt(b.d === 1 ? C : b.d === 3 ? -C : b.line, b.d === 0 ? C : b.d === 2 ? -C : b.line);
    if (s) {
      const green = b.d === 0 || b.d === 2 ? s.greenNS : !s.greenNS;
      if (!green && dist > (b.v * b.v) / (2 * BRAKE) + 3) want = 0; // stop only if we still can
    }
    if (b.turn > 0 && dist < 18) want = Math.min(want, 7.5);
  }
  if (inCone(b.x, b.z, fx, fz, 11, 3.4, live.x, live.z)) want = 0;
  for (const o of peds) if (inCone(b.x, b.z, fx, fz, 11, 3.4, o.x, o.z)) { want = 0; break; }
  for (const o of bots) if (o !== b && inCone(b.x, b.z, fx, fz, 11, 3.4, o.x, o.z)) { want = 0; break; }
  b.v += Math.max(-BRAKE * dt, Math.min(ACCEL * dt, want - b.v));
  if (b.v < 0) b.v = 0;
  b.lights.head = isDark(); b.lights.brake = want === 0 || b.v > want + 0.3;

  if (b.arc) {
    const A = b.arc, end = A.a0 + A.sweep;
    A.a += Math.sign(A.sweep) * (b.v / TURN_R) * dt;
    const done = A.sweep > 0 ? A.a >= end : A.a <= end;
    if (done) A.a = end;
    b.x = A.cx + TURN_R * Math.cos(A.a); b.z = A.cz + TURN_R * Math.sin(A.a);
    b.h = Math.atan2(-Math.sin(A.a) * Math.sign(A.sweep), Math.cos(A.a) * Math.sign(A.sweep));
    if (done) {
      b.d = A.nd; b.line = A.line; b.node = sgnOf(A.nd) * A.pline + BLOCK; b.turn = -1;
      b.u = uOf(b.d, b.x, b.z); b.arc = null;
    }
    return;
  }
  b.u += b.v * dt;
  if (b.turn < 0 && b.u >= C - 14) b.turn = pickTurn(b);
  if (b.turn === 0 && b.u >= C) { b.node = C + BLOCK; b.turn = -1; }
  else if (b.turn === 1 && b.u >= C) { b.u = C; syncBot(b); startArc(b, false); }
  else if (b.turn === 2 && b.u >= C - HALF) { b.u = C - HALF; syncBot(b); startArc(b, true); }
  syncBot(b);
}

function stepPed(p, dt, bots) {
  const [fx, fz] = DIRS[p.d];
  let blocked = inCone(p.x, p.z, fx, fz, 6, 2.6, live.x, live.z);
  // only give way to cars that are actually moving, so a queued car cannot freeze a walker
  if (!blocked) for (const b of bots) if (b.v > 0.6 && inCone(p.x, p.z, fx, fz, 6, 2.6, b.x, b.z)) { blocked = true; break; }
  if (!blocked) { p.u += p.v * dt; syncPed(p); }
  const C = p.node;
  if (p.u < C - WALK) return;
  const L = (p.d + 1) % 4, R = (p.d + 3) % 4;
  const okS = Math.abs(C + BLOCK) <= BOUND;
  const okL = Math.abs(p.line + BLOCK * sgnOf(L)) <= BOUND;
  const okR = Math.abs(p.line + BLOCK * sgnOf(R)) <= BOUND;
  const r = Math.random() * ((okS ? 1 : 0) + (okL ? 1 : 0) + (okR ? 1 : 0) || 1);
  const nd = okS && r < 1 ? p.d : okL && r < (okS ? 2 : 1) ? L : okR ? R : p.d;
  if (nd === p.d) { p.node = C + BLOCK; return; }
  const line = sgnOf(p.d) * C; // corner: keep the world position, swap axes
  p.c = nd === 0 || nd === 2 ? p.x : p.z;
  p.d = nd; p.line = line;
  p.u = uOf(nd, p.x, p.z);
  p.node = Math.floor((p.u + WALK) / BLOCK) * BLOCK + BLOCK;
  syncPed(p);
}

export default function Traffic() {
  const lamps = useRef([]), botRefs = useRef([]), beams = useRef([]), pedBody = useRef(), pedHead = useRef();
  const bots = useMemo(makeBots, []), peds = useMemo(makePeds, []);
  traffic.bots = bots; traffic.peds = peds;
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) }), []);

  const writePeds = () => {
    const body = pedBody.current, head = pedHead.current;
    if (!body || !head) return;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      tmp.e.set(0, p.h, 0); tmp.q.setFromEuler(tmp.e);
      tmp.p.set(p.x, 0.72, p.z); tmp.m.compose(tmp.p, tmp.q, tmp.s); body.setMatrixAt(i, tmp.m);
      tmp.p.set(p.x, 1.58, p.z); tmp.m.compose(tmp.p, tmp.q, tmp.s); head.setMatrixAt(i, tmp.m);
    }
    body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(writePeds, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    for (const s of signals) {
      s.timer += dt;
      while (s.timer >= PHASE[s.phase]) { s.timer -= PHASE[s.phase]; s.phase = (s.phase + 1) & 3; }
      s.greenNS = s.phase === 0;
    }
    const lm = lamps.current;
    for (let i = 0; i < signals.length; i++) {
      const ph = signals[i].phase;
      if (!lm[i * 3]) continue;
      lm[i * 3].emissiveIntensity = ph === 2 ? 2.4 : 0.03;
      lm[i * 3 + 1].emissiveIntensity = ph === 1 || ph === 3 ? 2.4 : 0.03;
      lm[i * 3 + 2].emissiveIntensity = ph === 0 ? 2.4 : 0.03;
    }
    for (const p of peds) stepPed(p, dt, bots);
    for (const b of bots) stepBot(b, dt, bots, peds);
    writePeds();
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i], g = botRefs.current[i];
      if (g) { g.position.set(b.x, 0, b.z); g.rotation.y = b.h; }
      const beam = beams.current[i];
      if (beam) beam.opacity = env.night * 0.35;
    }
  });

  return (
    <>
      {signals.map((s, i) => (
        <group key={'s' + i} position={[s.x + HALF + 2, 0, s.z + HALF + 2]} rotation={[0, -Math.PI * 0.75, 0]}>
          <mesh position={[0, 2.4, 0]}><cylinderGeometry args={[0.13, 0.15, 4.8, 6]} /><meshStandardMaterial color="#2b3140" roughness={0.7} metalness={0.4} /></mesh>
          <mesh position={[0, 4.9, 0]}><boxGeometry args={[0.6, 1.75, 0.32]} /><meshStandardMaterial color="#141924" roughness={0.5} /></mesh>
          {LAMP.map((c, k) => (
            <mesh key={k} position={[0, 5.5 - k * 0.52, 0.19]}>
              <sphereGeometry args={[0.18, 10, 8]} />
              <meshStandardMaterial ref={(m) => { if (m) lamps.current[i * 3 + k] = m; }} color={c} emissive={c} emissiveIntensity={0.03} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      <instancedMesh ref={pedBody} args={[null, null, peds.length]} frustumCulled={false}>
        <capsuleGeometry args={[0.27, 0.86, 4, 8]} /><meshStandardMaterial color="#8b93a7" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={pedHead} args={[null, null, peds.length]} frustumCulled={false}>
        <sphereGeometry args={[0.21, 10, 8]} /><meshStandardMaterial color="#e7c9a8" roughness={0.7} />
      </instancedMesh>
      {bots.map((b, i) => (
        <group key={'b' + i} position={[b.x, 0, b.z]} rotation={[0, b.h, 0]}
          ref={(el) => { if (el) { botRefs.current[i] = el; el.traverse((o) => { o.castShadow = false; }); } }}>
          <CarModel id={b.id} color={b.color} finish={b.finish} lights={b.lights} />
          <mesh position={[0, 0.34, 3.6]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.6, 8]} />
            <meshBasicMaterial ref={(m) => { if (m) beams.current[i] = m; }} color="#fff0c0" transparent opacity={0} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
      ))}
    </>
  );
}
