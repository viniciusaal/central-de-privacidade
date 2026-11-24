/* Tema aplicado antes da primeira pintura. Apenas preferência visual local. */
(()=>{let theme='light';try{if(localStorage.getItem('pi-theme')==='dark')theme='dark';}catch{}document.documentElement.dataset.piTheme=theme;document.documentElement.dataset.piMotion=(()=>{try{return localStorage.getItem('pi-motion')||'auto';}catch{return 'auto';}})();})();
