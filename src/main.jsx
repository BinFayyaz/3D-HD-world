import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { live, useStore } from './store.js';
import { env } from './env.js';
import { traffic } from './traffic.jsx';
import { useNet } from './net.js';

// Development-only handles so the game state can be inspected from the console.
if (import.meta.env.DEV) Object.assign(window, { __live: live, __env: env, __traffic: traffic, __net: useNet, __store: useStore });

createRoot(document.getElementById('root')).render(<App />);
