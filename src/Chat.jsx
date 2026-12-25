import React, { useEffect, useRef, useState } from 'react';
import { useNet } from './net.js';

// Room / race chat. Messages come from the relay, so everyone connected sees them.
export default function Chat({ title = 'CHAT' }) {
  const chat = useNet((s) => s.chat);
  const say = useNet((s) => s.say);
  const id = useNet((s) => s.id);
  const status = useNet((s) => s.status);
  const [text, setText] = useState('');
  const box = useRef();
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [chat.length]);
  const submit = (e) => { e.preventDefault(); if (!text.trim() || status !== 'on') return; say(text); setText(''); };
  return (
    <div className="chat">
      <div className="lbl">{title}</div>
      <div className="chatlog" ref={box}>
        {chat.length === 0 && <div className="muted">No messages yet — say hi.</div>}
        {chat.map((m, i) => (
          <div key={i} className={'chatmsg' + (m.from === id ? ' mine' : '')}><b>{m.name}</b><span>{m.text}</span></div>
        ))}
      </div>
      <form className="chatform" onSubmit={submit}>
        <input className="input" value={text} maxLength={160} onChange={(e) => setText(e.target.value)} placeholder={status === 'on' ? 'MESSAGE…' : 'CONNECTING…'} disabled={status !== 'on'} />
        <button className="btn small" type="submit" disabled={!text.trim() || status !== 'on'}>SEND</button>
      </form>
    </div>
  );
}
