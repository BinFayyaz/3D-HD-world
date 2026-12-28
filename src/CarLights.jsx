import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { env, isDark } from './env.js';

// Headlight beam: a cone that is bright at the lamp and fades to nothing at the far end.
const beam = new THREE.ConeGeometry(2.4, 16, 20, 8, true);
{
  const uv = beam.attributes.uv, colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) colors.fill(Math.pow(uv.getY(i), 2), i * 3, i * 3 + 3);
  beam.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Lamps of one car. `lights` is a mutable { head, brake, reverse } object read every frame;
// without it the car simply follows the time of day.
export default function CarLights({ w, l, lights }) {
  const root = useRef();
  const mats = useRef({ head: [], tail: [], reverse: [], beam: [] });
  const add = (kind, i) => (m) => { mats.current[kind][i] = m; };

  useFrame(() => {
    const on = lights ? lights.head : isDark();
    const brake = !!lights?.brake, reverse = !!lights?.reverse;
    const M = mats.current;
    for (const m of M.head) m?.color.set(on ? '#fff7d6' : '#6f7580');
    for (const m of M.tail) m?.color.set(brake ? '#ff5a48' : on ? '#8f0c1e' : '#45060f');
    for (const m of M.reverse) m?.color.set(reverse ? '#ffffff' : '#3a3f48');
    for (const m of M.beam) if (m) { m.visible = on; m.opacity = 0.06 + env.night * 0.22; }
    for (const o of root.current.children) if (o.name === 'tail') o.scale.y = brake ? 1.5 : 1;
  });

  const x = w / 2 - 0.35;
  return (
    <group ref={root}>
      {[-1, 1].map((s, i) => (
        <React.Fragment key={s}>
          <mesh position={[s * x, 0.62, l / 2 + 0.01]}><boxGeometry args={[0.45, 0.14, 0.05]} /><meshBasicMaterial ref={add('head', i)} toneMapped={false} /></mesh>
          <mesh name="tail" position={[s * x, 0.66, -l / 2 - 0.01]}><boxGeometry args={[0.5, 0.12, 0.05]} /><meshBasicMaterial ref={add('tail', i)} toneMapped={false} /></mesh>
          <mesh position={[s * (x - 0.4), 0.66, -l / 2 - 0.01]}><boxGeometry args={[0.2, 0.1, 0.05]} /><meshBasicMaterial ref={add('reverse', i)} toneMapped={false} /></mesh>
          <mesh geometry={beam} position={[s * 0.62, 0.6, 10.2]} rotation={[-Math.PI / 2, 0, 0]}>
            <meshBasicMaterial ref={add('beam', i)} vertexColors color="#fff2d0" transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
}
