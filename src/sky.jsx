import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Stars } from '@react-three/drei';
import { env, CYCLE } from './env.js';

const NIGHT_SKY = new THREE.Color('#070914');
const DAY_SKY = new THREE.Color('#8fb8e6');
const NIGHT_FOG = new THREE.Color('#0a0d1f');
const DAY_FOG = new THREE.Color('#b7c9dd');

// Advances the shared clock and drives sky, fog and the two main lights.
export default function Sky({ quality }) {
  const { scene } = useThree();
  const sun = useRef(); const amb = useRef(); const hemi = useRef(); const stars = useRef();
  const sky = useRef(new THREE.Color('#070914'));
  const fog = useRef(new THREE.Color('#0a0d1f'));
  const clamp = THREE.MathUtils.clamp;

  useFrame((_, dt) => {
    env.t = (env.t + Math.min(dt, 0.1) / CYCLE) % 1;
    const a = (env.t - 0.25) * Math.PI * 2;
    const elev = Math.sin(a);
    const day = clamp(elev * 2.2, 0, 1);
    env.night = 1 - clamp((elev + 0.12) * 3, 0, 1);

    sky.current.copy(NIGHT_SKY).lerp(DAY_SKY, day);
    fog.current.copy(NIGHT_FOG).lerp(DAY_FOG, day);
    scene.background = sky.current;
    if (scene.fog) scene.fog.color.copy(fog.current);
    if (sun.current) {
      sun.current.position.set(Math.cos(a) * 120, Math.max(8, elev * 150), 60);
      sun.current.intensity = 0.12 + day * 2.2;
      sun.current.color.setHSL(0.11, 0.4 - day * 0.25, 0.55 + day * 0.25);
    }
    if (amb.current) amb.current.intensity = 0.45 + day * 0.7;
    if (hemi.current) hemi.current.intensity = 0.3 + day * 0.6;
    if (stars.current) stars.current.visible = env.night > 0.2;
  });

  return (
    <>
      <ambientLight ref={amb} intensity={0.5} color="#7f8cff" />
      <hemisphereLight ref={hemi} args={['#6b7bff', '#1a1020', 0.4]} />
      <directionalLight ref={sun} position={[80, 120, 40]} intensity={1.1} color="#a9b8ff" castShadow={quality === 'high'} shadow-mapSize={[1024, 1024]} />
      <group ref={stars}><Stars radius={400} depth={50} count={quality === 'high' ? 2500 : 600} factor={6} fade /></group>
    </>
  );
}
