import React from 'react';
import { useStore } from './store.js';
import Game from './Game.jsx';
import HUD from './HUD.jsx';
import { Menu, Garage, Events, Boards, Settings } from './Screens.jsx';
import Lobby from './Lobby.jsx';
import RaceLobby from './RaceLobby.jsx';

export default function App() {
  const screen = useStore((s) => s.screen);
  return (
    <>
      {screen === 'world' && <><Game /><HUD /></>}
      {screen === 'menu' && <Menu />}
      {screen === 'garage' && <Garage />}
      {screen === 'dealer' && <Garage dealer />}
      {screen === 'lobby' && <Lobby />}
      {screen === 'raceLobby' && <RaceLobby />}
      {screen === 'events' && <Events />}
      {screen === 'boards' && <Boards />}
      {screen === 'settings' && <Settings />}
    </>
  );
}
