import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRACK } from './race.js';
import { live } from './store.js';

function tangent(i) {
  const prev = i === 0 ? TRACK.start : TRACK.cps[i - 1];
  const next = TRACK.cps[(i + 1) % TRACK.cps.length];
  const dx = next[0] - prev[0], dz = next[1] - prev[1];
  const d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d];
}

function Gate({ at, dir, index }) {
  const ring = useRef(); const bar = useRef();
  const px = -dir[1], pz = dir[0]; // perpendicular
  useFrame((st) => {
    if (!ring.current) return;
    const active = !!live.mp && live.mp.cp === index;
    const pulse = active ? 1 + Math.sin(st.clock.elapsedTime * 4) * 0.08 : 1;
    ring.current.scale.setScalar(pulse);
    ring.current.rotation.z = st.clock.elapsedTime * 0.6;
    const color = active ? '#ff2d95' : '#00e5ff';
    const m = ring.current.children[0].material;
    m.color.set(color); m.opacity = active ? 0.9 : 0.3;
    if (bar.current) bar.current.material.color.set(color);
  });
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, Math.atan2(dir[0], dir[1]), 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 9, 0, 0]}>
          <mesh position={[0, 2.4, 0]}><boxGeometry args={[0.5, 4.8, 0.5]} /><meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} /></mesh>
          <mesh position={[0, 4.9, 0]}><boxGeometry args={[0.7, 0.3, 0.7]} /><meshBasicMaterial color="#00e5ff" toneMapped={false} /></mesh>
        </group>
      ))}
      <mesh ref={bar} position={[0, 5.2, 0]}><boxGeometry args={[18.5, 0.35, 0.5]} /><meshBasicMaterial color="#00e5ff" toneMapped={false} /></mesh>
      <group ref={ring} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh><ringGeometry args={[12.4, 13.4, 40]} /><meshBasicMaterial color="#00e5ff" transparent opacity={0.3} toneMapped={false} depthWrite={false} /></mesh>
      </group>
    </group>
  );
}

// Checkered start line and the checkpoint gates for the multiplayer circuit.
export default function RaceTrack() {
  const cells = React.useMemo(() => {
    const out = [];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) out.push([-5.5 + i, j]);
    return out;
  }, []);
  const [sx, sz] = TRACK.start;
  return (
    <group>
      {TRACK.cps.map((c, i) => <Gate key={i} at={c} dir={tangent(i)} index={i} />)}
      <group position={[sx, 0.06, sz]}>
        {cells.map(([x, j], i) => (
          <mesh key={i} position={[x, 0, (j ? 3.5 : 0) - 1.75]}><boxGeometry args={[1, 0.02, 3.5]} /><meshBasicMaterial color={(i + j) % 2 ? '#f8fafc' : '#111827'} /></mesh>
        ))}
      </group>
    </group>
  );
}
