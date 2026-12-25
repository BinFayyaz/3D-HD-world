import React, { useEffect, useRef } from 'react';
import { useStore } from './store.js';
import { useNet, ROOM_LABELS } from './net.js';
import Chat from './Chat.jsx';

export default function Lobby() {
  const { driverName, setDriverName, mpRoom, setMpRoom, startWorld, go, selected, paints, cash } = useStore();
  const status = useNet((s) => s.status);
  const room = useNet((s) => s.room);
  const players = useNet((s) => s.players);
  const error = useNet((s) => s.error);
  const joined = useRef('');

  const join = (r = mpRoom, name = driverName) => {
    joined.current = `${r}|${name}`;
    useNet.getState().connect({ room: r, name: name || 'DRIVER', car: selected, color: paints[selected].color });
  };
  useEffect(() => { join(mpRoom, driverName); }, [mpRoom]);

  const leave = () => { useNet.getState().disconnect(); go('menu'); };
  const online = status === 'on' ? players.length + 1 : 0;

  return (
    <div className="screen list">
      <div className="panel wide lobby">
        <h2>MULTIPLAYER</h2>
        <p className="sub">Cruise the district with other drivers. Open this page in a second browser tab or on another device to test.</p>
        <div className="lbl">DRIVER NAME</div>
        <input className="input" value={driverName} maxLength={14} onChange={(e) => setDriverName(e.target.value)} onBlur={() => { if (joined.current !== `${mpRoom}|${driverName}`) join(); }} placeholder="DRIVER" />
        <div className="lbl">ROOM</div>
        <div className="row left">{Object.entries(ROOM_LABELS).map(([r, label]) => <button key={r} className={'chip ' + (mpRoom === r ? 'on' : '')} onClick={() => setMpRoom(r)}>{label}</button>)}</div>
        <div className="statusline"><i className={'dot ' + status} />{status === 'on' ? `ONLINE · ${ROOM_LABELS[room]} · ${online} DRIVER${online === 1 ? '' : 'S'}` : status === 'connecting' ? 'CONNECTING…' : 'OFFLINE'}</div>
        {error && <div className="msg">{error}</div>}
        <div className="netlist lobby-list">
          <span className="me">{driverName || 'DRIVER'} (you)</span>
          {players.map((p) => <span key={p.id}>{p.name}</span>)}
        </div>
        <Chat title="ROOM CHAT" />
        <button className="btn" disabled={status !== 'on'} onClick={() => startWorld()}>ENTER CITY</button>
        <button className="btn ghost" onClick={leave}>← BACK</button>
        <div className="lbl">HOT CASH ${cash.toLocaleString()} · CAR {selected.toUpperCase()}</div>
      </div>
    </div>
  );
}
