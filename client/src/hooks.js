// hooks.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { NARROW_WIDTH, STATUS_POLL_MS, TRAFFIC_POLL_MS, TRAFFIC_SAMPLES } from './core.js';
import { normalizeTraffic } from './normalize.js';
import { useCallback, useEffect, useRef, useState } from './react.js';
import { apiGet, failure } from './transport.js';
export function cx() {
  var out = '';
  for (var i = 0; i < arguments.length; i += 1) {
    var part = arguments[i];
    if (part) out += (out ? ' ' : '') + part;
  }
  return out;
}

export function noop() {}

export function isThenable(value) {
  return !!value && typeof value.then === 'function';
}
// ------------------------------------------------------------- i18n dictionaries
// Existing keys are preserved verbatim; keys for the Verge-style UI are appended.

export function useNarrow() {
  var [narrow, setNarrow] = useState(function () {
    return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < NARROW_WIDTH;
  });
  useEffect(function () {
    if (typeof window === 'undefined') return undefined;
    function onResize() {
      setNarrow(typeof window.innerWidth === 'number' && window.innerWidth < NARROW_WIDTH);
    }
    window.addEventListener('resize', onResize);
    return function () { window.removeEventListener('resize', onResize); };
  }, []);
  return narrow;
}

// Generic read: re-runs when reloadKey/deps change; stale responses are
// dropped through the cancelled flag. fetcher must be stable (useCallback).

export function useResource(fetcher, deps) {
  var [data, setData] = useState(null);
  var [error, setError] = useState(null);
  var [loading, setLoading] = useState(true);
  var [tick, setTick] = useState(0);
  var depsList = (deps || []).slice();
  useEffect(function () {
    var cancelled = false;
    setLoading(true);
    fetcher().then(function (result) {
      if (cancelled) return;
      if (result && result.ok) {
        setData(result.data);
        setError(null);
      } else {
        setError(result || failure('E_UNKNOWN', 'unknown error'));
      }
      setLoading(false);
    });
    return function () { cancelled = true; };
  }, depsList.concat([tick]));
  return {
    data: data,
    error: error,
    loading: loading,
    reload: function () { setTick(function (value) { return value + 1; }); },
    setData: setData,
    setError: setError
  };
}

export function useNotice() {
  var [notice, setNotice] = useState(null);
  var timerRef = useRef(null);
  var show = useCallback(function (kind, text) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setNotice({ kind: kind || 'success', text: text });
    timerRef.current = setTimeout(function () { setNotice(null); }, 4500);
  }, []);
  var clear = useCallback(function () {
    if (timerRef.current) clearTimeout(timerRef.current);
    setNotice(null);
  }, []);
  useEffect(function () {
    return function () {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  return [notice, show, clear];
}

export function useStatusPolling(loadStatus) {
  useEffect(function () {
    var lastLoad = 0;
    function tick() {
      if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return;
      var now = Date.now();
      if (now - lastLoad < STATUS_POLL_MS - 200) return;
      lastLoad = now;
      loadStatus(true);
    }
    var timer = setInterval(tick, STATUS_POLL_MS);
    function onVisibilityChange() {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') loadStatus(true);
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange);
    return function () {
      clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [loadStatus]);
}


// ------------------------------------------------------------- extra hooks

export function emptyTrafficSample() {
  return { up: 0, down: 0 };
}

export function useTraffic() {
  var [samples, setSamples] = useState(function () { return []; });
  var [traffic, setTraffic] = useState(null);
  useEffect(function () {
    var cancelled = false;
    var timer = null;
    function load() {
      if (typeof document !== 'undefined' && document.visibilityState &&
          document.visibilityState !== 'visible') return;
      apiGet('/traffic').then(function (result) {
        if (cancelled || !result || !result.ok) return;
        var next = normalizeTraffic(result.data);
        setTraffic(next);
        setSamples(function (previous) {
          var list = previous.concat([{ up: next.up, down: next.down, memoryBytes: next.memoryBytes }]);
          if (list.length > TRAFFIC_SAMPLES) list = list.slice(list.length - TRAFFIC_SAMPLES);
          return list;
        });
      });
    }
    load();
    timer = setInterval(load, TRAFFIC_POLL_MS);
    return function () {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, []);
  return { samples: samples, traffic: traffic };
}

// Poll while the browser tab is visible only; the fetch itself is skipped
// when the page is hidden so a background tab never keeps the host busy.

export function useVisibilityPolling(reload, intervalMs) {
  useEffect(function () {
    if (!intervalMs) return undefined;
    var timer = setInterval(function () {
      if (typeof document !== 'undefined' && document.visibilityState &&
          document.visibilityState !== 'visible') return;
      reload();
    }, intervalMs);
    return function () { clearInterval(timer); };
  }, [reload, intervalMs]);
}

export function useInterval(callback, intervalMs) {
  var ref = useRef(callback);
  ref.current = callback;
  useEffect(function () {
    if (!intervalMs) return undefined;
    var timer = setInterval(function () { ref.current(); }, intervalMs);
    return function () { clearInterval(timer); };
  }, [intervalMs]);
}

// Slow tick used for relative ages and live durations on rails/cards.

export function useNowStamp(intervalMs) {
  var [stamp, setStamp] = useState(function () { return Date.now(); });
  useInterval(function () { setStamp(Date.now()); }, intervalMs || 1000);
  return stamp;
}

export function useHydratedRef() {
  var ref = useRef(null);
  return ref;
}

export function scrollToRef(ref) {
  if (!ref || !ref.current) return;
  var node = ref.current;
  if (typeof node.scrollIntoView === 'function') {
    try {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (error) {
      node.scrollIntoView();
    }
  }
}

// ------------------------------------------------------------- styles
