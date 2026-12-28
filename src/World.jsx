import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Sky from './sky.jsx';
import { env } from './env.js';
import { buildings, roadLines, BLOCK, ROAD, MIN, MAX } from './world.js';

// One facade tile, painted twice: walls and glass for daylight, lit windows for the night glow.
function facadeTextures() {
  const paint = (wall, pane) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
    for (let y = 4; y < 64; y += 8) for (let x = 4; x < 64; x += 8) { g.fillStyle = pane(); g.fillRect(x, y, 4, 5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
  };
  return {
    day: paint('#c4c8d0', () => (Math.random() < 0.3 ? '#6f8fae' : '#34465c')),
    lit: paint('#000000', () => (Math.random() < 0.45 ? (Math.random() < 0.5 ? '#ffd98a' : '#7dd3fc') : '#0b0e16')),
  };
}

function Buildings() {
  const tex = useMemo(facadeTextures, []);
  const items = useMemo(() => buildings.map((b) => {
    const geo = new THREE.BoxGeometry(b.hw * 2, b.h, b.hd * 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(b.hw, b.hd) * 0.5, uv.getY(i) * b.h * 0.12);
    return { ...b, geo };
  }), []);
  const walls = useRef([]);
  useFrame(() => { for (const m of walls.current) if (m) m.emissiveIntensity = env.night * 0.9; }); // windows light up after dark
  return items.map((b, i) => (
    <group key={i} position={[b.x, 0, b.z]}>
      <mesh geometry={b.geo} position={[0, b.h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial ref={(m) => { walls.current[i] = m; }} map={tex.day} emissiveMap={tex.lit} emissive="#ffffff" emissiveIntensity={0.9} color={new THREE.Color(b.shade, b.shade, b.shade + 0.08)} roughness={0.6} metalness={0.3} />
      </mesh>
      {b.neon && (
        <>
          <mesh position={[0, b.h + 0.15, 0]}><boxGeometry args={[b.hw * 2 + 0.3, 0.3, b.hd * 2 + 0.3]} /><meshBasicMaterial color={b.neon} toneMapped={false} /></mesh>
          <mesh position={[0, 5, b.hd + 0.06]}><boxGeometry args={[b.hw * 1.2, 1.2, 0.1]} /><meshBasicMaterial color={b.neon} toneMapped={false} /></mesh>
        </>
      )}
    </group>
  ));
}

function Roads() {
  const dashes = useMemo(() => {
    const out = [];
    for (const l of roadLines) for (let t = -178; t <= 178; t += 8) { out.push([l, t, 0]); out.push([t, l, 1]); }
    return out;
  }, []);
  const ref = React.useRef();
  React.useLayoutEffect(() => {
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler();
    dashes.forEach(([a, b, o], i) => {
      e.set(0, o ? Math.PI / 2 : 0, 0); q.setFromEuler(e);
      m.compose(new THREE.Vector3(a, 0.03, b), q, new THREE.Vector3(1, 1, 1)); ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [dashes]);
  const span = (MAX - MIN + 1) * BLOCK;
  const blocks = []; for (let i = MIN; i <= MAX; i++) for (let j = MIN; j <= MAX; j++) blocks.push([i * BLOCK + BLOCK / 2, j * BLOCK + BLOCK / 2, i === -1 && j === -1]);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[span + 120, span + 120]} /><meshStandardMaterial color="#2c3038" roughness={0.6} metalness={0.1} /></mesh>
      {blocks.map(([x, z, park], i) => (
        <mesh key={i} position={[x, 0.1, z]} receiveShadow><boxGeometry args={[BLOCK - ROAD, 0.2, BLOCK - ROAD]} /><meshStandardMaterial color={park ? '#2f5a35' : '#5a5f6b'} roughness={0.9} /></mesh>
      ))}
      <instancedMesh ref={ref} args={[null, null, dashes.length]}>
        <boxGeometry args={[0.3, 0.02, 3.5]} /><meshBasicMaterial color="#f5d142" />
      </instancedMesh>
    </>
  );
}

export default function World({ quality }) {
  return (
    <>
      <fog attach="fog" args={['#0a0d1f', 60, 330]} />
      <Sky quality={quality} />
      <Roads />
      <Buildings />
    </>
  );
}
