import React, { useEffect, useRef, useState } from 'react';
import { live, useStore } from './store.js';
import { EVENTS, levelOf } from './data.js';
import { launchEvent, stopEvent } from './Game.jsx';
import { useNet } from './net.js';
import { roadLines } from './world.js';

function MiniMap() {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'); const S = 140 / 400; let id;
    const draw = () => {
      g.clearRect(0, 0, 140, 140); g.save(); g.translate(70, 70);
      g.strokeStyle = '#334155'; g.lineWidth = 3;
      roadLines.forEach((l) => { g.beginPath(); g.moveTo(l * S - live.x * S, -400); g.lineTo(l * S - live.x * S, 400); g.stroke(); g.beginPath(); g.moveTo(-400, l * S - live.z * S); g.lineTo(400, l * S - live.z * S); g.stroke(); });
      if (live.cp) { g.fillStyle = '#00e5ff'; g.beginPath(); g.arc((live.cp[0] - live.x) * S, -(-(live.cp[1] - live.z)) * S, 4, 0, 7); g.fill(); }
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
  const name = useStore((s) => s.driverName);
  if (status === 'off' && !players.length) return null;
  return (
    <div className="panel net">
      <div className="netrow"><i className={'dot ' + status} />{status === 'on' ? 'ONLINE' : 'CONNECTING'} · {room.toUpperCase()} · {status === 'on' ? players.length + 1 : 0}</div>
      <div className="netlist"><span className="me">{name || 'DRIVER'} (you)</span>{players.map((p) => <span key={p.id}>{p.name}</span>)}</div>
    </div>
  );
}

export default function HUD() {
  const [, tick] = useState(0);
  const { cash, xp, go } = useStore();
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 80); return () => clearInterval(i); }, []);
  const R = live.race; const ev = EVENTS[R.eventId];
  const fmt = (t) => t.toFixed(2) + 's';
  return (
    <div className="hud">
      <div className="hud-top"><div className="panel cash">HOT CASH <b>${cash.toLocaleString()}</b><span>LVL {levelOf(xp)}</span></div>
        <button className="btn small" onClick={() => { stopEvent(); useNet.getState().disconnect(); go('menu'); }}>☰ MENU</button></div>
      <MiniMap />
      <NetPanel />
      {R.status !== 'idle' && (
        <div className="panel race">
          <div>{ev.name.toUpperCase()}</div>
          <div className="big">{R.status === 'countdown' ? (R.count > 0 ? R.count : 'GO') : fmt(R.time)}</div>
          <div>Checkpoint {Math.min(R.cp + 1, R.total)}/{R.total} · Target {ev.target}s</div>
        </div>
      )}
      {R.status === 'countdown' && <div className="countdown">{R.count > 0 ? R.count : 'GO!'}</div>}
      {R.status === 'finished' && (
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
      </div>
      <div className="help">W/S drive · A/D steer · SPACE handbrake · SHIFT nitro · C camera · R reset · drag mouse to look</div>
    </div>
  );
}
