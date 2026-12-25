import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import CarModel from './CarModel.jsx';
import { useNet } from './net.js';

function nameTexture(name) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,10,24,0.75)'; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#00e5ff'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 61);
  g.fillStyle = '#e6ecff'; g.font = 'bold 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name.slice(0, 12), 128, 34);
  return c;
}

function RemoteCar({ p }) {
  const g = useRef(); const target = useRef({ x: p.x, z: p.z, h: p.h });
  useEffect(() => { target.current = { x: p.x, z: p.z, h: p.h }; }, [p.x, p.z, p.h]);
  const tex = React.useMemo(() => { const t = new THREE.CanvasTexture(nameTexture(p.name)); t.colorSpace = 'srgb'; return t; }, [p.name]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame((_, dt) => {
    const m = g.current; if (!m) return;
    const t = target.current; const k = 1 - Math.exp(-10 * Math.min(dt, 0.05));
    m.position.x += (t.x - m.position.x) * k; m.position.z += (t.z - m.position.z) * k;
    let dh = t.h - m.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); m.rotation.y += dh * k;
  });
  return (
    <group ref={g} position={[p.x, 0, p.z]} rotation={[0, p.h, 0]}>
      <CarModel id={p.car} color={p.color} finish="gloss" />
      <sprite position={[0, 3.1, 0]} scale={[5, 1.25, 1]}><spriteMaterial map={tex} transparent depthWrite={false} toneMapped={false} /></sprite>
    </group>
  );
}

export default function RemoteCars() {
  const players = useNet((s) => s.players);
  return players.map((p) => <RemoteCar key={p.id} p={p} />);
}
