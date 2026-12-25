import React, { useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import CarModel from './CarModel.jsx';
import { CARS, PAINTS, FINISHES, EVENTS, levelOf } from './data.js';
import { useStore } from './store.js';
import { useNet } from './net.js';

export function Menu() {
  const { go, startWorld, started, cash, xp } = useStore();
  const items = [
    started && ['CONTINUE', () => startWorld()], ['ENTER OPEN WORLD', () => startWorld()], ['MULTIPLAYER', () => go('lobby')], ['GARAGE', () => go('garage')], ['CAR DEALERSHIP', () => go('dealer')],
    ['RACE EVENTS', () => go('events')], ['LEADERBOARDS', () => go('boards')], ['SETTINGS', () => go('settings')],
  ].filter(Boolean);
  return (
    <div className="screen menu">
      <div className="logo">HOT<span>CARS</span></div>
      <div className="tag">OPEN-WORLD STREET RACING · PHASE 1</div>
      <div className="stat">HOT CASH ${cash.toLocaleString()} · LEVEL {levelOf(xp)}</div>
      <nav>{items.map(([t, f]) => <button key={t} className="btn" onClick={f}>{t}</button>)}</nav>
    </div>
  );
}

function Spin({ children }) { const r = React.useRef(); useFrame((_, d) => { r.current.rotation.y += d * 0.4; }); return <group ref={r}>{children}</group>; }

export function Garage({ dealer }) {
  const st = useStore(); const [sel, setSel] = useState(st.selected); const [msg, setMsg] = useState('');
  const c = CARS[sel]; const owned = st.owned.includes(sel); const p = st.paints[sel];
  const list = Object.values(CARS).filter((x) => (dealer ? true : st.owned.includes(x.id)));
  const bar = (v, m) => <div className="bar"><i style={{ width: (v / m) * 100 + '%' }} /></div>;
  return (
    <div className="screen garage">
      <Canvas camera={{ position: [5, 2.2, 6], fov: 42 }} className="gcanvas">
        <color attach="background" args={['#070914']} /><fog attach="fog" args={['#070914', 12, 30]} />
        <ambientLight intensity={0.8} /><directionalLight position={[5, 8, 5]} intensity={2} /><pointLight position={[-4, 1, -3]} color="#ff2d95" intensity={30} /><pointLight position={[4, 1, -3]} color="#00e5ff" intensity={30} />
        <Stars count={500} />
        <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[6, 48]} /><meshStandardMaterial color="#10131c" metalness={0.8} roughness={0.3} /></mesh>
        <Spin><CarModel id={sel} color={p.color} finish={p.finish} /></Spin>
        <OrbitControls enablePan={false} minDistance={5} maxDistance={12} maxPolarAngle={1.5} />
      </Canvas>
      <div className="panel side">
        <h2>{dealer ? 'CAR DEALERSHIP' : 'GARAGE'}</h2>
        <div className="cash">HOT CASH <b>${st.cash.toLocaleString()}</b></div>
        {list.map((x) => <button key={x.id} className={'car ' + (sel === x.id ? 'on' : '')} onClick={() => { setSel(x.id); setMsg(''); }}>{x.name}<span>{st.owned.includes(x.id) ? (st.selected === x.id ? 'ACTIVE' : 'OWNED') : '$' + x.price.toLocaleString()}</span></button>)}
        <p className="blurb">{c.blurb}</p>
        <div className="stats">SPEED{bar(c.top, 70)}ACCEL{bar(c.accel, 32)}GRIP{bar(c.grip, 9)}NITRO{bar(c.nitro, 1.5)}</div>
        {owned ? (
          <>
            <div className="lbl">PAINT</div><div className="swatches">{PAINTS.map((k) => <button key={k} aria-label={k} className={'sw ' + (p.color === k ? 'on' : '')} style={{ background: k }} onClick={() => st.paint(sel, { color: k })} />)}</div>
            <div className="lbl">FINISH</div><div className="row">{FINISHES.map((f) => <button key={f} className={'chip ' + (p.finish === f ? 'on' : '')} onClick={() => st.paint(sel, { finish: f })}>{f.toUpperCase()}</button>)}</div>
            <button className="btn" disabled={st.selected === sel} onClick={() => { st.select(sel); setMsg('Car selected'); }}>{st.selected === sel ? 'SELECTED' : 'SELECT CAR'}</button>
          </>
        ) : <button className="btn" onClick={() => setMsg(st.buy(sel) ? 'Purchased!' : 'Not enough HOT CASH — win races to earn more')}>BUY ${c.price.toLocaleString()}</button>}
        {msg && <div className="msg">{msg}</div>}
        <button className="btn ghost" onClick={() => st.go('menu')}>← BACK</button>
      </div>
    </div>
  );
}

