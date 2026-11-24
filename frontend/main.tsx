import React, {useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import '../web/base.css';
import '../web/style.css';
import '../web/components.css';
import '../web/pi.css';
import {start} from '../web/ui.js';

function Central() {
  useEffect(() => { start(); }, []);
  return <div id="root" />;
}
createRoot(document.getElementById('app')!).render(<Central />);
