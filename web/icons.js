// Ícones lineares autorais e locais. Somente nomes internos podem ser renderizados.
const paths = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  ropa: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  consents: '<path d="M12 21s-8-4.7-8-10.3a4.7 4.7 0 0 1 8-3.3 4.7 4.7 0 0 1 8 3.3C20 16.3 12 21 12 21Z"/><path d="m9 12 2 2 4-4"/>',
  requests: '<rect x="3" y="4" width="18" height="15" rx="3"/><path d="M8 9h8M8 13h5M8 19l-3 3v-3"/>',
  incidents: '<path d="M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  reports: '<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 17l3-4 3 2 2-4"/>',
  admin: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 9h5M19.5 6.5v5M17 18h5"/>',
  audit: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M8 4l-2-2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.6 2.2 2 .8 2-.9 2.8 2.8-.9 2 .8 2L23 11v2l-2.2.6-.8 2 .9 2-2.8 2.8-2-.9-2 .8L14 22h-4l-.6-2.2-2-.8-2 .9-2.8-2.8.9-2-.8-2L1 13v-2l2.2-.6.8-2-.9-2L6.9 3.6l2 .9 2-.8z"/>',
  exit: '<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 7l5 5-5 5M9 12h10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  shield: '<path d="M12 2 4 5v6c0 5.2 3.6 8.3 8 11 4.4-2.7 8-5.8 8-11V5Z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 17h.01"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="M3 3 21 21M10 6.2a11 11 0 0 1 2-.2c6.5 0 10 6 10 6a18 18 0 0 1-3.7 4.3M6 8C3.5 9.6 2 12 2 12s3.5 6 10 6c1.2 0 2.3-.2 3.3-.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M5.6 9A7 7 0 0 1 18 7l2 5M4 12l2 5a7 7 0 0 0 12.4-2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>'
};
export function icon(name, size = 20) {
  const p = paths[name] || paths.info;
  return `<svg class="se-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
}
