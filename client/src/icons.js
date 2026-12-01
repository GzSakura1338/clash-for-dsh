import React from 'react';
import { h } from './ui/element.js';

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  proxies: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.4-3.8-9s1.3-6.6 3.8-9',
  profile: 'M4 5h16v4H4zM4 11h16v8H4zM7 8h4M7 14h7',
  connections: 'M7 17 17 7M9 7h8v8',
  rules: 'M4 6h16M4 12h16M4 18h10',
  logs: 'M6 3h9l3 3v15H6zM9 8h6M9 12h6M9 16h4',
  test: 'M3 13h4l3-8 4 16 3-8h4',
  settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9 2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2 2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9 2 2 0 1 1 0 4 1.7 1.7 0 0 0-1.2 2.9',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  play: 'M8 5l11 7-11 7z',
  stop: 'M7 7h10v10H7z',
  restart: 'M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.6 2.4 4 5.4 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.4-4-9s1.4-6.6 4-9',
  shield: 'M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z',
  speed: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
  dns: 'M5 4h14v6H5zM5 14h14v6H5zM8 7h4M8 17h4',
  router: 'M4 14h16v6H4zM12 14V8M8 5a5 5 0 0 1 8 0',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 10v7M12 7h.01',
  chevronRight: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5M12 17h.01',
  github: 'M9 19c-4 1.2-4-2-5.5-2.5M15 21v-3.2a3 3 0 0 0-.8-2.3c2.7-.3 5.3-1.3 5.3-6a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.3s-1.4-.4-4.6 1.7a12 12 0 0 0-6 0C4.2 2.5 2.8 3 2.8 3a4.4 4.4 0 0 0-.1 3.3A4.7 4.7 0 0 0 1.4 9.6c0 4.6 2.6 5.7 5.3 6a3 3 0 0 0-.8 2.3V21',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 13l4 4L19 7',
  upload: 'M12 19V5M6 11l6-6 6 6',
  download: 'M12 5v14M6 13l6 6 6-6',
  folder: 'M3 7h7l2 2h9v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
};

export function Icon(props) {
  var size = props.size || 18;
  var name = props.name;
  return h(
    'svg',
    {
      className: props.className || 'cv-icon',
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: PATHS[name] || PATHS.info }),
  );
}

export function BrandMark(props) {
  var size = props.size || 26;
  return h(
    'svg',
    { viewBox: '0 0 24 24', width: size, height: size, fill: 'currentColor', 'aria-hidden': 'true' },
    h('path', {
      d: 'M4 4h6.2l4 9.4L18.1 4H24l-7.6 16h-5.4z',
    }),
  );
}
