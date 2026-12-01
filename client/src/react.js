// react.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import React from 'react';
export let createElement = React.createElement;

export let Fragment = React.Fragment || 'fragment';

export let useState = React.useState;

export let useEffect = React.useEffect;

export let useMemo = React.useMemo;

export let useRef = React.useRef;

export let useCallback = React.useCallback;

export let useLayoutEffect = React.useLayoutEffect || React.useEffect;

// ------------------------------------------------------------- small utils
