import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Stars } from '@react-three/drei';
import { env, advanceClock } from './env.js';
import { live } from './store.js';

const C = (hex) => new THREE.Color(hex);
const SKY = { night: C('#070914'), day: C('#8fb8e6'), dusk: C('#e07a4f') };
const FOG = { night: C('#0a0d1f'), day: C('#b7c9dd'), dusk: C('#c98a72') };
const SUN = { low: C('#ff9a52'), high: C('#fff4e0'), moon: C('#9db4ff') };
const AMBIENT = { night: C('#7f8cff'), day: C('#ffffff'), dusk: C('#ffb089') };
const SHADOW = 70; // metres around the player that cast shadows
const clamp = THREE.MathUtils.clamp;

// Advances the shared clock and drives sky, fog, sun, moon and the ambient light.
export default function Sky({ quality }) {
  const { scene } = useThree();
  const light = useRef(); const amb = useRef(); const hemi = useRef(); const stars = useRef(); const sun = useRef(); const moon = useRef();
  const target = useMemo(() => new THREE.Object3D(), []);
  const sky = useMemo(() => C('#070914'), []);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    advanceClock(Math.min(dt, 0.1));
    const a = (env.t - 0.25) * Math.PI * 2;
    const elev = Math.sin(a);
    const day = clamp(elev * 2.2, 0, 1);
    const dusk = clamp(1 - Math.abs(elev - 0.05) / 0.3, 0, 1) * 0.7;
    env.night = 1 - clamp((elev + 0.12) * 3, 0, 1);

    sky.copy(SKY.night).lerp(SKY.day, day).lerp(SKY.dusk, dusk);
    scene.background = sky;
    if (scene.fog) scene.fog.color.copy(FOG.night).lerp(FOG.day, day).lerp(FOG.dusk, dusk);

    // One shadow light: the sun by day, the moon by night. It is dark at the moment they swap.
    dir.set(Math.cos(a), elev, 0.4).normalize();
    sun.current.position.set(live.x, 0, live.z).addScaledVector(dir, 420);
    dir.set(-Math.cos(a), -elev, 0.4).normalize();
    moon.current.position.set(live.x, 0, live.z).addScaledVector(dir, 420);
    const up = elev > 0;
    dir.set(up ? Math.cos(a) : -Math.cos(a), Math.max(0.15, Math.abs(elev)), 0.4).normalize();
    target.position.set(live.x, 0, live.z);
    light.current.position.copy(target.position).addScaledVector(dir, 150);
    light.current.intensity = up ? day * 3 : clamp(-elev * 3, 0, 1) * 0.6;
    if (up) light.current.color.copy(SUN.low).lerp(SUN.high, day); else light.current.color.copy(SUN.moon);

    amb.current.intensity = 0.45 + day * 0.7 + dusk * 0.8;
    amb.current.color.copy(AMBIENT.night).lerp(AMBIENT.day, day).lerp(AMBIENT.dusk, dusk);
    hemi.current.intensity = 0.3 + day * 0.6 + dusk * 0.6;
    hemi.current.color.copy(AMBIENT.night).lerp(AMBIENT.day, day).lerp(AMBIENT.dusk, dusk);
    stars.current.visible = env.night > 0.2;
  });

  return (
    <>
      <ambientLight ref={amb} intensity={0.5} color="#7f8cff" />
      <hemisphereLight ref={hemi} args={['#6b7bff', '#1a1020', 0.4]} />
      <primitive object={target} />
      <directionalLight ref={light} target={target} intensity={0} castShadow={quality === 'high'} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.05}>
        <orthographicCamera attach="shadow-camera" args={[-SHADOW, SHADOW, SHADOW, -SHADOW, 1, 320]} />
      </directionalLight>
      <mesh ref={sun}><sphereGeometry args={[16, 20, 14]} /><meshBasicMaterial color="#ffe2a8" fog={false} toneMapped={false} /></mesh>
      <mesh ref={moon}><sphereGeometry args={[10, 20, 14]} /><meshBasicMaterial color="#dbe4ff" fog={false} toneMapped={false} /></mesh>
      <group ref={stars}><Stars radius={400} depth={50} count={quality === 'high' ? 2500 : 600} factor={6} fade /></group>
    </>
  );
}
