export const STYLE_ID = 'clash-proxy-styles';

const CSS = `
.cv-root{height:100%;display:flex;overflow:hidden;font-family:var(--cv-font);color:var(--cv-text);background:var(--cv-background);user-select:none}
.cv-rail{flex:0 0 200px;display:flex;flex-direction:column;height:100%;border-right:1px solid var(--cv-divider);background:var(--cv-rail);box-sizing:border-box}
.cv-logo{flex:0 0 58px;display:flex;align-items:center;gap:8px;padding:0 20px;box-sizing:border-box;color:var(--cv-text)}
.cv-logo-name{font-size:15px;font-weight:700;letter-spacing:.2px}
.cv-logo-ver{font-size:11px;color:var(--cv-text-2)}
.cv-menu{flex:1 1 80%;overflow-y:auto;padding:4px 8px 0}
.cv-menu::-webkit-scrollbar{width:0}
.cv-menu-item{display:flex;align-items:center;gap:10px;width:100%;height:38px;padding:0 12px;border:0;background:transparent;border-radius:8px;color:var(--cv-text-2);font-size:13.5px;font-family:inherit;cursor:pointer;text-align:left}
.cv-menu-item:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-menu-item.is-active{background:var(--cv-selected);color:var(--cv-text);font-weight:600}
.cv-menu-item .cv-icon{flex:0 0 auto}
.cv-traffic{flex:0 0 60px;display:flex;flex-direction:column;justify-content:center;padding:0 18px}
.cv-traffic-row{display:flex;align-items:center;gap:14px;font-size:12px;color:var(--cv-text-2);font-variant-numeric:tabular-nums}
.cv-traffic-up{color:var(--cv-secondary)}
.cv-traffic-down{color:var(--cv-primary)}
.cv-main{flex:1 1 100%;min-width:0;height:100%;display:flex;flex-direction:column;background:var(--cv-page)}
.cv-page-header{flex:0 0 58px;display:flex;align-items:center;justify-content:space-between;padding:0 20px;border-bottom:1px solid var(--cv-divider);box-sizing:border-box}
.cv-page-title{font-size:20px;font-weight:700}
.cv-page-actions{display:flex;align-items:center;gap:4px}
.cv-page-body{flex:1 1 auto;overflow:auto;padding:10px 0;scrollbar-gutter:stable}
.cv-page-body::-webkit-scrollbar{width:8px;height:8px;background:transparent}
.cv-page-body::-webkit-scrollbar-thumb{border-radius:6px;background:var(--cv-scroller)}
.cv-page-content{width:calc(100% - 40px);margin:0 auto}
.cv-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}
.cv-col-3{grid-column:span 3}.cv-col-4{grid-column:span 4}.cv-col-5{grid-column:span 5}.cv-col-6{grid-column:span 6}.cv-col-7{grid-column:span 7}.cv-col-8{grid-column:span 8}.cv-col-12{grid-column:span 12}
.cv-card{background:var(--cv-surface);border-radius:var(--cv-radius);border:1px solid var(--cv-divider);overflow:hidden;display:flex;flex-direction:column}
.cv-card-header{display:flex;align-items:center;justify-content:space-between;padding:12px 16px 0}
.cv-card-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.cv-card-icon{display:inline-flex;color:var(--cv-primary)}
.cv-card-title{font-size:13px;font-weight:700;color:var(--cv-text)}
.cv-card-actions{display:flex;align-items:center;gap:6px}
.cv-card-body{padding:12px 16px 16px;flex:1 1 auto;min-height:0}
.cv-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 14px;border-radius:8px;border:1px solid transparent;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.cv-btn:disabled{opacity:.45;cursor:default}
.cv-btn-contained{background:var(--cv-primary);color:#fff}
.cv-btn-outlined{background:transparent;color:var(--cv-primary);border-color:var(--cv-primary)}
.cv-btn-ghost{background:transparent;color:var(--cv-text-2)}
.cv-btn-ghost:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-btn-danger{background:var(--cv-error);color:#fff}
.cv-btn-full{width:100%}
.cv-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:0;border-radius:8px;background:transparent;color:var(--cv-text-2);cursor:pointer;padding:0}
.cv-iconbtn:hover{background:var(--cv-hover);color:var(--cv-text)}
.cv-iconbtn.is-active{color:var(--cv-primary)}
.cv-iconbtn:disabled{opacity:.4;cursor:default}
.cv-chip{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:6px;font-size:11px;font-weight:600;background:var(--cv-hover);color:var(--cv-text-2);white-space:nowrap}
.cv-chip-primary{background:color-mix(in srgb,var(--cv-primary) 16%,transparent);color:var(--cv-primary)}
.cv-chip-success{background:color-mix(in srgb,var(--cv-success) 16%,transparent);color:var(--cv-success)}
.cv-chip-warning{background:color-mix(in srgb,var(--cv-warning) 18%,transparent);color:var(--cv-warning)}
.cv-chip-error{background:color-mix(in srgb,var(--cv-error) 16%,transparent);color:var(--cv-error)}
.cv-segmented{display:inline-flex;padding:2px;border-radius:8px;background:var(--cv-hover);gap:2px}
.cv-segment{border:0;background:transparent;border-radius:6px;height:26px;padding:0 12px;font-size:12.5px;font-family:inherit;color:var(--cv-text-2);cursor:pointer}
.cv-segment.is-active{background:var(--cv-surface);color:var(--cv-text);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.12)}
.cv-select{height:30px;border-radius:8px;border:1px solid var(--cv-divider);background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;padding:0 8px}
.cv-switch{position:relative;width:36px;height:20px;border:0;border-radius:10px;background:var(--cv-hover);cursor:pointer;padding:0}
.cv-switch.is-on{background:var(--cv-primary)}
.cv-switch-thumb{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
.cv-switch.is-on .cv-switch-thumb{transform:translateX(16px)}
.cv-stat{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:6px 0;font-size:12.5px;border-bottom:1px dashed var(--cv-divider)}
.cv-stat:last-child{border-bottom:0}
.cv-stat-label{color:var(--cv-text-2)}
.cv-stat-value{color:var(--cv-text);font-weight:600;font-variant-numeric:tabular-nums}
.cv-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:28px 0;color:var(--cv-text-2);font-size:12.5px}
.cv-empty-title{font-size:13px;font-weight:600;color:var(--cv-text)}
.cv-note{padding:10px 12px;border-radius:8px;font-size:12px;color:var(--cv-text-2);background:var(--cv-hover)}
.cv-note.is-error{color:var(--cv-error);background:color-mix(in srgb,var(--cv-error) 12%,transparent)}
.cv-spark{display:block;width:100%;height:88px}
.cv-node{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--cv-hover);font-size:12.5px}
.cv-node-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.cv-delay{font-variant-numeric:tabular-nums;font-size:12px;color:var(--cv-text-2)}
.cv-delay.is-success{color:var(--cv-success)}.cv-delay.is-warning{color:var(--cv-warning)}.cv-delay.is-error{color:var(--cv-error)}

.cv-toolbar{display:flex;align-items:center;gap:8px;padding:0 0 10px;flex-wrap:wrap}
.cv-toolbar-spacer{flex:1 1 auto}
.cv-input{height:30px;min-width:120px;border-radius:8px;border:1px solid var(--cv-divider);background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;padding:0 10px;box-sizing:border-box}
.cv-input:focus{outline:none;border-color:var(--cv-primary)}
.cv-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--cv-text-2);word-break:break-all}
.cv-ellipsis{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-table{display:flex;flex-direction:column;font-size:12.5px}
.cv-table-head,.cv-table-row{display:grid;grid-template-columns:minmax(0,2.4fr) minmax(0,1.6fr) minmax(0,1.6fr) 72px 72px 36px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--cv-divider)}
.cv-table-head{color:var(--cv-text-2);font-weight:600;font-variant-numeric:tabular-nums}
.cv-table-row{font-variant-numeric:tabular-nums}
.cv-table-row:last-child{border-bottom:0}
.cv-log{margin:0;max-height:calc(100vh - 240px);overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.6;color:var(--cv-text);white-space:pre-wrap;word-break:break-all}
.cv-editor{width:100%;min-height:320px;max-height:calc(100vh - 260px);box-sizing:border-box;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-background);color:var(--cv-text);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;line-height:1.55;padding:10px;resize:vertical}
.cv-editor:focus{outline:none;border-color:var(--cv-primary)}
.cv-node-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.cv-node-tile{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-surface);color:var(--cv-text);font-family:inherit;font-size:12.5px;cursor:pointer;text-align:left}
.cv-node-tile:hover{border-color:var(--cv-primary)}
.cv-node-tile.is-active{border-color:var(--cv-primary);background:color-mix(in srgb,var(--cv-primary) 12%,transparent)}
.cv-node-tile-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.cv-profile-list{display:flex;flex-direction:column;gap:8px}
.cv-profile-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--cv-divider);border-radius:8px;background:var(--cv-surface)}
.cv-profile-row.is-current{border-color:var(--cv-primary)}
.cv-profile-main{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px}
.cv-profile-name{font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-profile-actions{display:flex;align-items:center;gap:4px}
.cv-field{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px dashed var(--cv-divider)}
.cv-field:last-child{border-bottom:0}
.cv-field-label{font-size:12.5px;color:var(--cv-text-2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;

export function injectStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  var style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}
