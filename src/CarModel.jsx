import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CARS } from './data.js';
import { env } from './env.js';

// Fake headlight beams: cheap cones that fade in at night (no extra lights per car).
function Beams() {
  const refs = useRef([]);
  useFrame(() => {
    const on = env.night > 0.15;
    for (const m of refs.current) { if (!m) continue; m.visible = on; m.material.opacity = 0.04 + env.night * 0.2; }
  });
  return [-1, 1].map((s, i) => (
    <mesh key={s} ref={(m) => { refs.current[i] = m; }} position={[s * 0.62, 0.6, 10.2]} rotation={[-Math.PI / 2, 0, 0]}>
      <coneGeometry args={[2.4, 16, 10, 1, true]} />
      <meshBasicMaterial color="#fff2d0" transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  ));
}

export default function CarModel({ id, color, finish = 'gloss' }) {
  const c = CARS[id];
  const [w, h, l] = c.dims; const [cw, ch, cl] = c.cabin;
  const mat = { gloss: [0.25, 0.3], metallic: [0.3, 0.85], matte: [0.85, 0.05] }[finish];
  const body = <meshStandardMaterial color={color} roughness={mat[0]} metalness={mat[1]} />;
  const wx = w / 2 - 0.08, wz = l / 2 - 0.85;
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[w, h, l]} />{body}</mesh>
      <mesh position={[0, 0.55 + h / 2 + ch / 2 - 0.02, -0.2]} castShadow><boxGeometry args={[cw, ch, cl]} /><meshStandardMaterial color="#0b1220" roughness={0.1} metalness={0.9} /></mesh>
      <mesh position={[0, 0.55 + h / 2 + 0.12, l / 2 - 0.5]}><boxGeometry args={[w - 0.2, 0.05, 1.2]} />{body}</mesh>
      <mesh position={[0, 1.15 + (c.id === 'phantom' ? 0.15 : 0.25), -l / 2 + 0.2]}><boxGeometry args={[w - 0.1, 0.06, 0.4]} /><meshStandardMaterial color="#0b0f18" /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={'h' + s} position={[s * (w / 2 - 0.35), 0.62, l / 2 + 0.01]}><boxGeometry args={[0.45, 0.14, 0.05]} /><meshBasicMaterial color="#fff7d6" toneMapped={false} /></mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={'t' + s} position={[s * (w / 2 - 0.35), 0.66, -l / 2 - 0.01]}><boxGeometry args={[0.5, 0.12, 0.05]} /><meshBasicMaterial color="#ff1133" toneMapped={false} /></mesh>
      ))}
      <mesh position={[0, 0.22, 0]}><boxGeometry args={[w - 0.1, 0.05, l - 0.3]} /><meshBasicMaterial color={color} toneMapped={false} opacity={0.0} transparent /></mesh>
      <Beams />
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => (
        <group key={i} name={'wheel'} position={[sx * wx, 0.36, sz * wz]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.36, 0.36, 0.28, 18]} /><meshStandardMaterial color="#0a0a0a" roughness={0.9} /></mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[sx * 0.02, 0, 0]}><cylinderGeometry args={[0.22, 0.22, 0.3, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.25} /></mesh>
        </group>
      ))}
    </group>
  );
}
