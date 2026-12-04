// css.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { createElement } from './react.js';
export let PANEL_CSS = [
  '.clash-proxy-col-grip { position: absolute; top: 0; right: -3px; width: 7px; height: 100%; cursor: col-resize; }',
  '.clash-proxy-table th { position: relative; }',
  '.clash-proxy-table th[data-clash-sort] { cursor: pointer; user-select: none; }',
  '.clash-proxy-sort-mark { margin-left: 4px; font-size: 10px; color: var(--clash-primary); }',
  '.clash-proxy-conn-detail-body { display: flex; flex-direction: column; gap: 2px; padding: 4px 12px 10px; font-size: 12px; }',
  '.clash-proxy-conn-detail-row { display: flex; gap: 8px; }',
  '.clash-proxy-conn-detail-label { flex: 0 0 88px; color: var(--clash-text-3); }',
  '.clash-proxy-conn-detail-value { flex: 1; min-width: 0; word-break: break-all; font-variant-numeric: tabular-nums; }',
  '.clash-proxy-column-panel { position: absolute; top: 38px; right: 0; z-index: 5; display: flex; flex-direction: column; gap: 4px; width: 200px; padding: 8px; border: 1px solid var(--divider-color); border-radius: 8px; background: var(--background-color); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18); }',
  '.clash-proxy-column-row { display: flex; align-items: center; gap: 6px; font-size: 12px; }',
  '.clash-proxy-column-name { display: flex; align-items: center; gap: 6px; flex: 1; cursor: pointer; }',
  '.clash-proxy-column-move { width: 20px; height: 20px; padding: 0; border: 1px solid var(--divider-color); border-radius: 4px; background: transparent; color: var(--clash-text-3); cursor: pointer; line-height: 1; }',
  '.clash-proxy-column-move:hover { color: var(--primary-main); border-color: var(--primary-main); }',
  '.clash-proxy-column-reset { margin-top: 2px; padding: 4px 8px; border: 1px solid var(--divider-color); border-radius: 6px; background: transparent; color: var(--clash-text-2); font-size: 12px; cursor: pointer; }',
  '.clash-proxy-column-reset:hover { color: var(--primary-main); border-color: var(--primary-main); }',
  '.clash-proxy-node-menu{position:fixed;z-index:40;display:flex;flex-direction:column;min-width:140px;padding:4px;border-radius:8px;border:1px solid var(--clash-border);background:var(--clash-bg-card);box-shadow:0 8px 24px rgba(0,0,0,0.28);} .clash-proxy-node-menu-item{appearance:none;border:0;background:transparent;color:var(--clash-text);font-family:inherit;font-size:12px;text-align:left;padding:6px 8px;border-radius:6px;cursor:pointer;} .clash-proxy-node-menu-item:hover{background:var(--clash-bg-hover);}',  '.clash-proxy-rule-count { margin-left: auto; font-size: 12px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-filter-clear { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--background-color); color: var(--clash-text-3); cursor: pointer; }',
  '.clash-proxy-filter-clear:hover { color: var(--clash-text-1); border-color: var(--primary-main); }',
  '.clash-proxy-conn-rate { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.25; }',
  '.clash-proxy-conn-rate-now { font-variant-numeric: tabular-nums; }',
  '.clash-proxy-conn-rate-total { font-size: 11px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-diag-logs { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--divider-color); }',
  '.clash-proxy-diag-log { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }',
  '.clash-proxy-diag-log-scope { flex: 0 0 auto; padding: 0 5px; border-radius: 4px; background: var(--background-color); color: var(--clash-text-3); }',
  '.clash-proxy-diag-log-level { flex: 0 0 44px; color: var(--clash-text-3); font-variant-numeric: tabular-nums; }',
  '.clash-proxy-diag-log-msg { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '  .clash-proxy-profile-progress-fill { height: 100%; border-radius: inherit; background: var(--clash-primary); }',
  // tokens ---------------------------------------------------------------
  '.clash-proxy-panel{--clash-primary:#0A84FF;--clash-primary-hover:#409CFF;--clash-primary-fill:#0A84FF;--clash-success:var(--dsw-alias-state-success-primary,#30D158);--clash-warn:var(--dsw-alias-state-warn-primary,#FF9F0A);--clash-error:var(--dsw-alias-state-error-primary,#FF453A);--clash-delay-fast:#0A84FF;--clash-bg-app:var(--dsw-alias-bg-layer-1,#24252F);--clash-bg-card:var(--dsw-alias-bg-layer-2,#2E303D);--clash-bg-sunken:var(--dsw-alias-bg-layer-3,#242632);--clash-bg-hover:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,0.06));--clash-bg-active:var(--dsw-alias-interactive-bg-active,rgba(255,255,255,0.1));--clash-text:var(--dsw-alias-label-primary,#FFFFFF);--clash-text-2:var(--dsw-alias-label-secondary,#EBEBF5);--clash-text-3:var(--dsw-alias-label-tertiary,rgba(235,235,245,0.6));--clash-border:var(--dsw-alias-border-l2,rgba(255,255,255,0.14));--clash-border-soft:var(--dsw-alias-border-l1,rgba(255,255,255,0.07));--clash-border-strong:var(--dsw-alias-border-l3,rgba(255,255,255,0.22));--clash-radius:var(--dsw-radius-md,10px);--clash-radius-sm:var(--dsw-radius-sm,6px);--clash-ring:var(--dsw-focus-ring-primary,#0A84FF);--clash-font:var(--dsw-font-family-base,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif);--clash-mono:var(--dsw-font-family-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);display:flex;align-items:stretch;height:100%;min-height:0;background:var(--clash-bg-app);color:var(--clash-text);font-family:var(--clash-font);font-size:13px;-webkit-font-smoothing:antialiased;}',
  '@media (prefers-color-scheme: light){.clash-proxy-panel{--clash-primary:#007AFF;--clash-primary-hover:#0062CC;--clash-primary-fill:#007AFF;--clash-success:#06943D;--clash-warn:#FF9500;--clash-error:#FF3B30;--clash-delay-fast:#007AFF;--clash-bg-app:#F5F5F5;--clash-bg-card:#FFFFFF;--clash-bg-sunken:#F3F4F6;--clash-bg-hover:rgba(0,0,0,0.05);--clash-bg-active:rgba(0,0,0,0.08);--clash-text:#1C1C1E;--clash-text-2:rgba(60,60,67,0.85);--clash-text-3:rgba(60,60,67,0.55);--clash-border:rgba(60,60,67,0.18);--clash-border-soft:rgba(60,60,67,0.1);--clash-border-strong:rgba(60,60,67,0.3);}}',
  '.clash-proxy-panel ::selection{background:rgba(10,132,255,0.3);}',
  '.clash-proxy-panel *{box-sizing:border-box;}',

  // rail -----------------------------------------------------------------
  '.clash-proxy-rail{flex:0 0 168px;width:168px;display:flex;flex-direction:column;gap:2px;padding:10px 10px 12px;background:var(--clash-bg-card);border-right:1px solid var(--clash-border-soft);overflow:hidden;}',
  '.clash-proxy-rail.is-narrow{flex-basis:48px;width:48px;padding:8px 6px;align-items:stretch;}',
  '.clash-proxy-brand{display:flex;align-items:center;gap:8px;padding:6px 6px 12px;min-width:0;}',
  '.clash-proxy-brand-glyph{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:8px;background:var(--clash-primary);color:#FFFFFF;}',
  '.clash-proxy-brand-glyph svg{display:block;}',
  '.clash-proxy-brand-name{flex:1;min-width:0;font-size:13px;font-weight:650;letter-spacing:-0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-brand.is-narrow .clash-proxy-brand-name{display:none;}',
  '.clash-proxy-brand-spacer{display:none;}',
  '.clash-proxy-status-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:99px;background:var(--clash-text-3);}',
  '.clash-proxy-status-dot.is-success{background:var(--clash-success);}',
  '.clash-proxy-status-dot.is-warn{background:var(--clash-warn);}',
  '.clash-proxy-status-dot.is-error{background:var(--clash-error);}',
  '.clash-proxy-status-dot.is-primary{background:var(--clash-primary);}',
  '.clash-proxy-status-dot.is-muted{background:var(--clash-text-3);}',
  '.clash-proxy-nav{display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;overflow-y:auto;padding:2px 0;}',
  '.clash-proxy-nav-item{display:flex;align-items:center;gap:10px;width:100%;height:34px;min-height:34px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--clash-text-2);font-family:inherit;font-size:13px;font-weight:500;text-align:left;cursor:pointer;transition:background 120ms ease,color 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-nav-item:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-nav-item:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-nav-item.is-active{background:var(--clash-primary);color:#FFFFFF;font-weight:650;}',
  '.clash-proxy-nav-item.is-active:hover{background:var(--clash-primary-hover);color:#FFFFFF;}',
  '.clash-proxy-nav-item.is-narrow{padding:0;justify-content:center;}',
  '.clash-proxy-nav-icon{flex:none;display:grid;place-items:center;color:inherit;}',
  '.clash-proxy-nav-icon svg{display:block;}',
  '.clash-proxy-nav-label{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-nav-item.is-narrow .clash-proxy-nav-label{display:none;}',
  '.clash-proxy-rail-foot{display:flex;flex-direction:column;gap:2px;padding-top:10px;margin-top:6px;border-top:1px solid var(--clash-border-soft);font-size:10px;color:var(--clash-text-3);line-height:1.4;}',
  '.clash-proxy-rail-foot.is-narrow{display:none;}',
  '.clash-proxy-rail-foot-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
  '.clash-proxy-rail-foot-row span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',

  // traffic widget -------------------------------------------------------
  '.clash-proxy-traffic{display:flex;flex-direction:column;gap:7px;padding:10px 2px 0;margin-top:8px;border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-traffic.is-narrow{display:none;}',
  '.clash-proxy-traffic-rates{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}',
  '.clash-proxy-traffic-rate{display:flex;align-items:center;gap:3px;min-width:0;font-family:var(--clash-mono);font-size:10px;font-weight:600;}',
  '.clash-proxy-traffic-rate.is-up{color:var(--clash-warn);}',
  '.clash-proxy-traffic-rate.is-down{color:var(--clash-primary);}',
  '.clash-proxy-traffic-rate svg{display:block;flex:none;}',
  '.clash-proxy-traffic-value{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-traffic-unit{flex:none;font-weight:400;opacity:0.8;}',
  '.clash-proxy-traffic-graph{width:100%;height:40px;display:block;overflow:hidden;}',
  '.clash-proxy-traffic-graph polyline{fill:none;stroke-width:1.5;stroke-linejoin:round;vector-effect:non-scaling-stroke;}',
  '.clash-proxy-spark-up{stroke:var(--clash-warn);}',
  '.clash-proxy-spark-down{stroke:var(--clash-primary);}',
  '.clash-proxy-traffic-memory{display:flex;align-items:center;gap:4px;font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-traffic-memory svg{flex:none;}',

  // main / header --------------------------------------------------------
  '.clash-proxy-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;}',
  '.clash-proxy-header{flex:none;display:flex;align-items:flex-start;gap:14px;padding:18px 24px 15px;background:var(--clash-bg-card);border-bottom:1px solid var(--clash-border-soft);}',
  '.clash-proxy-header-text{flex:1;min-width:0;}',
  '.clash-proxy-header-title{font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.3px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-header-sub{margin-top:4px;font-size:12px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-header-actions{flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;padding-top:2px;}',
  '.clash-proxy-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:18px 24px 32px;}',
  '.clash-proxy-scroll::-webkit-scrollbar,.clash-proxy-nav::-webkit-scrollbar,.clash-proxy-loglist::-webkit-scrollbar,.clash-proxy-table-wrap::-webkit-scrollbar{width:8px;height:8px;}',
  '.clash-proxy-scroll::-webkit-scrollbar-thumb,.clash-proxy-nav::-webkit-scrollbar-thumb,.clash-proxy-loglist::-webkit-scrollbar-thumb,.clash-proxy-table-wrap::-webkit-scrollbar-thumb{background:var(--clash-border);border-radius:99px;}',
  '.clash-proxy-scroll::-webkit-scrollbar-track,.clash-proxy-nav::-webkit-scrollbar-track,.clash-proxy-loglist::-webkit-scrollbar-track,.clash-proxy-table-wrap::-webkit-scrollbar-track{background:transparent;}',
  '.clash-proxy-content{display:flex;flex-direction:column;gap:14px;width:100%;max-width:1200px;margin:0 auto;}',
  '.clash-proxy-home{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start;}',
  '.clash-proxy-home-span{grid-column:1 / -1;}',

  // cards ----------------------------------------------------------------
  '.clash-proxy-card{display:flex;flex-direction:column;min-width:0;background:var(--clash-bg-card);border:1px solid var(--clash-border-soft);border-radius:var(--clash-radius);overflow:hidden;}',
  '.clash-proxy-card-head{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px;}',
  '.clash-proxy-card-heading{flex:1;min-width:0;}',
  '.clash-proxy-card-title{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:650;line-height:1.3;letter-spacing:-0.1px;margin:0;}',
  '.clash-proxy-card-title svg{flex:none;}',
  '.clash-proxy-card-subtitle{margin-top:3px;font-size:11px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-card-actions{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;}',
  '.clash-proxy-card-body{display:flex;flex-direction:column;gap:2px;padding:2px 16px 15px;}',
  '.clash-proxy-card-body.is-flush{padding:0;}',
  '.clash-proxy-card-body.is-tight{padding:0 10px 10px;}',
  '.clash-proxy-card.is-muted{opacity:0.72;}',

  // rows / kv ------------------------------------------------------------
  '.clash-proxy-row{display:flex;align-items:flex-start;gap:12px;padding:7px 0;min-width:0;}',
  '.clash-proxy-row+.clash-proxy-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-row.is-stack{flex-direction:column;align-items:stretch;gap:6px;}',
  '.clash-proxy-row-label{flex:0 1 auto;min-width:88px;font-size:12px;font-weight:550;line-height:1.5;color:var(--clash-text);}',
  '.clash-proxy-row-hint{display:block;margin-top:2px;font-size:10.5px;font-weight:400;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-row-control{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:8px;}',
  '.clash-proxy-row.is-stack .clash-proxy-row-control{justify-content:flex-start;}',
  '.clash-proxy-kv{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:6px 0;min-width:0;font-size:12px;}',
  '.clash-proxy-kv+.clash-proxy-kv{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-kv-key{flex:none;color:var(--clash-text-3);font-size:11px;}',
  '.clash-proxy-kv-value{min-width:0;text-align:right;font-size:12px;word-break:break-all;}',
  '.clash-proxy-mono{font-family:var(--clash-mono);font-size:11px;line-height:1.5;color:var(--clash-text-2);word-break:break-all;}',
  '.clash-proxy-muted{color:var(--clash-text-3);font-size:11px;}',
  '.clash-proxy-empty{padding:22px 12px;text-align:center;font-size:12px;color:var(--clash-text-3);}',
  '.clash-proxy-loading{display:flex;align-items:center;gap:8px;padding:14px 4px;font-size:12px;color:var(--clash-text-3);}',
  '.clash-proxy-spinner{flex:none;width:12px;height:12px;border-radius:99px;border:2px solid var(--clash-border);border-top-color:var(--clash-primary);animation:clash-proxy-spin 700ms linear infinite;}',
  '@keyframes clash-proxy-spin{to{transform:rotate(360deg);}}',
  '.clash-proxy-label{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;}',
  '.clash-proxy-label-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-country{display:inline-flex;align-items:center;justify-content:center;flex:none;height:13px;padding:0 3px;border-radius:3px;border:1px solid var(--clash-border);background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:9px;font-weight:600;letter-spacing:0.4px;line-height:1;color:var(--clash-text-2);}',
  '.clash-proxy-label.is-wrap .clash-proxy-label-text{white-space:normal;overflow:visible;text-overflow:clip;word-break:break-all;}',

  // chips / delay --------------------------------------------------------
  '.clash-proxy-chip{display:inline-flex;align-items:center;gap:3px;flex:none;height:16px;padding:0 5px;border-radius:4px;border:1px solid var(--clash-border);background:transparent;font-size:10px;line-height:1;font-weight:500;color:var(--clash-text-2);white-space:nowrap;}',
  '.clash-proxy-chip.is-primary{border-color:var(--clash-primary);color:var(--clash-primary);}',
  '.clash-proxy-chip.is-success{border-color:var(--clash-success);color:var(--clash-success);}',
  '.clash-proxy-chip.is-warn{border-color:var(--clash-warn);color:var(--clash-warn);}',
  '.clash-proxy-chip.is-error{border-color:var(--clash-error);color:var(--clash-error);}',
  '.clash-proxy-chip.is-muted{opacity:0.66;}',
  '.clash-proxy-delay{display:inline-flex;align-items:baseline;gap:2px;flex:none;font-family:var(--clash-mono);font-size:11px;font-weight:600;line-height:1;}',
  '.clash-proxy-delay.is-success{color:var(--clash-success);}',
  '.clash-proxy-delay.is-fast{color:var(--clash-delay-fast);}',
  '.clash-proxy-delay.is-warn{color:var(--clash-warn);}',
  '.clash-proxy-delay.is-error{color:var(--clash-error);}',
  '.clash-proxy-delay.is-untested{color:var(--clash-text-3);font-weight:400;}',
  '.clash-proxy-delay-unit{margin-left:1px;font-size:9px;font-weight:400;opacity:0.75;}',

  // buttons ----------------------------------------------------------------
  '.clash-proxy-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;height:30px;padding:0 12px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-card);color:var(--clash-text);font-family:inherit;font-size:12px;font-weight:550;line-height:1;white-space:nowrap;cursor:pointer;transition:background 120ms ease,border-color 120ms ease,opacity 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-btn:hover{background:var(--clash-bg-hover);}',
  '.clash-proxy-btn:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-btn:disabled{cursor:not-allowed;opacity:0.45;}',
  '.clash-proxy-btn.is-primary{border-color:var(--clash-primary);background:var(--clash-primary);color:#FFFFFF;}',
  '.clash-proxy-btn.is-primary:hover{background:var(--clash-primary-hover);border-color:var(--clash-primary-hover);}',
  '.clash-proxy-btn.is-danger{border-color:rgba(255,69,58,0.55);background:rgba(255,69,58,0.1);color:var(--clash-error);}',
  '.clash-proxy-btn.is-danger:hover{background:rgba(255,69,58,0.18);}',
  '.clash-proxy-btn.is-ghost{border-color:transparent;background:transparent;color:var(--clash-text-2);}',
  '.clash-proxy-btn.is-ghost:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-btn.is-small{height:24px;padding:0 8px;border-radius:6px;font-size:11px;}',
  '.clash-proxy-btn.is-icon{width:28px;padding:0;}',
  '.clash-proxy-btn.is-icon.is-small{width:24px;}',
  '.clash-proxy-btn.is-wide{width:100%;}',
  '.clash-proxy-btn.is-busy{opacity:0.7;cursor:progress;}',
  '.clash-proxy-btn svg{flex:none;display:block;}',
  '.clash-proxy-linklike{border:0;background:transparent;padding:0;font-family:inherit;font-size:11px;font-weight:500;color:var(--clash-primary);cursor:pointer;text-decoration:none;}',
  '.clash-proxy-linklike:hover{text-decoration:underline;}',

  // segmented --------------------------------------------------------------
  '.clash-proxy-segmented{display:inline-flex;align-items:center;gap:2px;flex:none;padding:2px;border:1px solid var(--clash-border-soft);border-radius:8px;background:var(--clash-bg-sunken);}',
  '.clash-proxy-segment{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;padding:0 11px;border:0;border-radius:6px;background:transparent;color:var(--clash-text-2);font-family:inherit;font-size:12px;font-weight:500;white-space:nowrap;cursor:pointer;transition:background 120ms ease,color 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-segment:hover{background:var(--clash-bg-hover);color:var(--clash-text);}',
  '.clash-proxy-segment:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-segment.is-active{background:var(--clash-primary);color:#FFFFFF;font-weight:650;}',
  '.clash-proxy-segment.is-active:hover{background:var(--clash-primary-hover);}',
  '.clash-proxy-segment:disabled{cursor:not-allowed;opacity:0.45;}',
  '.clash-proxy-segmented.is-small .clash-proxy-segment{height:22px;padding:0 8px;font-size:11px;}',
  '.clash-proxy-segmented.is-block{display:flex;width:100%;}',
  '.clash-proxy-segmented.is-block .clash-proxy-segment{flex:1;}',

  // form controls ---------------------------------------------------------
  '.clash-proxy-input{width:100%;height:30px;padding:0 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:inherit;font-size:12px;line-height:1;outline:none;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-input::placeholder{color:var(--clash-text-3);}',
  '.clash-proxy-input:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-input:disabled{cursor:not-allowed;opacity:0.5;}',
  '.clash-proxy-input.is-mono{font-family:var(--clash-mono);font-size:11px;}',
  '.clash-proxy-input.is-compact{height:26px;font-size:11px;}',
  '.clash-proxy-textarea{width:100%;min-height:64px;padding:8px 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:var(--clash-mono);font-size:11px;line-height:1.55;resize:vertical;outline:none;}',
  '.clash-proxy-textarea:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-select-wrap{position:relative;display:inline-flex;align-items:center;min-width:0;}',
  '.clash-proxy-select{width:100%;height:30px;padding:0 26px 0 10px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);font-family:inherit;font-size:12px;line-height:1;outline:none;cursor:pointer;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-select:focus{border-color:var(--clash-primary);box-shadow:0 0 0 2px var(--clash-ring);}',
  '.clash-proxy-select-wrap svg{position:absolute;right:8px;pointer-events:none;color:var(--clash-text-3);}',
  '.clash-proxy-switch{position:relative;flex:none;width:36px;height:20px;border:1px solid var(--clash-border);border-radius:99px;background:var(--clash-bg-sunken);cursor:pointer;padding:0;transition:background 140ms ease,border-color 140ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-switch:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-switch:disabled{cursor:not-allowed;opacity:0.5;}',
  '.clash-proxy-switch.is-on{background:var(--clash-primary);border-color:var(--clash-primary);}',
  '.clash-proxy-switch-knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:99px;background:var(--clash-text-2);transition:transform 140ms ease,background 140ms ease;}',
  '.clash-proxy-switch.is-on .clash-proxy-switch-knob{background:#FFFFFF;transform:translateX(16px);}',

  // banners / notices -----------------------------------------------------
  '.clash-proxy-banner{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);font-size:12px;line-height:1.5;}',
  '.clash-proxy-banner.is-warn{border-color:rgba(255,159,10,0.5);background:rgba(255,159,10,0.1);}',
  '.clash-proxy-banner.is-error{border-color:rgba(255,69,58,0.5);background:rgba(255,69,58,0.1);}',
  '.clash-proxy-banner.is-primary{border-color:rgba(10,132,255,0.45);background:rgba(10,132,255,0.1);}',
  '.clash-proxy-banner-body{flex:1;min-width:0;}',
  '.clash-proxy-banner-title{font-weight:650;}',
  '.clash-proxy-banner-code{margin-left:6px;font-family:var(--clash-mono);font-size:10px;font-weight:400;color:var(--clash-text-3);}',
  '.clash-proxy-banner-msg{margin-top:2px;color:var(--clash-text-2);word-break:break-word;}',
  '.clash-proxy-banner-dismiss{flex:none;margin-left:auto;}',
  '.clash-proxy-notice{display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px solid rgba(10,132,255,0.4);border-radius:8px;background:rgba(10,132,255,0.1);font-size:12px;color:var(--clash-text);}',
  '.clash-proxy-notice-text{flex:1;min-width:0;}',
  '.clash-proxy-notice-dismiss{flex:none;}',

  // home ----------------------------------------------------------------
  '.clash-proxy-state-line{display:flex;align-items:center;gap:8px;padding:2px 0 6px;}',
  '.clash-proxy-state-text{font-size:13px;font-weight:650;}',
  '.clash-proxy-state-meta{margin-left:auto;font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-kernel-actions{display:flex;gap:8px;flex-wrap:wrap;padding-top:10px;}',
  '.clash-proxy-mode-note{margin-top:8px;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-result{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:2px 0 4px;font-size:12px;min-height:30px;}',
  '.clash-proxy-test-url{font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);word-break:break-all;width:100%;}',
  '.clash-proxy-now-row{display:flex;align-items:center;gap:8px;padding:6px 0;min-width:0;}',
  '.clash-proxy-now-row+.clash-proxy-now-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-now-group{flex:none;max-width:40%;font-size:12px;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-now-value{flex:1;min-width:0;display:flex;align-items:center;gap:6px;justify-content:flex-end;font-size:12px;color:var(--clash-text-2);}',
  '.clash-proxy-facts{display:flex;flex-direction:column;}',
  '.clash-proxy-mem-line{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--clash-text-2);}',
  '.clash-proxy-mem-line svg{flex:none;color:var(--clash-text-3);}',

  // proxies ----------------------------------------------------------------
  '.clash-proxy-page-tools{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-group-type-note{flex:none;font-size:10.5px;color:var(--clash-text-3);white-space:nowrap;}',
  '.clash-proxy-groups-card .clash-proxy-card-body{padding:0;}',
  '.clash-proxy-group{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-top:1px solid var(--clash-border-soft);min-width:0;}',
  '.clash-proxy-group:first-child{border-top:0;}',
  '.clash-proxy-group.is-focused{background:rgba(10,132,255,0.06);box-shadow:inset 3px 0 0 var(--clash-primary);}',
  '.clash-proxy-group-head{display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;}',
  '.clash-proxy-group-title{display:flex;align-items:center;gap:7px;min-width:0;font-size:13px;font-weight:700;letter-spacing:-0.1px;}',
  '.clash-proxy-group-title>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-group-title svg{flex:none;color:var(--clash-text-3);}',
  '.clash-proxy-group-note{flex:1;min-width:0;display:flex;align-items:center;gap:5px;justify-content:flex-end;font-size:11px;color:var(--clash-text-3);overflow:hidden;}',
  '.clash-proxy-group-note .clash-proxy-label{max-width:220px;color:var(--clash-text-2);}',
  '.clash-proxy-group-tools{flex:none;display:flex;align-items:center;gap:6px;}',
  '.clash-proxy-group-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:99px;border:1px solid var(--clash-border-soft);background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-subgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;}',
  '.clash-proxy-mini{display:flex;flex-direction:column;gap:5px;min-width:0;padding:9px 11px;border:1px solid var(--clash-border);border-radius:8px;background:var(--clash-bg-sunken);color:var(--clash-text);text-align:left;cursor:pointer;font-family:inherit;transition:border-color 120ms ease,background 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-mini:hover{border-color:var(--clash-border-strong);background:var(--clash-bg-hover);}',
  '.clash-proxy-mini:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-mini.is-active{border-color:var(--clash-primary);background:rgba(10,132,255,0.12);box-shadow:inset 3px 0 0 var(--clash-primary);}',
  '.clash-proxy-mini-name{display:flex;align-items:center;gap:5px;min-width:0;font-size:12px;font-weight:650;}',
  '.clash-proxy-mini-name .clash-proxy-label{min-width:0;}',
  '.clash-proxy-mini-meta{display:flex;align-items:center;gap:5px;min-width:0;font-size:10.5px;color:var(--clash-text-3);}',
  '.clash-proxy-mini-now{display:flex;align-items:center;gap:4px;min-width:0;font-size:11px;color:var(--clash-text-2);}',
  '.clash-proxy-mini-now .clash-proxy-label{min-width:0;}',
  '.clash-proxy-node-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:8px;}',
  '.clash-proxy-node{position:relative;display:flex;flex-direction:column;gap:7px;min-width:0;min-height:58px;padding:8px 10px;border:1px solid var(--clash-border);border-left:3px solid transparent;border-radius:10px;background:var(--clash-bg-sunken);color:var(--clash-text);text-align:left;font-family:inherit;cursor:pointer;transition:border-color 120ms ease,background 120ms ease;-webkit-appearance:none;appearance:none;}',
  '.clash-proxy-node:hover{border-color:var(--clash-border-strong);background:var(--clash-bg-hover);}',
  '.clash-proxy-node:focus-visible{outline:2px solid var(--clash-ring);outline-offset:1px;}',
  '.clash-proxy-node.is-selected{border-left-color:var(--clash-primary);border-color:rgba(10,132,255,0.45);background:rgba(10,132,255,0.14);}',
  '.clash-proxy-node-row{display:flex;align-items:center;gap:6px;min-width:0;}',
  '.clash-proxy-node-name{flex:1;min-width:0;font-size:12px;font-weight:650;line-height:1.25;}',
  '.clash-proxy-node-delay{flex:none;}',
  '.clash-proxy-node-check{flex:none;display:grid;place-items:center;color:var(--clash-primary);}',
  '.clash-proxy-node-chips{display:flex;align-items:center;gap:3px;min-width:0;overflow:hidden;}',

  // subscription ---------------------------------------------------------
  '.clash-proxy-sub-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-sub-toolbar .clash-proxy-input{flex:1;min-width:220px;width:auto;}',
  '.clash-proxy-profile{display:flex;flex-direction:column;gap:7px;padding:13px 16px;}',
  '.clash-proxy-profile-top{display:flex;align-items:center;gap:9px;min-width:0;}',
  '.clash-proxy-profile-drag{flex:none;color:var(--clash-text-3);display:grid;place-items:center;}',
  '.clash-proxy-profile-name{flex:1;min-width:0;font-size:14px;font-weight:700;letter-spacing:-0.1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
  '.clash-proxy-profile-host{font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-2);word-break:break-all;}',
  '.clash-proxy-profile-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-profile-path{font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-3);word-break:break-all;}',
  '.clash-proxy-profile-usage{margin-top:2px;padding-top:8px;border-top:1px solid var(--clash-border-soft);font-size:10.5px;line-height:1.5;color:var(--clash-text-3);}',
  '.clash-proxy-ext-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;}',
  '.clash-proxy-ext-note{padding:2px 0 4px;font-size:11px;line-height:1.55;color:var(--clash-text-3);}',

  // connections ---------------------------------------------------------
  '.clash-proxy-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-search{position:relative;flex:1;min-width:180px;display:flex;align-items:center;}',
  '.clash-proxy-search .clash-proxy-input{padding-left:28px;}',
  '.clash-proxy-search svg{position:absolute;left:9px;pointer-events:none;color:var(--clash-text-3);}',
  '.clash-proxy-totals{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-totals b{font-family:var(--clash-mono);font-weight:600;color:var(--clash-text-2);}',
  '.clash-proxy-table-wrap{width:100%;overflow-x:auto;}',
  '.clash-proxy-table{width:100%;border-collapse:collapse;font-size:12px;}',
  '.clash-proxy-table th{position:sticky;top:0;z-index:1;padding:8px 10px;background:var(--clash-bg-card);border-bottom:1px solid var(--clash-border);font-size:11px;font-weight:600;text-align:left;color:var(--clash-text-3);white-space:nowrap;}',
  '.clash-proxy-table td{padding:7px 10px;border-bottom:1px solid var(--clash-border-soft);vertical-align:middle;white-space:nowrap;color:var(--clash-text-2);}',
  '.clash-proxy-table tbody tr{cursor:pointer;}',
  '.clash-proxy-table tbody tr:hover td{background:var(--clash-bg-hover);}',
  '.clash-proxy-table tbody tr.is-selected td{background:rgba(10,132,255,0.12);}',
  '.clash-proxy-table tr:focus-visible{outline:2px solid var(--clash-ring);outline-offset:-2px;}',
  '.clash-proxy-table .clash-proxy-is-num{text-align:right;font-family:var(--clash-mono);font-size:11px;}',
  '.clash-proxy-conn-host{max-width:230px;overflow:hidden;text-overflow:ellipsis;color:var(--clash-text);}',
  '.clash-proxy-conn-rule{max-width:190px;overflow:hidden;text-overflow:ellipsis;font-size:11px;}',
  '.clash-proxy-conn-chains{max-width:210px;overflow:hidden;text-overflow:ellipsis;font-size:10.5px;color:var(--clash-text-3);}',
  '.clash-proxy-conn-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end;}',
  '.clash-proxy-is-check{width:28px;text-align:center;}',
  '.clash-proxy-is-check input{accent-color:var(--primary-main,#5b5c9d);cursor:pointer;}',
  '.clash-proxy-table-empty{padding:26px 12px;text-align:center;font-size:12px;color:var(--clash-text-3);}',

  // rules -----------------------------------------------------------------
  '.clash-proxy-rules-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-rules-meta b{font-family:var(--clash-mono);font-weight:600;color:var(--clash-text-2);}',
  '.clash-proxy-rule-payload{max-width:340px;overflow:hidden;text-overflow:ellipsis;font-family:var(--clash-mono);font-size:11px;color:var(--clash-text);}',
  '.clash-proxy-rule-proxy{display:flex;align-items:center;gap:4px;min-width:0;}',
  '.clash-proxy-rule-type{font-family:var(--clash-mono);font-size:10px;color:var(--clash-text-3);}',
  '.clash-proxy-table tbody tr.is-disabled td{opacity:0.55;}',
  '.clash-proxy-rules-foot{display:flex;align-items:center;justify-content:center;padding:10px 0 0;}',

  // logs -----------------------------------------------------------------
  '.clash-proxy-log-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-loglist{display:flex;flex-direction:column;gap:1px;max-height:560px;overflow:auto;padding:6px;border:1px solid var(--clash-border-soft);border-radius:8px;background:var(--clash-bg-sunken);font-family:var(--clash-mono);font-size:11px;line-height:1.55;}',
  '.clash-proxy-logline{display:flex;align-items:flex-start;gap:8px;padding:1px 4px;border-radius:4px;min-width:0;}',
  '.clash-proxy-logline:hover{background:var(--clash-bg-hover);}',
  '.clash-proxy-log-time{flex:none;color:var(--clash-text-3);font-size:10px;padding-top:1px;}',
  '.clash-proxy-log-level{flex:none;min-width:36px;text-align:center;font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;padding:1px 3px;border:1px solid var(--clash-border);border-radius:3px;color:var(--clash-text-3);}',
  '.clash-proxy-log-level.is-info{color:var(--clash-primary);border-color:rgba(10,132,255,0.5);}',
  '.clash-proxy-log-level.is-warn{color:var(--clash-warn);border-color:rgba(255,159,10,0.5);}',
  '.clash-proxy-log-level.is-error{color:var(--clash-error);border-color:rgba(255,69,58,0.5);}',
  '.clash-proxy-log-msg{flex:1;min-width:0;color:var(--clash-text-2);white-space:pre-wrap;word-break:break-word;}',
  '.clash-proxy-log-empty{padding:20px 8px;text-align:center;font-size:11px;color:var(--clash-text-3);}',

  // test -----------------------------------------------------------------
  '.clash-proxy-test-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
  '.clash-proxy-test-head .clash-proxy-select-wrap{min-width:200px;}',
  '.clash-proxy-test-progress{font-family:var(--clash-mono);font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-totals{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:2px 0 6px;font-size:11px;color:var(--clash-text-3);}',
  '.clash-proxy-test-totals span{display:flex;align-items:center;gap:4px;}',
  '.clash-proxy-testlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px;max-height:560px;overflow:auto;padding:2px;}',
  '.clash-proxy-testrow{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 9px;border:1px solid var(--clash-border-soft);border-radius:7px;background:var(--clash-bg-sunken);font-size:12px;}',
  '.clash-proxy-testrow.is-error{border-color:rgba(255,69,58,0.35);}',
  '.clash-proxy-testrow-name{flex:1;min-width:0;}',
  '.clash-proxy-test-state{flex:none;font-size:10px;color:var(--clash-text-3);}',

  // settings --------------------------------------------------------------
  '.clash-proxy-settings{display:flex;flex-direction:column;gap:14px;}',
  '.clash-proxy-settings-card .clash-proxy-card-body{gap:0;}',
  '.clash-proxy-settings-row{display:flex;align-items:flex-start;gap:14px;padding:9px 0;min-width:0;}',
  '.clash-proxy-settings-row+.clash-proxy-settings-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-settings-label{flex:0 1 46%;min-width:0;}',
  '.clash-proxy-settings-label b{display:block;font-size:12px;font-weight:550;line-height:1.5;}',
  '.clash-proxy-settings-label span{display:block;margin-top:2px;font-size:10.5px;line-height:1.45;color:var(--clash-text-3);}',
  '.clash-proxy-settings-control{flex:1;min-width:0;display:flex;justify-content:flex-end;align-items:center;gap:6px;}',
  '.clash-proxy-settings-control.is-wide{flex:0 1 52%;}',
  '.clash-proxy-settings-control .clash-proxy-input,.clash-proxy-settings-control .clash-proxy-select-wrap{max-width:300px;}',
  '.clash-proxy-check-row{display:flex;align-items:center;gap:9px;padding:7px 0;min-width:0;}',
  '.clash-proxy-check-row+.clash-proxy-check-row{border-top:1px solid var(--clash-border-soft);}',
  '.clash-proxy-check-icon{flex:none;display:grid;place-items:center;width:16px;height:16px;}',
  '.clash-proxy-check-icon.is-ok{color:var(--clash-success);}',
  '.clash-proxy-check-icon.is-fail{color:var(--clash-error);}',
  '.clash-proxy-check-name{flex:none;font-size:12px;font-weight:550;}',
  '.clash-proxy-check-detail{flex:1;min-width:0;text-align:right;font-family:var(--clash-mono);font-size:10.5px;color:var(--clash-text-3);overflow:hidden;text-overflow:ellipsis;}',
  '.clash-proxy-settings-footer{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:2px;}',

  // responsive ------------------------------------------------------------
  '@media (max-width: 900px){.clash-proxy-header{padding:14px 16px 12px;}.clash-proxy-header-title{font-size:19px;}.clash-proxy-scroll{padding:14px 16px 24px;}.clash-proxy-row-label{min-width:76px;}.clash-proxy-settings-row{flex-direction:column;gap:6px;}.clash-proxy-settings-control{justify-content:flex-start;}.clash-proxy-settings-control.is-wide{flex-basis:auto;}.clash-proxy-settings-control .clash-proxy-input,.clash-proxy-settings-control .clash-proxy-select-wrap{max-width:none;}.clash-proxy-group-note{display:none;}.clash-proxy-node-grid{grid-template-columns:repeat(auto-fill,minmax(168px,1fr));}.clash-proxy-subgrid{grid-template-columns:1fr;}}',
  '@media (max-width: 720px){.clash-proxy-header-actions{display:none;}.clash-proxy-content{gap:12px;}.clash-proxy-home{grid-template-columns:1fr;}.clash-proxy-node-grid{grid-template-columns:1fr;}.clash-proxy-testlist{grid-template-columns:1fr;}.clash-proxy-table .clash-proxy-is-optional{display:none;}}',
  `
  /* Sidebar, page shell and shared controls mirror the Verge layout. */
  .clash-proxy-panel {
    --clash-shell: #f5f5f5;
    --clash-bg-app: #f5f5f5;
    --clash-bg-card: #fff;
    --clash-bg-sunken: #f5f5f5;
    --clash-primary: #007aff;
    --clash-primary-fill: #007aff;
    --clash-primary-hover: #3d94ff;
    --clash-text: #000;
    --clash-text-2: #3c3c43;
    --clash-text-3: #8e8e93;
    --clash-border-soft: rgba(0,0,0,.08);
    --clash-border: rgba(0,0,0,.23);
    --clash-selected: #d9e3f5;
    --clash-selected-text: #1f1f1f;
    --clash-secondary: #fc9b76;
    --clash-radius: 8px;
    --clash-font: -apple-system,BlinkMacSystemFont,"Microsoft YaHei UI","Microsoft YaHei",Roboto,"Helvetica Neue",Arial,sans-serif;
    font-size: 14px;
    container-type: inline-size;
  }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel:not([data-clash-theme="light"]) {
      --clash-shell: #2e303d;
      --clash-bg-app: #1e1f27;
      --clash-bg-card: #282a36;
      --clash-bg-sunken: #2e303d;
      --clash-text: #fff;
      --clash-text-2: #ebebf5;
      --clash-text-3: #a3a4af;
      --clash-selected: #334d7a;
      --clash-selected-text: #fff;
      --clash-secondary: #ff9f0a;
      --clash-border-soft: rgba(255,255,255,.1);
      --clash-border: rgba(255,255,255,.23);
    }
  }
  .clash-proxy-panel[data-clash-theme="dark"] {
      --clash-shell: #2e303d;
      --clash-bg-app: #1e1f27;
      --clash-bg-card: #282a36;
      --clash-bg-sunken: #2e303d;
      --clash-text: #fff;
      --clash-text-2: #ebebf5;
      --clash-text-3: #a3a4af;
      --clash-selected: #334d7a;
      --clash-selected-text: #fff;
      --clash-secondary: #ff9f0a;
      --clash-border-soft: rgba(255,255,255,.1);
      --clash-border: rgba(255,255,255,.23);
    }
  .clash-proxy-rail {
    flex: 0 0 200px;
    width: 200px;
    padding: 5px 10px 8px;
    gap: 0;
    background: var(--clash-shell);
  }
  .clash-proxy-brand { height: 59px; flex: none; padding: 0 10px; }
  .clash-proxy-brand-glyph { width: 30px; height: 36px; background: none; color: inherit; }
  .clash-proxy-brand-name { font: 700 20px/1.25 system-ui,sans-serif; letter-spacing: -.5px; }
  .clash-proxy-nav { padding: 12px 0 0; gap: 8px; scrollbar-width: none; }
  .clash-proxy-nav-item {
    position: relative;
    height: 48px;
    min-height: 48px;
    padding: 0 14px;
    color: var(--clash-text);
    font-size: 16px;
    font-weight: 700;
  }
  .clash-proxy-nav-item.is-active,
  .clash-proxy-nav-item.is-active:hover { background: var(--clash-selected); color: var(--clash-selected-text); }
  .clash-proxy-nav-label { position: absolute; inset-inline: 40px 33px; text-align: center; }
  .clash-proxy-panel[lang="zh"] .clash-proxy-nav-label { letter-spacing: .3em; text-indent: .3em; }
  .clash-proxy-rail-foot { display: none; }
  .clash-proxy-header {
    height: 63px;
    padding: 5px 20px 0;
    align-items: center;
    background: var(--clash-shell);
  }
  .clash-proxy-header-title { font-size: 20px; line-height: 1.5; letter-spacing: 0; }
  .clash-proxy-header-sub { display: none; }
  .clash-proxy-header-actions { display: flex; gap: 6px; padding: 0; }
  .clash-proxy-header-actions .clash-proxy-btn svg { width: 22px; height: 22px; }
  .clash-proxy-scroll { padding: 10px 18px 20px 10px; }
  .clash-proxy-content { max-width: none; gap: 8px; }
  .clash-proxy-card { border: 0; border-radius: 8px; }
  .clash-proxy-card-title { font-size: 16px; font-weight: 700; letter-spacing: 0; }
  .clash-proxy-card-head { align-items: center; }
  .clash-proxy-input,.clash-proxy-select {
    height: 38px;
    border-radius: 4px;
    background: transparent;
    font-family: inherit;
    font-size: 16px;
  }
  .clash-proxy-switch { width: 42px; height: 26px; background: #b7b7b7; border: 0; }
  .clash-proxy-switch-knob { width: 22px; height: 22px; background: #fff; }
  .clash-proxy-switch.is-on .clash-proxy-switch-knob { transform: translateX(16px); }
  .clash-proxy-home { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; align-items: stretch; padding-top: 2px; }
  .clash-proxy-home .clash-proxy-card-head {
    min-height: 55px;
    padding: 8px 16px;
    border-bottom: 1px solid var(--clash-border-soft);
  }
  .clash-proxy-home .clash-proxy-card-title { gap: 12px; font-size: 18px; font-weight: 400; }
  .clash-proxy-home .clash-proxy-card-title > svg {
    width: 38px;
    height: 38px;
    padding: 8px;
    color: var(--clash-primary);
    background: color-mix(in srgb,var(--clash-primary) 13%,transparent);
    border-radius: 6px;
  }
  .clash-proxy-home .clash-proxy-card-subtitle { display: none; }
  .clash-proxy-home .clash-proxy-card-body { padding: 16px; gap: 8px; }
  .clash-proxy-settings { display: grid; grid-template-columns: repeat(2,344px); gap: 13px; align-items: start; }
  .clash-proxy-settings-grid,.clash-proxy-settings-footer { grid-column: 1 / -1; }
  .clash-proxy-settings .clash-proxy-card-head { min-height: 55px; padding: 16px; }
  .clash-proxy-settings .clash-proxy-card-title > svg,.clash-proxy-settings .clash-proxy-card-subtitle { display: none; }
  .clash-proxy-settings-row { align-items: center; min-height: 44px; padding: 4px 0; }
  .clash-proxy-settings-row + .clash-proxy-settings-row { border-top: 0; }
  .clash-proxy-settings-label b { font-size: 14px; font-weight: 400; }
  .clash-proxy-settings-label span { font-size: 11px; }
  .clash-proxy-groups-card { background: transparent; overflow: visible; }
  .clash-proxy-groups-card > .clash-proxy-card-head { display: none; }
  .clash-proxy-groups-card > .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-group { padding: 0 16px; border: 0; border-radius: 8px; background: var(--clash-bg-card); }
  .clash-proxy-group-head { min-height: 69px; flex-wrap: nowrap; }
  .clash-proxy-group-icon { flex: none; object-fit: contain; margin-right: 4px; border-radius: 6px; }
  .clash-proxy-group-overview { display: grid; gap: 8px; flex: 1; min-width: 0; }
  .clash-proxy-group-title { font-size: 16px; letter-spacing: 0; }
  .clash-proxy-group-note { justify-content: flex-start; font-size: 13px; gap: 8px; }
  .clash-proxy-group-note .clash-proxy-label { color: var(--clash-text-3); }
  .clash-proxy-group-note .clash-proxy-chip { color: var(--clash-primary); border-color: var(--clash-primary); border-radius: 4px; background: transparent; }
  .clash-proxy-group-badge { height: 24px; min-width: 24px; justify-content: center; border: 0; font-family: inherit; font-size: 13px; font-weight: 400; color: var(--clash-primary); background: color-mix(in srgb,var(--clash-primary) 12%,transparent); }
  .clash-proxy-group > :last-child:not(.clash-proxy-group-head) { margin-bottom: 12px; }
  .clash-proxy-content[data-clash-tab-content="proxies"] .clash-proxy-page-tools { margin-bottom: 0; }

  .clash-proxy-brand { gap: 8px; padding-right: 0; }
  .clash-proxy-brand-name { overflow: hidden; font-size: 20px; }
  .clash-proxy-brand-glyph svg { flex: none; }
  .clash-proxy-nav-item.is-active .clash-proxy-nav-icon { color: var(--clash-text); }
  .clash-proxy-traffic { margin: 0 10px; padding: 0; border: 0; gap: 0; }
  .clash-proxy-traffic > .clash-proxy-traffic-graph { height: 52px; border-top: 1px solid var(--clash-border-soft); border-bottom: 1px solid var(--clash-primary); }
  .clash-proxy-traffic-rates { flex-direction: column; align-items: stretch; gap: 0; }
  .clash-proxy-traffic-rate,.clash-proxy-traffic-memory {
    display: grid;
    grid-template-columns: 20px 1fr 24px;
    height: 30px;
    font: 400 16px/1.5 var(--clash-font);
    text-align: center;
    color: var(--clash-text);
  }
  .clash-proxy-traffic-rate.is-up { color: var(--clash-secondary); }
  .clash-proxy-traffic-rate .clash-proxy-glyph { color: var(--clash-text-3); }
  .clash-proxy-traffic-unit { justify-self: end; font-size: 12px; opacity: 1; color: var(--clash-text); }
  .clash-proxy-header-actions .clash-proxy-btn.is-icon { width: 34px; height: 34px; border: 0; background: transparent; }
  .clash-proxy-home-subscription,.clash-proxy-home-current { min-height: 261px; }
  .clash-proxy-home-kernel,.clash-proxy-home-mode { min-height: 234px; }
  .clash-proxy-home .clash-proxy-btn { font-size: 13px; }
  .clash-proxy-home .clash-proxy-kv { font-size: 14px; }
  .clash-proxy-home-kernel .clash-proxy-card-body { gap: 2px; }
  .clash-proxy-home-kernel .clash-proxy-kv { padding-block: 2px; }
  .clash-proxy-home-current .clash-proxy-now-row:first-child {
    padding: 8px;
    background: color-mix(in srgb,var(--clash-primary) 7%,var(--clash-bg-card));
    border: 1px solid color-mix(in srgb,var(--clash-primary) 15%,var(--clash-bg-card));
    border-radius: 4px;
  }
  .clash-proxy-home-mode .clash-proxy-segmented { margin-top: 8px; border: 0; background: transparent; gap: 8px; }
  .clash-proxy-home-mode .clash-proxy-segment { min-height: 39px; font-size: 14px; background: var(--clash-bg-sunken); }
  .clash-proxy-home-mode .clash-proxy-segment.is-active { background: var(--clash-primary); color: #fff; }
  .clash-proxy-home-mode .clash-proxy-mode-note { padding: 8px; text-align: center; border: 1px solid var(--clash-primary); border-radius: 4px; }
  .clash-proxy-home-plot { position: relative; display: flex; flex-direction: column; text-align: right; padding: 8px; height: 132px; background: color-mix(in srgb,var(--clash-text) 8%,var(--clash-bg-card)); border: 1px solid var(--clash-border); border-radius: 8px; color: var(--clash-primary); }
  .clash-proxy-home-plot span:first-child { color: var(--clash-secondary); }
  .clash-proxy-home-plot .clash-proxy-traffic-graph { flex: 1; min-height: 0; }
  .clash-proxy-home-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; }
  .clash-proxy-home-metric { display: flex; gap: 8px; align-items: center; min-height: 64px; padding: 10px; border: 1px solid var(--clash-border); border-radius: 8px; background: color-mix(in srgb,var(--clash-primary) 5%,var(--clash-bg-card)); font-size: 12px; }
  .clash-proxy-home-metric svg { flex: none; color: var(--clash-primary); }
  .clash-proxy-home-metric strong { display: block; margin-top: 4px; font-size: 16px; }
  .clash-proxy-content[data-clash-tab-content="subscription"] > .clash-proxy-card { width: min(100%,232px); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid { grid-template-columns: repeat(2,minmax(0,232px)); }
  .clash-proxy-content[data-clash-tab-content="logs"] .clash-proxy-logs-card,
  .clash-proxy-content[data-clash-tab-content="rules"] .clash-proxy-rules-card,
  .clash-proxy-content[data-clash-tab-content="test"] .clash-proxy-card { background: transparent; }
  .clash-proxy-logs-card .clash-proxy-loglist { background: transparent; }
  @container (max-width: 650px) {
    .clash-proxy-home,.clash-proxy-settings { grid-template-columns: minmax(0,1fr); }
    .clash-proxy-header { padding-inline: 10px; }
  }
  .clash-proxy-main { position: relative; }
  .clash-proxy-header { height: 63px; }
  .clash-proxy-header .clash-proxy-header-title { font: 700 20px/1.5 system-ui,sans-serif; }
  .clash-proxy-panel { font-family: system-ui,sans-serif; }
  .clash-proxy-nav-item { border-radius: 8px; }
  .clash-proxy-traffic > .clash-proxy-traffic-graph {
    background: linear-gradient(var(--clash-border-soft),var(--clash-border-soft)) center / 100% 1px no-repeat;
  }
  .clash-proxy-page-actions {
    position: absolute; z-index: 2; top: 17px; right: 21px;
    display: flex; align-items: center; gap: 16px; height: 32px;
  }
  .clash-proxy-page-actions .clash-proxy-btn { min-width: 64px; height: 31px; font-size: 13px; }
  .clash-proxy-page-actions .clash-proxy-btn.is-icon {
    width: 34px; min-width: 34px; background: transparent; border: 0; color: var(--clash-text);
  }
  .clash-proxy-page-actions .clash-proxy-btn.is-icon svg { width: 24px; height: 24px; }
  .clash-proxy-main:has(.clash-proxy-page-actions) .clash-proxy-header-actions:empty { display: none; }
  .clash-proxy-scroll:has([data-clash-tab-content="rules"]),
  .clash-proxy-scroll:has([data-clash-tab-content="logs"]),
  .clash-proxy-scroll:has([data-clash-tab-content="test"]) { padding: 0; }
  .clash-proxy-content[data-clash-tab-content="logs"],
  .clash-proxy-content[data-clash-tab-content="test"],
  .clash-proxy-logs-card, .clash-proxy-logs-card > .clash-proxy-card-body { min-height: 100%; flex: 1; }
  .clash-proxy-scroll:has(.clash-proxy-logs-card) { display: flex; flex-direction: column; }
  .clash-proxy-loglist { max-height: none; border: 0; padding: 0; }
  .clash-proxy-logline { margin-inline: 12px; padding: 8px 0; font: 14px/1.35 system-ui,sans-serif; }
  .clash-proxy-log-level { background: transparent; text-transform: uppercase; }
  .clash-proxy-log-level.is-info { color: var(--clash-primary); }
  .clash-proxy-log-msg { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .clash-proxy-list-filter {
    margin: 10px 10px 4px; display: flex; gap: 8px; align-items: center;
  }
  .clash-proxy-list-filter .clash-proxy-select { width: 102px; }
  .clash-proxy-filter { position: relative; flex: 1; min-width: 0; }
  .clash-proxy-filter > .clash-proxy-input, .clash-proxy-list-filter .clash-proxy-select {
    height: 34px; background: var(--clash-bg-card); font-size: 16px;
  }
  .clash-proxy-filter > .clash-proxy-input { padding: 0 78px 0 9px; }
  .clash-proxy-filter-flags { position: absolute; top: 0; right: 6px; height: 100%; display: flex; align-items: center; gap: 2px; }
  .clash-proxy-filter-flags button {
    border: 0; background: transparent; border-radius: 3px;
    color: var(--clash-text-3); font: 14px/1 system-ui,sans-serif; padding: 3px;
  }
  .clash-proxy-filter-flags button:nth-child(2) { text-decoration: underline; }
  .clash-proxy-filter-flags button:last-child { font-weight: 700; font-size: 18px; }
  .clash-proxy-filter-flags button[aria-pressed="true"] { color: var(--clash-primary); background: var(--clash-selected); }
  .clash-proxy-rules-card > .clash-proxy-card-body { gap: 0; }
  .clash-proxy-rule-row {
    min-height: 58px; display: flex; align-items: flex-start; gap: 18px;
    border-bottom: 1px solid var(--clash-border-soft); padding: 5px 16px;
    font: 14px/1.6 system-ui,sans-serif; user-select: text;
  }
  .clash-proxy-rule-row.is-disabled { opacity: .5; }
  .clash-proxy-rule-number { width: 30px; flex: none; text-align: center; line-height: 28px; }
  .clash-proxy-rule-value { font-size: 16px; line-height: 28px; overflow-wrap: anywhere; }
  .clash-proxy-rule-kind { display: inline-block; min-width: 120px; margin-right: 24px; }
  .clash-proxy-inbox { display: grid; justify-items: center; align-content: center; color: #68696e; font-size: 20px; }
  .clash-proxy-inbox-centered { flex: 1; min-height: 130px; }
  [data-clash-tab-content="test"] > .clash-proxy-inbox { margin-top: 10px; }
  .clash-proxy-test-toggle { text-align: center; }
  .clash-proxy-home .clash-proxy-card-head { height: 55px; }
  .clash-proxy-home .clash-proxy-card-actions { gap: 8px; }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn {
    color: var(--clash-primary); border-color: color-mix(in srgb,var(--clash-primary) 52%,transparent); min-height: 30px; border-radius: 6px;
  }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn.is-icon { border: 0; color: var(--clash-text); background: transparent; }
  .clash-proxy-home .clash-proxy-card-actions .clash-proxy-btn.is-icon svg { width: 21px; height: 21px; }
  .clash-proxy-home-current .clash-proxy-card-actions .clash-proxy-btn:not(.is-icon) { flex-direction: row-reverse; }
  .clash-proxy-home-profile-row { display: flex; align-items: center; gap: 9px; min-height: 29px; font-size: 14px; }
  .clash-proxy-home-profile-row svg { color: var(--clash-text-3); }
  .clash-proxy-profile-progress { height: 8px; border-radius: 8px; background: color-mix(in srgb,var(--clash-primary) 13%,var(--clash-bg-card)); margin-top: 32px; }
  .clash-proxy-current-chip {
    min-height: 66px; border: 1px solid color-mix(in srgb,var(--clash-primary) 16%,transparent);
    border-radius: 4px; padding: 8px; display: flex; align-items: center; justify-content: space-between;
    background: color-mix(in srgb,var(--clash-primary) 6%,var(--clash-bg-card));
  }
  .clash-proxy-current-name { font-size: 16px; }
  .clash-proxy-current-types { display: flex; gap: 2px; }
  .clash-proxy-current-types .clash-proxy-chip { border-radius: 20px; font-size: 12px; background: transparent; }
  .clash-proxy-current-delay { background: var(--clash-primary); color: #fff; border-radius: 24px; padding: 3px 8px; font-size: 13px; }
  .clash-proxy-current-select {
    height: 44px; margin: 0; padding: 0; border: 1px solid var(--clash-border); border-radius: 4px; position: relative; min-width: 0;
  }
  .clash-proxy-current-select legend { margin-inline: 8px; padding-inline: 4px; color: var(--clash-text-3); font-size: 12px; }
  .clash-proxy-current-select .clash-proxy-select { border: 0; height: 29px; }
  .clash-proxy-current-select .clash-proxy-current-delay { position: absolute; right: 45px; top: 1px; pointer-events: none; }
  .clash-proxy-home-network { min-height: 234px; }
  .clash-proxy-home-network .clash-proxy-segmented, .clash-proxy-home-mode .clash-proxy-segmented {
    border: 0; background: transparent; gap: 8px; padding: 0;
  }
  .clash-proxy-home .clash-proxy-segment {
    border-radius: 6px; display: inline-flex; justify-content: center; align-items: center; gap: 8px; font-size: 14px;
    background: var(--clash-bg-sunken); min-height: 36px; white-space: normal;
  }
  .clash-proxy-home .clash-proxy-segment.is-active { background: var(--clash-primary); color: #fff; opacity: 1; }
  .clash-proxy-home-mode .clash-proxy-segmented { margin-inline: 16px; margin-bottom: 8px; }
  .clash-proxy-home .clash-proxy-mode-note {
    padding: 7px; min-height: 35px; text-align: center; font-size: 12px;
    border: 1px solid var(--clash-primary); border-radius: 4px; background: var(--clash-bg-sunken);
  }
  .clash-proxy-home .clash-proxy-mode-note svg { vertical-align: middle; }
  .clash-proxy-network-control { border-radius: 8px; padding: 8px; background: color-mix(in srgb,var(--clash-primary) 5%,var(--clash-bg-card)); }
  .clash-proxy-network-control > div {
    min-height: 44px; border-radius: 6px; padding: 8px 16px 8px 10px; display: flex;
    align-items: center; gap: 10px; background: color-mix(in srgb,#06943d 8%,var(--clash-bg-card));
  }
  .clash-proxy-network-control > div > svg:first-child { color: #06943d; }
  .clash-proxy-network-control .clash-proxy-switch { margin-left: auto; }
  .clash-proxy-home-plot { background: color-mix(in srgb,gray 16%,var(--clash-bg-card)); }
  .clash-proxy-plot-window {
    position: absolute; top: 6px; left: 40px; padding: 4px 8px; border-radius: 2px;
    color: var(--clash-text-3); background: var(--clash-border-soft); font-weight: 700;
  }
  .clash-proxy-plot-count { position: absolute; bottom: 6px; left: 8px; color: var(--clash-text-3); }
  .clash-proxy-home-metric { --metric-color: var(--clash-primary); background: color-mix(in srgb,var(--metric-color) 6%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-upload { --metric-color: var(--clash-secondary); }
  .clash-proxy-home-metric.is-connections { --metric-color: #06943d; }
  .clash-proxy-home-metric.is-memory { --metric-color: #ff3b30; }
  .clash-proxy-home-metric svg {
    width: 32px; height: 32px; padding: 6px; border-radius: 50%; color: var(--metric-color);
    background: color-mix(in srgb,var(--metric-color) 12%,var(--clash-bg-card));
  }
  .clash-proxy-scroll:has([data-clash-tab-content="proxies"]) { padding: 5px 8px 20px; }
  .clash-proxy-group-tools { gap: 4px; }
  .clash-proxy-group-tools .clash-proxy-btn { width: 28px; border: 0; }
  .clash-proxy-group-tools .clash-proxy-btn svg { width: 18px; height: 18px; }
  .clash-proxy-node-grid { grid-template-columns: repeat(4,minmax(0,1fr)); }
  .clash-proxy-rail .clash-proxy-traffic-memory > svg { width: 15px; height: 15px; }
  @container (max-width: 750px) {
    .clash-proxy-node-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .clash-proxy-group-tools { flex-wrap: wrap; }
  }
  .clash-proxy-settings-column { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .clash-proxy-settings .clash-proxy-card-head { min-height: 58px; padding-bottom: 12px; }
  .clash-proxy-settings .clash-proxy-card-title { font: 700 16px/1.5 system-ui,sans-serif; }
  .clash-proxy-settings-column .clash-proxy-card-body { padding: 0 16px 12px; }
  .clash-proxy-settings .clash-proxy-settings-hint { display: none; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font-size: 14px; }
  .clash-proxy-settings .clash-proxy-settings-row { min-height: 44px; flex-direction: row; }
  .clash-proxy-settings .clash-proxy-settings-control { flex: 0 1 52%; min-width: 0; justify-content: flex-end; }
  .clash-proxy-settings .clash-proxy-settings-control .clash-proxy-input { font-family: inherit; font-size: 15px; }
  .clash-proxy-settings-search { right: 21px; width: min(228px,45%); }
  .clash-proxy-main:has(.clash-proxy-header-actions .is-primary) .clash-proxy-settings-search { right: 110px; }
  .clash-proxy-settings-search .clash-proxy-input { height: 40px; }
  .clash-proxy-page-actions .clash-proxy-segmented { padding: 0; border-color: var(--clash-primary); border-radius: 4px; }
  .clash-proxy-page-actions .clash-proxy-segment { height: 29px; border-radius: 0; padding-inline: 9px; font-size: 13px; color: var(--clash-primary); }
  .clash-proxy-page-actions .clash-proxy-segment.is-active { color: white; }
  .clash-proxy-group-tools .clash-proxy-group-badge { min-width: 33px; }
  .clash-proxy-connections-card { background: transparent; }
  .clash-proxy-connections-card .clash-proxy-table-empty { height: 50vh; }
  .clash-proxy-home .clash-proxy-card-body > .clash-proxy-home-plot { flex: 0 0 132px; }
  .clash-proxy-home-traffic .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-panel[data-clash-theme="dark"] .clash-proxy-home-plot { background: #3e404c; }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel:not([data-clash-theme="light"]) .clash-proxy-home-plot { background: #3e404c; }
  }
  .clash-proxy-home-traffic .clash-proxy-card-title > svg {
    color: var(--clash-secondary); background: color-mix(in srgb,var(--clash-secondary) 13%,var(--clash-bg-card));
  }
  .clash-proxy-home-current .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-home-mode .clash-proxy-segment { min-height: 39px; }
  .clash-proxy-settings h3.clash-proxy-card-title,
  .clash-proxy-settings h3.clash-proxy-card-title .clash-proxy-label { font: 700 16px/1.5 system-ui,sans-serif; color: var(--clash-text); }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font: 400 14px/1.5 system-ui,sans-serif; color: var(--clash-text); }
  .clash-proxy-settings-column .clash-proxy-settings-row + .clash-proxy-settings-row { border-top: 1px solid color-mix(in srgb,var(--clash-border-soft) 30%,transparent); }
  .clash-proxy-settings .clash-proxy-switch .clash-proxy-switch-knob { border: 0; border-radius: 50%; }
  .clash-proxy-settings .clash-proxy-switch:disabled,
  .clash-proxy-home-network .clash-proxy-switch:disabled { opacity: .8; }
  .clash-proxy-settings-search { top: 17px; }
  .clash-proxy-home-network .clash-proxy-mode-note { margin: 0; }
  .clash-proxy-home-network .clash-proxy-network-control { flex: none; }
  .clash-proxy-home-mode .clash-proxy-segmented { width: auto; margin-top: 8px; }
  .clash-proxy-home .clash-proxy-mode-note { margin-top: 0; }
  .clash-proxy-home-network .clash-proxy-segment:disabled { opacity: 1; }
  .clash-proxy-home-network .clash-proxy-segmented,
  .clash-proxy-home-mode .clash-proxy-segmented { position: relative; }
  .clash-proxy-home-network .clash-proxy-segment.is-active,
  .clash-proxy-home-mode .clash-proxy-segment.is-active { position: relative; }
  .clash-proxy-home .clash-proxy-segment.is-active::after {
    position: absolute; content: ''; width: 2px; height: 8px; background: var(--clash-primary); top: 100%; left: 50%;
  }
  .clash-proxy-home-mode .clash-proxy-segment.is-active::after { height: 16px; }
  .clash-proxy-home-mode .clash-proxy-segment { flex-basis: 0; }
  .clash-proxy-home .clash-proxy-home-metric { border-color: color-mix(in srgb,var(--clash-text) 20%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-home-plot { border-color: color-mix(in srgb,var(--clash-text) 20%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-card-title { font-family: system-ui,sans-serif; }
  .clash-proxy-home-metric svg { background: color-mix(in srgb,var(--metric-color) 16%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-upload { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-download { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-connections { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-home-metric.is-memory { background: color-mix(in srgb,var(--metric-color) 5%,var(--clash-bg-card)); }
  .clash-proxy-network-control > div { background: color-mix(in srgb,#008169 10%,var(--clash-bg-card)); }
  .clash-proxy-panel:not([data-clash-theme="dark"]) { --clash-empty: #68696e; }
  .clash-proxy-panel[data-clash-theme="dark"] { --clash-empty: #a0a1a9; }
  @media (prefers-color-scheme: dark) {
    .clash-proxy-panel[data-clash-theme="system"] { --clash-empty: #a0a1a9; }
  }
  .clash-proxy-inbox { color: var(--clash-empty); }
  .clash-proxy-scroll:has([data-clash-tab-content="proxies"]) { padding-top: 4px; }
  .clash-proxy-settings .clash-proxy-card { border-radius: 8px; }
  .clash-proxy-settings-column > .clash-proxy-card:first-child .clash-proxy-card-body { padding-bottom: 8px; }
  .clash-proxy-settings-control .clash-proxy-select-wrap { width: auto; min-width: 100px; }
  .clash-proxy-settings-control .clash-proxy-segmented { border-color: color-mix(in srgb,var(--clash-primary) 55%,transparent); padding: 0; }
  .clash-proxy-settings-control .clash-proxy-segment { border-radius: 0; min-height: 29px; color: var(--clash-primary); }
  .clash-proxy-settings-control .clash-proxy-segment.is-active { color: #fff; }

  .clash-proxy-home .clash-proxy-card-title > .clash-proxy-glyph { flex: none; }
  .clash-proxy-home-current .clash-proxy-current-select .clash-proxy-select-wrap { width: 100%; }
  .clash-proxy-current-select .clash-proxy-select-wrap > svg { right: 16px; }
  .clash-proxy-current-types .clash-proxy-chip:first-child { border: 0; padding-left: 0; color: var(--clash-text); }
  .clash-proxy-home-profile-row { font-size: 15px; }
  .clash-proxy-profile-progress { margin-top: 26px; }
  .clash-proxy-scroll:has([data-clash-tab-content="subscription"]) { padding-top: 10px; }
  .clash-proxy-content[data-clash-tab-content="subscription"] > .clash-proxy-card { width: calc((100% - 8px) / 2); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .clash-proxy-profile.is-configured { border-left: 2px solid var(--clash-primary); }
  .clash-proxy-profile.is-configured .clash-proxy-profile-name { color: var(--clash-primary); }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-ext-grid .clash-proxy-card-title > svg { display: none; }
  .clash-proxy-content[data-clash-tab-content="subscription"] .clash-proxy-input { background: var(--clash-bg-card); height: 34px; }
  .clash-proxy-scroll:has(.clash-proxy-connections-card) { display: flex; flex-direction: column; padding: 0; }
  .clash-proxy-content[data-clash-tab-content="connections"], .clash-proxy-connections-card,
  .clash-proxy-connections-card > .clash-proxy-card-body { flex: 1; }
  .clash-proxy-connection-actions { font-size: 13px; }
  .clash-proxy-connection-count { padding: 6px 10px; border-radius: 4px; background: var(--clash-primary); color: #fff; }
  .clash-proxy-connections-card .clash-proxy-table-wrap { margin: 0 10px; }
  .clash-proxy-connections-card .clash-proxy-table th,
  .clash-proxy-connections-card .clash-proxy-table td { padding-block: 9px; }
  .clash-proxy-rule-row { content-visibility: auto; contain-intrinsic-block-size: auto 47px; }
  .clash-proxy-rules-card .clash-proxy-list-filter { margin-top: 9px; }
  .clash-proxy-home-current .clash-proxy-current-name { font-weight: 500; line-height: 24px; }
  .clash-proxy-home-current .clash-proxy-current-chip { padding-block: 4px; }
  .clash-proxy-home-current .clash-proxy-current-types { min-height: 24px; align-items: center; }
  .clash-proxy-home-current .clash-proxy-current-select .clash-proxy-select { height: 32px; font-size: 16px; line-height: 24px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child .clash-proxy-settings-row { min-height: 47px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child { min-height: 483px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) { min-height: 390px; }
  .clash-proxy-settings.is-filtered .clash-proxy-settings-column > .clash-proxy-card { min-height: 0; }
  .clash-proxy-home-profile-row { min-height: 28px; line-height: 20px; }
  .clash-proxy-home-subscription .clash-proxy-card-body { gap: 8px; }
  .clash-proxy-home-subscription .clash-proxy-profile-percent { margin-bottom: 0; }
  .clash-proxy-home-subscription .clash-proxy-profile-progress { margin-top: 16px; }
  .clash-proxy-home .clash-proxy-card-title > svg { background: color-mix(in srgb,var(--clash-primary) 13%,var(--clash-bg-card)); }
  .clash-proxy-home-traffic .clash-proxy-card-title > svg { background: color-mix(in srgb,var(--clash-secondary) 13%,var(--clash-bg-card)); }
  .clash-proxy-home-current .clash-proxy-current-select { height: 44px; }
  .clash-proxy-home-current .clash-proxy-current-select:first-of-type { margin-top: 1px; }
  .clash-proxy-home-current .clash-proxy-current-delay { min-width: 41px; text-align: center; }
  .clash-proxy-home-current .clash-proxy-card-actions .is-icon:disabled { opacity: .7; }
  .clash-proxy-home-plot .clash-proxy-traffic-graph { position: absolute; inset: 18px 8px 16px; height: calc(100% - 34px); }
  .clash-proxy-home-plot .clash-proxy-traffic-graph polyline { stroke-width: 2; }
  .clash-proxy-plot-smooth { position: absolute; right: 10px; bottom: 8px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); }
  .clash-proxy-current-hint { position: absolute; right: 30px; bottom: 12px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); pointer-events: none; }
  .clash-proxy-current-select { position: relative; }
  .clash-proxy-profile-percent { display: block; margin-bottom: 6px; font: 400 12px/1.4 var(--clash-font); color: var(--clash-text-3); }
  .clash-proxy-home-plot > span { z-index: 1; }
  .clash-proxy-home-plot > span:nth-child(2) { color: var(--clash-primary); }
  .clash-proxy-panel[lang="zh"] .clash-proxy-group-tools .clash-proxy-btn { padding-inline: 4px; }
  .clash-proxy-panel[data-clash-theme="dark"] { --clash-bg-card:#282a36; --clash-bg-app:#1f2029; --clash-bg-sunken:#242632; }
  .clash-proxy-panel[data-clash-theme="light"] { --clash-bg-card:#fff; --clash-bg-app:#f5f5f5; --clash-bg-sunken:#f3f4f6; }
  .clash-proxy-settings { grid-template-columns: repeat(2,345px); grid-template-rows:auto; column-gap:12px; row-gap:12px; }
  .clash-proxy-settings-column { gap:12px; }
  .clash-proxy-settings-column > .clash-proxy-card { border:0; box-shadow:none; background:var(--clash-bg-card); overflow:hidden; }
  .clash-proxy-settings .clash-proxy-card-head { height:55px; min-height:55px; padding:8px 16px; align-items:center; border-bottom:1px solid var(--clash-border-soft); }
  .clash-proxy-settings-column .clash-proxy-card-body { padding:0 16px 12px; gap:0; }
  .clash-proxy-settings .clash-proxy-settings-row { min-height:39px; padding:2px 0; gap:8px; align-items:center; }
  .clash-proxy-settings .clash-proxy-settings-label { flex:1 1 auto; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label { font:400 16px/1.4 system-ui,sans-serif; }
  .clash-proxy-settings .clash-proxy-settings-label .clash-proxy-label-text { font:inherit; color:inherit; }
  .clash-proxy-settings .clash-proxy-settings-control { flex:0 0 auto; }
  .clash-proxy-settings .clash-proxy-settings-control .clash-proxy-select { height:38px; border-radius:8px; }
  .clash-proxy-settings .clash-proxy-segmented { height:31px; border-radius:8px; }
  .clash-proxy-settings-column:first-child > .clash-proxy-card:first-child { min-height:237px; }
  .clash-proxy-settings-column:first-child > .clash-proxy-card:nth-child(2) { min-height:572px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child { min-height:483px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) { min-height:584px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:first-child .clash-proxy-settings-row { min-height:46px; }
  .clash-proxy-settings-column:nth-child(2) > .clash-proxy-card:nth-child(2) .clash-proxy-settings-row { min-height:43px; }
  .clash-proxy-settings-value { max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; color:var(--clash-text-2); }
  .clash-proxy-settings-search { left:50%; right:auto; top:17px; width:260px; transform:translateX(-50%); }
  .clash-proxy-settings-search .clash-proxy-input { height:38px; border-radius:8px; }
  .clash-proxy-header-actions .clash-proxy-btn.is-icon { width:34px; min-width:34px; height:34px; }
  .clash-proxy-settings .clash-proxy-btn { height:31px; }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost { border:0; background:transparent; padding:0 2px; color:var(--clash-text-2); }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost svg { width:16px; height:16px; }
  .clash-proxy-settings-control .clash-proxy-btn.is-ghost:not(:has(svg)) { font-size:14px; }
  @container (max-width: 650px) {
    .clash-proxy-home-current .clash-proxy-card-actions .is-icon { display: none; }
    .clash-proxy-connection-actions > span { display: none; }
    .clash-proxy-page-tools.clash-proxy-page-actions { gap: 4px; }
  }
`,
  '@media (prefers-reduced-motion: reduce){.clash-proxy-panel *{transition:none !important;animation:none !important;}.clash-proxy-spinner{border-top-color:var(--clash-primary);}}'
];

export function detectHostZoom(start) {
  if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') return 1;
  var zoom = 1;
  var node = start || document.body;
  if (!node) return 1;
  while (node) {
    var value = window.getComputedStyle(node).zoom;
    if (value && value !== 'normal' && value !== '1') zoom *= Number(value);
    node = node.parentElement;
  }
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

export function ensureStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.querySelector('style[data-clash-proxy="panel-styles"]')) return;
  var style = document.createElement('style');
  style.setAttribute('data-clash-proxy', 'panel-styles');
  var hostZoom = detectHostZoom();
  var zoomRule = hostZoom === 1 ? '' : '\n.clash-proxy-panel{zoom:' + String(1 / hostZoom) + ';}';
  style.textContent = PANEL_CSS.join('\n') + zoomRule;
  document.head.appendChild(style);
}

// ------------------------------------------------------------- widgets