export function Events() {
  const { startWorld, go, best, mpRoom, driverName, selected, paints } = useStore();
  const status = useNet((s) => s.status);
  const races = useNet((s) => s.races);
  const error = useNet((s) => s.error);
  const [pub, setPub] = useState(true);
  const [code, setCode] = useState('');

  // Race lobbies live on the relay, so connect (or refresh the list) on arrival.
  useEffect(() => {
    const net = useNet.getState();
    if (net.status === 'off') net.connect({ room: mpRoom, name: driverName, car: selected, color: paints[selected].color });
    else net.listRaces();
    const i = setInterval(() => { if (useNet.getState().status === 'on') useNet.getState().listRaces(); }, 3000);
    return () => clearInterval(i);
  }, []);

  const create = () => { useNet.getState().createRace(pub); go('raceLobby'); };
  const join = (id, c) => { useNet.getState().joinRace(id, c); go('raceLobby'); };

  return (
    <div className="screen list"><div className="panel wide"><h2>RACE EVENTS</h2>
      <p className="sub">Multiplayer races run on the CITY LOOP: 2 laps, up to 8 drivers, host starts when 2 are in.</p>
      <div className="lbl">CREATE LOBBY</div>
      <div className="row left">
        <button className={'chip ' + (pub ? 'on' : '')} onClick={() => setPub(true)}>PUBLIC</button>
        <button className={'chip ' + (!pub ? 'on' : '')} onClick={() => setPub(false)}>PRIVATE</button>
        <button className="btn small" disabled={status !== 'on'} onClick={create}>CREATE</button>
      </div>
      <div className="lbl">JOIN LOBBY</div>
      {races.length === 0 && <p className="sub">{status === 'on' ? 'No public lobbies right now — create one and share the code.' : 'Connecting to the multiplayer server…'}</p>}
      {races.map((r) => (
        <div key={r.id} className="ev"><div><b>{r.host}'s LOBBY</b> <em>{r.public ? 'PUBLIC' : 'PRIVATE'}</em><p>{r.count}/{r.max} drivers · {r.started ? 'racing' : 'waiting'}</p></div>
          <button className="btn small" disabled={r.started} onClick={() => join(r.id)}>JOIN</button></div>
      ))}
      <div className="row left">
        <input className="input code" value={code} maxLength={4} placeholder="CODE" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <button className="btn small" disabled={status !== 'on' || code.length < 4} onClick={() => join(null, code)}>JOIN BY CODE</button>
      </div>
      {error && <div className="msg">{error}</div>}
      <div className="lbl">SOLO EVENTS</div>
      {Object.values(EVENTS).map((e) => (
        <div key={e.id} className="ev"><div><b>{e.name}</b> <em>{e.type}</em><p>{e.desc} Beat {e.target}s for a bonus. Reward ${e.reward.toLocaleString()} + ${e.bonus.toLocaleString()}.</p>{best[e.id] && <small>Best: {best[e.id].toFixed(2)}s</small>}</div>
          <button className="btn" onClick={() => startWorld(e.id)}>START</button></div>
      ))}
      <button className="btn ghost" onClick={() => go('menu')}>← BACK</button></div></div>
  );
}

export function Boards() {
  const { best, go, cash, xp } = useStore();
  return (
    <div className="screen list"><div className="panel wide"><h2>LEADERBOARDS</h2><p>Personal records (stored on this device).</p>
      {Object.values(EVENTS).map((e) => <div key={e.id} className="ev"><b>{e.name}</b><span>{best[e.id] ? best[e.id].toFixed(2) + 's' : '—'}</span></div>)}
      <div className="ev"><b>Level / HOT CASH</b><span>{levelOf(xp)} · ${cash.toLocaleString()}</span></div>
      <button className="btn ghost" onClick={() => go('menu')}>← BACK</button></div></div>
  );
}

export function Settings() {
  const { quality, setQuality, go } = useStore();
  return (
    <div className="screen list"><div className="panel wide"><h2>SETTINGS</h2><div className="lbl">GRAPHICS QUALITY</div>
      <div className="row">{['high', 'low'].map((q) => <button key={q} className={'chip ' + (quality === q ? 'on' : '')} onClick={() => setQuality(q)}>{q.toUpperCase()}</button>)}</div>
      <p>Low: no antialiasing, 1× resolution, fewer stars — for laptops and phones.</p>
      <button className="btn ghost" onClick={() => go('menu')}>← BACK</button></div></div>
  );
}
