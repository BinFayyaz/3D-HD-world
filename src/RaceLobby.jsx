import React, { useEffect } from 'react';
import { useNet } from './net.js';
import { useStore } from './store.js';
import Chat from './Chat.jsx';

// Waiting room for a race lobby: roster, invite code, host start.
export default function RaceLobby() {
  const race = useNet((s) => s.race);
  const id = useNet((s) => s.id);
  const error = useNet((s) => s.error);
  const notice = useNet((s) => s.notice);
  const { startRaceWorld, go } = useStore();

  useEffect(() => { if (race && race.started) startRaceWorld(); }, [race && race.started]);

  const leave = () => { useNet.getState().leaveRace(); go('events'); };

  if (!race) {
    return (
      <div className="screen list"><div className="panel wide">
        <h2>RACE LOBBY</h2>
        <p className="sub">You are not in a lobby right now.</p>
        {error && <div className="msg">{error}</div>}
        <button className="btn ghost" onClick={() => go('events')}>← RACE EVENTS</button>
      </div></div>
    );
  }

  const host = race.host === id;
  return (
    <div className="screen list">
      <div className="panel wide lobby">
        <h2>RACE LOBBY</h2>
        <p className="sub">CITY LOOP · 2 LAPS · {race.public ? 'PUBLIC' : 'PRIVATE'} {!race.public && <b className="code">{race.code}</b>}</p>
        <div className="statusline"><i className="dot on" />{race.members.length}/8 DRIVERS · HOST {race.members.find((m) => m.id === race.host)?.name || '—'}</div>
        <div className="netlist lobby-list">
          {race.members.map((m) => <span key={m.id} className={m.id === id ? 'me' : ''}>{m.name}{m.id === race.host ? ' ★' : ''}{m.id === id ? ' (you)' : ''}</span>)}
        </div>
        <Chat title="LOBBY CHAT" />
        {error && <div className="msg">{error}</div>}
        {notice && <div className="msg">{notice}</div>}
        {host ? (
          <button className="btn" disabled={race.members.length < 2} onClick={() => useNet.getState().startRace()}>
            {race.members.length < 2 ? 'NEED 2 DRIVERS' : 'START RACE'}
          </button>
        ) : <div className="lbl">WAITING FOR THE HOST TO START…</div>}
        <button className="btn ghost" onClick={leave}>← LEAVE LOBBY</button>
      </div>
    </div>
  );
}
