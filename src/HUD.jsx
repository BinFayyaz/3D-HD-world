import React, { useEffect, useRef, useState } from 'react';
import { live, useStore } from './store.js';
import { EVENTS, levelOf } from './data.js';
import { launchEvent, stopEvent } from './Game.jsx';
import { useNet } from './net.js';
import { TRACK } from './race.js';
import { roadLines } from './world.js';
import { env, isDark } from './env.js';

function MiniMap() {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'); const S = 140 / 400; let id;
    const draw = () => {
      g.clearRect(0, 0, 140, 140); g.save(); g.translate(70, 70);
      g.strokeStyle = '#334155'; g.lineWidth = 3;
      roadLines.forEach((l) => { g.beginPath(); g.moveTo(l * S - live.x * S, -400); g.lineTo(l * S - live.x * S, 400); g.stroke(); g.beginPath(); g.moveTo(-400, l * S - live.z * S); g.lineTo(400, l * S - live.z * S); g.stroke(); });
      if (live.cp) { g.fillStyle = '#00e5ff'; g.beginPath(); g.arc((live.cp[0] - live.x) * S, -(-(live.cp[1] - live.z)) * S, 4, 0, 7); g.fill(); }
      if (live.mp) { g.fillStyle = '#ff2d95'; TRACK.cps.forEach((c, i) => { if (i >= live.mp.cp) { g.globalAlpha = i === live.mp.cp ? 1 : 0.35; g.beginPath(); g.arc((c[0] - live.x) * S, (c[1] - live.z) * S, 3, 0, 7); g.fill(); } }); g.globalAlpha = 1; }
      g.restore(); g.fillStyle = '#ff2d95'; g.beginPath(); g.arc(70, 70, 4, 0, 7); g.fill();
      id = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} width="140" height="140" className="minimap" />;
}

function NetPanel() {
  const status = useNet((s) => s.status);
  const room = useNet((s) => s.room);
  const players = useNet((s) => s.players);
  const race = useNet((s) => s.race);
  const id = useNet((s) => s.id);
  const name = useStore((s) => s.driverName);
  const worldMode = useStore((s) => s.worldMode);
  if (status === 'off' && !players.length) return null;
  const inRace = worldMode === 'race' && race;
  const others = inRace ? race.members.filter((m) => m.id !== id) : players;
  return (
    <div className="panel net">
      <div className="netrow"><i className={'dot ' + status} />{status === 'on' ? 'ONLINE' : 'CONNECTING'} · {inRace ? `CITY LOOP · LAP ${Math.min(live.mp ? live.mp.lap : 1, TRACK.laps)}/${TRACK.laps}` : room.toUpperCase()} · {status === 'on' ? others.length + 1 : 0}</div>
      <div className="netlist"><span className="me">{name || 'DRIVER'} (you)</span>{others.map((p) => <span key={p.id}>{p.name}</span>)}</div>
    </div>
  );
}

export default function HUD() {
  const [, tick] = useState(0);
  const { cash, xp, go } = useStore();
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 80); return () => clearInterval(i); }, []);
  const R = live.race; const M = live.mp; const ev = EVENTS[R.eventId];
  const race = useNet((s) => s.race);
  const mins = Math.floor(env.t * 1440); const clock = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  const fmt = (t) => t.toFixed(2) + 's';
  const menu = () => {
    if (useNet.getState().race) useNet.getState().leaveRace();
    live.mp = null; stopEvent();
    useNet.getState().disconnect();
    useStore.setState({ worldMode: 'free' });
    go('menu');
  };
  const results = race ? [...race.members].sort((a, b) => (a.finished ? (a.time ?? 1e9) : 1e9) - (b.finished ? (b.time ?? 1e9) : 1e9)) : [];
  return (
    <div className="hud">
      <div className="hud-top"><div className="panel cash">HOT CASH <b>${cash.toLocaleString()}</b><span>LVL {levelOf(xp)}</span></div>
        <button className="btn small" onClick={menu}>☰ MENU</button></div>
      <MiniMap />
      <NetPanel />
      {M && (
        <div className="panel race">
          <div>CITY LOOP · LAP {Math.min(M.lap, M.laps)}/{M.laps}</div>
          <div className="big">{M.status === 'countdown' ? (M.t0 < 3.6 ? Math.ceil(3.6 - M.t0) : 'GO') : fmt(M.time)}</div>
          <div>Gate {Math.min(M.cp + 1, TRACK.cps.length)}/{TRACK.cps.length}</div>
        </div>
      )}
      {!M && R.status !== 'idle' && (
        <div className="panel race">
          <div>{ev.name.toUpperCase()}</div>
          <div className="big">{R.status === 'countdown' ? (R.count > 0 ? R.count : 'GO') : fmt(R.time)}</div>
          <div>Checkpoint {Math.min(R.cp + 1, R.total)}/{R.total} · Target {ev.target}s</div>
        </div>
      )}
      {!M && R.status === 'countdown' && <div className="countdown">{R.count > 0 ? R.count : 'GO!'}</div>}
      {M && M.status === 'countdown' && <div className="countdown">{Math.ceil(Math.max(0, 3.6 - M.t0)) || 'GO!'}</div>}
      {M && M.status === 'finished' && (
        <div className="modal"><div className="panel results">
          <h2>RACE FINISHED</h2>
          <div className="big">{fmt(M.result.time)}</div>
          <div className="netlist">{results.map((m) => <span key={m.id} className={m.id === useNet.getState().id ? 'me' : ''}>{m.name} {m.finished && m.time != null ? m.time.toFixed(2) + 's' : 'racing…'}</span>)}</div>
          <button className="btn" onClick={() => { useNet.getState().leaveRace(); live.mp = null; useStore.setState({ worldMode: 'free' }); go('events'); }}>BACK TO EVENTS</button>
        </div></div>
      )}
      {!M && R.status === 'finished' && (
        <div className="modal"><div className="panel results">
          <h2>{R.result.beat ? 'RACE WON' : 'RACE COMPLETE'}</h2>
          <div className="big">{fmt(R.result.time)}</div>
          {R.result.record && <div className="neon">NEW PERSONAL BEST</div>}
          <p>+${R.result.cash.toLocaleString()} HOT CASH · +{R.result.xp} XP</p>
          <div className="row"><button className="btn" onClick={() => launchEvent(R.eventId)}>RETRY</button><button className="btn ghost" onClick={stopEvent}>FREE ROAM</button></div>
        </div></div>
      )}
      <div className="gauges">
        <div className="speed"><b>{Math.round(live.speed)}</b><span>KM/H</span></div>
        <div className="rpmbar"><i style={{ width: live.rpm * 100 + '%', background: live.rpm > 0.88 ? '#ff2d2d' : '#00e5ff' }} /></div>
        <div className="gear">GEAR <b>{live.gear}</b></div>
        <div className="nitrobar"><i style={{ width: live.nitro + '%' }} /></div><div className="lbl">NITRO</div>
        <div className="lbl">{isDark() ? '☾' : '☀'} {clock} · LIGHTS {live.lights.head ? 'ON' : 'OFF'}</div>
      </div>
      <div className="help">W/S drive · A/D steer · SPACE handbrake · SHIFT nitro · L headlights · N day/night · H horn · C camera · R reset · drag mouse to look</div>
    </div>
  );
}
