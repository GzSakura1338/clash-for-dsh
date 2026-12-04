// Profile library page — the Clash Verge profile manager: subscription source,
// profile list (remote/local/merge/script/rules/proxies/groups), activation,
// inline editor and reorder. Hand-written: tools/port-client.mjs never touches
// this file (it only deletes what its manifest lists).

import { createElement, useEffect, useMemo, useRef, useState } from './../react.js';
import { apiGet, apiPost, apiRequest } from './../transport.js';
import { Button, Card, Chip, EmptyState, Input, Loading, Segmented, Select, StatusDot, Switch, Textarea } from './../primitives.js';
import { normalizeError } from './../normalize.js';
import { formatAge, formatBytes, formatTime } from './../text.js';
import { usageText } from './../lib/usage.js';
import { copyText } from './../lib/clipboard.js';

export const LIBRARY_STYLE_ID = 'clash-proxy-library-styles';
export const TYPE_LABELS = {
  remote: { zh: '远程', en: 'Remote', tone: 'primary' },
  local: { zh: '本地', en: 'Local', tone: '' },
  merge: { zh: '合并', en: 'Merge', tone: 'warning' },
  script: { zh: '脚本', en: 'Script', tone: 'warning' },
  rules: { zh: '规则', en: 'Rules', tone: '' },
  proxies: { zh: '节点', en: 'Proxies', tone: '' },
  groups: { zh: '策略组', en: 'Groups', tone: '' },
};
const send = (path, method, body) => apiRequest(path, { method, body: body === undefined ? {} : body });
const CREATE_TYPES = ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups'];
const MAX_IMPORT_BYTES = 32 * 1024;

export const LIBRARY_CSS = `
.clash-proxy-lib { display: flex; flex-direction: column; gap: 10px; }
.clash-proxy-lib-drop { border-radius: 8px; padding: 2px; }
.clash-proxy-lib-row { display: flex; align-items: center; gap: 10px; cursor: grab; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 8px; background: var(--background-color); }
.clash-proxy-lib-backups { display: flex; flex-direction: column; gap: 8px; }
.clash-proxy-lib-row.is-current { border-color: var(--primary-main); }
.clash-proxy-lib-row:active { cursor: grabbing; }
.clash-proxy-lib-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.clash-proxy-lib-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.clash-proxy-lib-sub { font-size: 11px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.clash-proxy-lib-actions { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }
.clash-proxy-lib-paste { flex: 1 1 100%; min-height: 84px; padding: 8px 10px; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--background-color); color: var(--clash-text-1); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; resize: vertical; }
.clash-proxy-lib-dav { border-top: 1px solid var(--divider-color); padding-top: 8px; }
.clash-proxy-lib-create { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.clash-proxy-lib-create .clash-proxy-input { flex: 1 1 220px; min-width: 160px; }
.clash-proxy-lib-option { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; align-items: center; margin-bottom: 8px; }
.clash-proxy-lib-editor { display: flex; flex-direction: column; gap: 8px; }
.clash-proxy-lib-editor textarea.clash-proxy-textarea { min-height: 300px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.clash-proxy-lib-editor-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
`;

export function ensureLibraryStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(LIBRARY_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = LIBRARY_STYLE_ID;
  style.textContent = LIBRARY_CSS;
  document.head.appendChild(style);
}

export function ProfileLibraryPage(props) {
  const t = props.t;
  const zh = props.lang === 'zh';
  const say = (zhText, enText) => (zh ? zhText : enText);
  const notice = props.notice || function () {};

  const [library, setLibrary] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [createType, setCreateType] = useState('remote');
  const [createContent, setCreateContent] = useState('');
  const [createName, setCreateName] = useState('');
  const [createSource, setCreateSource] = useState('');
  const [subscribeUrl, setSubscribeUrl] = useState('');
  const [summary, setSummary] = useState(null);
  const [editing, setEditing] = useState(null);
  const [backupFile, setBackupFile] = useState('');
  const [backupDraft, setBackupDraft] = useState(null);
  const [dav, setDav] = useState({ url: '', dir: '' });
  const [davAuth, setDavAuth] = useState({ username: '', password: '' });
  const [davName, setDavName] = useState('');
  const [davNames, setDavNames] = useState([]);
  const [runtime, setRuntime] = useState(null);
  const [runtimeError, setRuntimeError] = useState(null);
  const [runtimeBusy, setRuntimeBusy] = useState(false);

  function loadRuntime() {
    setRuntimeBusy(true);
    apiGet('/runtime/config')
      .then((data) => { setRuntime(data); setRuntimeError(null); return null; })
      .catch((err) => setRuntimeError(err))
      .finally(() => setRuntimeBusy(false));
  }

  function copyRuntime() {
    if (!runtime || !runtime.text) return;
    copyText(runtime.text)
      .then(() => notice('success', say('已复制运行时配置', 'runtime config copied')))
      .catch((err) => notice('error', normalizeError(err).message));
  }
  const backupInput = useRef(null);

  function exportBackup() {
    apiGet('/backup')
      .then((data) => {
        const name = 'clash-for-dsh-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        anchor.click();
        URL.revokeObjectURL(url);
      })
      .catch((err) => setError(err));
  }

  function pickBackup() {
    if (backupInput.current) backupInput.current.click();
  }

  function onPickBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    file.text()
      .then((text) => {
        setBackupFile(file.name);
        setBackupDraft(JSON.parse(text));
      })
      .catch((err) => { setBackupFile(file.name); setBackupDraft(null); setError(err); });
  }

  function restoreBackup() {
    if (!backupDraft) return;
    setBusy('restore');
    send('/backup/restore', 'POST', backupDraft)
      .then(() => { setBackupDraft(null); setBackupFile(''); return loadLibrary(); })
      .catch((err) => setError(err))
      .finally(() => setBusy(''));
  }

  const [draft, setDraft] = useState('');
  const [optionDraft, setOptionDraft] = useState({ userAgent: '', updateIntervalHours: '12', allowAutoUpdate: false });

  useEffect(ensureLibraryStyles, []);

  function load() {
    apiGet('/profiles').then((result) => {
      if (result.ok) {
        setLibrary(result.data);
        setError(null);
      } else setError(normalizeError(result.error));
    });
    apiGet('/subscription').then((result) => {
      if (result.ok) setSummary(result.data.subscription || result.data);
    });
  }

  useEffect(load, [props.refreshToken]);

  async function activate(uid) {
    setBusy('select:' + uid);
    const result = await apiPost('/profiles/' + uid + '/select', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('已切换到该配置', 'profile activated'));
    load();
    if (props.refreshStatus) props.refreshStatus();
  }

  async function saveSubscription() {
    if (!subscribeUrl.trim()) return;
    setBusy('subscription');
    const result = await apiPost('/subscription', { url: subscribeUrl.trim() });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    setSubscribeUrl('');
    notice(say('订阅地址已保存', 'subscription saved'));
    load();
  }

  async function refreshSubscription() {
    setBusy('refresh-subscription');
    const result = await apiPost('/subscription/refresh', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('订阅已更新', 'subscription refreshed'));
    load();
    if (props.refreshStatus) props.refreshStatus();
  }

  async function refreshItem(uid) {
    setBusy('refresh:' + uid);
    const result = await apiPost('/profiles/' + uid + '/refresh', {});
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('配置已更新', 'profile refreshed'));
    load();
  }

  async function removeItem(uid) {
    setBusy('delete:' + uid);
    const result = await send('/profiles/' + uid, 'DELETE');
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('配置已删除', 'profile deleted'));
    load();
  }

  function openEditor(item) {
    const option = item.option || {};
    const draftOption = {
      userAgent: option.userAgent || '',
      updateIntervalHours: String(option.updateIntervalHours === undefined ? 12 : option.updateIntervalHours),
      allowAutoUpdate: !!option.allowAutoUpdate,
    };
    if (item.type === 'remote') {
      setEditing({ uid: item.uid, name: item.name, type: item.type });
      setOptionDraft(draftOption);
      setDraft('');
      return;
    }
    setBusy('load:' + item.uid);
    apiGet('/profiles/' + item.uid + '/file').then((result) => {
      setBusy('');
      if (!result.ok) return setError(normalizeError(result.error));
      setEditing({ uid: item.uid, name: item.name, type: item.type });
      setOptionDraft(draftOption);
      setDraft((result.data || {}).text || '');
      if (props.onDirtyChange) props.onDirtyChange(true);
    });
  }

  async function saveEditor() {
    if (!editing) return;
    setBusy('save:' + editing.uid);
    const option = {
      userAgent: optionDraft.userAgent.trim(),
      updateIntervalHours: Math.max(0, Number(optionDraft.updateIntervalHours) || 0),
      allowAutoUpdate: !!optionDraft.allowAutoUpdate,
    };
    const result = editing.type === 'remote'
      ? await send('/profiles/' + editing.uid, 'PATCH', { option })
      : await send('/profiles/' + editing.uid + '/file', 'PUT', { text: draft });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    notice(say('内容已保存', 'file saved'));
    setEditing(null);
    if (props.onDirtyChange) props.onDirtyChange(false);
    load();
  }

  function closeEditor() {
    setEditing(null);
    if (props.onDirtyChange) props.onDirtyChange(false);
  }

  async function createProfile() {
    const body = { type: createType };
    if (createName.trim()) body.name = createName.trim();
    if (createType === 'remote') {
      if (!createSource.trim()) return notice(say('远程配置需要 URL', 'remote profile needs a URL'));
      body.url = createSource.trim();
    } else if (createSource.trim()) {
      body.file = createSource.trim();
    }
    if (createType !== 'remote' && createContent.trim()) body.content = createContent;
    setBusy('create');
    const result = await apiPost('/profiles', body);
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    setCreateName('');
    setCreateSource('');
    setCreateContent('');
    notice(say('配置已创建', 'profile created'));
    load();
  }

  const importInput = useRef(null);

  function pickImport() {
    if (importInput.current) importInput.current.click();
  }

  function onPickImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    importFile(file);
  }

  function onDropFile(event) {
    event.preventDefault();
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) return;
    importFile(file);
  }

  function importFile(file) {
    if (file.size > MAX_IMPORT_BYTES) {
      return notice(say('文件超过 32 KiB，请改用订阅或分割配置', 'file is over 32 KiB, use a subscription instead'));
    }
    setBusy('import');
    file.text()
      .then((text) => apiPost('/profiles', { type: 'local', name: file.name, content: text }))
      .then((result) => {
        if (!result.ok) { setError(normalizeError(result.error)); return; }
        notice(say('配置已导入', 'profile imported'));
        load();
      })
      .catch((err) => setError(normalizeError(err)))
      .finally(() => { setBusy(''); if (importInput.current) importInput.current.value = ''; });
  }

  async function dropOn(sourceUid, targetUid) {
    if (!sourceUid || !targetUid || sourceUid === targetUid) return;
    const items = (library && library.items) || [];
    const from = items.findIndex((item) => item.uid === sourceUid);
    const to = items.findIndex((item) => item.uid === targetUid);
    if (from < 0 || to < 0) return;
    const uids = items.map((item) => item.uid);
    uids.splice(to, 0, uids.splice(from, 1)[0]);
    setBusy('reorder');
    const result = await apiPost('/profiles/reorder', { uids });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    load();
  }

  async function move(uid, delta) {
    const items = (library && library.items) || [];
    const index = items.findIndex((item) => item.uid === uid);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= items.length) return;
    const uids = items.map((item) => item.uid);
    uids.splice(target, 0, uids.splice(index, 1)[0]);
    setBusy('reorder');
    const result = await apiPost('/profiles/reorder', { uids });
    setBusy('');
    if (!result.ok) return setError(normalizeError(result.error));
    load();
  }

  const items = (library && library.items) || [];
  const current = library && library.current;
  const summaryHost = summary && summary.host ? summary.host : '';
  const summaryAge = summary && summary.updatedAt ? formatAge(t, summary.updatedAt) : '';
  const summaryUsage = usageText(t, summary && summary.extra, zh);
  const usageSuffix = summaryUsage ? ' · ' + summaryUsage : '';

  const listRows = useMemo(() => items.map((item) => {
    const meta = TYPE_LABELS[item.type] || { zh: item.type, en: item.type, tone: '' };
    const active = item.uid === current;
    const usage = usageText(t, item.extra, zh);
    return createElement('div', {
      key: item.uid,
      className: 'clash-proxy-lib-row' + (active ? ' is-current' : ''),
      'data-clash-profile': item.uid,
      draggable: true,
      onDragStart: (event) => { if (event.dataTransfer) { event.dataTransfer.setData('text/plain', item.uid); event.dataTransfer.effectAllowed = 'move'; } },
      onDragOver: (event) => { event.preventDefault(); },
      onDrop: (event) => {
        event.preventDefault();
        const source = (event.dataTransfer && event.dataTransfer.getData('text/plain')) || '';
        dropOn(source, item.uid);
      },
    },
      createElement(StatusDot, { tone: active ? 'success' : '' }),
      createElement('div', { className: 'clash-proxy-lib-main' },
        createElement('span', { className: 'clash-proxy-lib-name' }, item.name || item.uid),
        createElement('span', { className: 'clash-proxy-lib-sub' },
          meta[zh ? 'zh' : 'en'],
          item.urlHost ? ' · ' + item.urlHost : '',
          item.type === 'remote' && item.option && item.option.updateIntervalHours
            ? ' · ' + say(item.option.updateIntervalHours + 'h 自动更新', 'auto every ' + item.option.updateIntervalHours + 'h')
            : '',
          usage ? ' · ' + usage : '',
          item.updated ? ' · ' + formatAge(t, item.updated) : ''
        )
      ),
      createElement(Chip, { label: meta[zh ? 'zh' : 'en'], tone: meta.tone || undefined }),
      createElement('div', { className: 'clash-proxy-lib-actions' },
        active ? null : createElement(Button, { small: true, label: say('激活', 'Use'), busy: busy === 'select:' + item.uid, onClick: () => activate(item.uid) }),
        createElement(Button, { small: true, iconOnly: true, icon: 'chevronRight', ariaLabel: say('上移', 'Move up'), onClick: () => move(item.uid, -1) }),
        createElement(Button, { small: true, iconOnly: true, icon: 'chevronRight', ariaLabel: say('下移', 'Move down'), onClick: () => move(item.uid, 1) }),
        createElement(Button, { small: true, label: say('编辑', 'Edit'), onClick: () => openEditor(item) }),
        item.type === 'remote' ? createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: say('刷新', 'Refresh'), busy: busy === 'refresh:' + item.uid, onClick: () => refreshItem(item.uid) }) : null,
        createElement(Button, { small: true, variant: 'danger', iconOnly: true, icon: 'close', ariaLabel: say('删除', 'Delete'), busy: busy === 'delete:' + item.uid, onClick: () => removeItem(item.uid) })
      )
    );
  }), [items, current, busy, zh]);

  const subscriptionCard = createElement(Card, {
    title: say('订阅来源', 'Subscription'),
    icon: 'globe',
    subtitle: summaryHost
      ? summaryHost + (summaryAge ? ' · ' + summaryAge : '') + usageSuffix
      : say('尚未配置订阅地址', 'no subscription configured'),
    actions: createElement(Button, { small: true, icon: 'refresh', label: say('更新', 'Update'), busy: busy === 'refresh-subscription', onClick: refreshSubscription })
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement(Input, {
        value: subscribeUrl,
        placeholder: say('粘贴订阅链接（会写入凭据，不回显）', 'paste a subscription URL (stored as a credential)'),
        ariaLabel: say('订阅地址', 'subscription url'),
        onChange: (event) => setSubscribeUrl(event.target.value)
      }),
      createElement(Button, { label: say('保存', 'Save'), variant: 'primary', busy: busy === 'subscription', onClick: saveSubscription })
    )
  );

  const createCard = createElement(Card, {
    title: say('新建配置', 'New profile'),
    icon: 'folder',
    subtitle: say('远程订阅、本地文件、合并、脚本与覆盖片段', 'remote, local, merge, script and override fragments')
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement(Segmented, {
        small: true,
        value: createType,
        options: CREATE_TYPES.map((type) => ({ value: type, label: (TYPE_LABELS[type] || {})[zh ? 'zh' : 'en'] || type })),
        onChange: setCreateType
      }),
      createElement(Input, { value: createName, placeholder: say('名称（可选）', 'name (optional)'), onChange: (event) => setCreateName(event.target.value) }),
      createElement(Input, {
        value: createSource,
        placeholder: createType === 'remote' ? say('订阅 URL', 'subscription URL') : say('文件名（可留空）', 'file name (optional)'),
        onChange: (event) => setCreateSource(event.target.value)
      }),
      createType === 'remote' ? null : createElement('textarea', {
        className: 'clash-proxy-lib-paste',
        'data-clash-paste': '1',
        rows: 5,
        spellCheck: false,
        value: createContent,
        placeholder: say('粘贴 YAML 内容（可选，留空则使用模板）', 'paste YAML content (optional, a template is used when empty)'),
        onChange: (event) => setCreateContent(event.target.value)
      }),
      createElement(Button, { label: say('创建', 'Create'), variant: 'primary', busy: busy === 'create', onClick: createProfile }),
      createElement('input', {
        type: 'file',
        ref: importInput,
        accept: '.yaml,.yml,.txt',
        style: { display: 'none' },
        onChange: onPickImport
      }),
      createElement(Button, { label: say('导入文件', 'Import file'), icon: 'upload', busy: busy === 'import', onClick: pickImport })
    )
  );

  const listCard = createElement(Card, {
    title: say('配置文件', 'Profiles'),
    icon: 'profile',
    subtitle: say('激活即重启内核；合并/脚本按列表顺序参与增强', 'activation restarts the kernel; merge/script apply in list order'),
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'refresh', ariaLabel: say('刷新列表', 'Reload'), onClick: load })
  },
    createElement('div', {
      className: 'clash-proxy-lib-drop',
      onDragOver: (event) => { event.preventDefault(); },
      onDrop: onDropFile,
    },
      items.length ? createElement('div', { className: 'clash-proxy-lib' }, listRows) : createElement(EmptyState, { t, text: say('还没有配置文件（可将 YAML 拖到这里导入）', 'no profiles yet (drop a YAML here to import)') })
    )
  );

  const editorCard = editing ? createElement(Card, {
    title: say('编辑', 'Edit') + ' — ' + editing.name,
    icon: 'profile',
    subtitle: editing.type,
    actions: createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: say('关闭', 'Close'), onClick: closeEditor })
  },
    createElement('div', { className: 'clash-proxy-lib-editor' },
      editing.type === 'remote' ? createElement('div', { className: 'clash-proxy-lib-option' },
        createElement(Input, {
          value: optionDraft.userAgent,
          placeholder: say('User-Agent（留空用默认）', 'User-Agent (blank uses the default)'),
          ariaLabel: say('User-Agent', 'User-Agent'),
          onChange: (event) => setOptionDraft({ ...optionDraft, userAgent: event.target.value }),
        }),
        createElement(Input, {
          value: optionDraft.updateIntervalHours,
          placeholder: say('自动更新间隔（小时）', 'auto update interval (hours)'),
          ariaLabel: say('自动更新间隔', 'auto update interval'),
          onChange: (event) => setOptionDraft({ ...optionDraft, updateIntervalHours: event.target.value }),
        }),
        createElement(Switch, {
          checked: optionDraft.allowAutoUpdate,
          ariaLabel: say('允许自动更新', 'allow auto update'),
          onChange: (value) => setOptionDraft({ ...optionDraft, allowAutoUpdate: value }),
        }),
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('远程配置内容由订阅覆盖，只能改抓取选项', 'remote bodies come from the subscription; only fetch options are editable'))
      ) : createElement(Textarea, {
        value: draft,
        ariaLabel: say('配置内容', 'profile content'),
        onChange: (event) => {
          setDraft(event.target.value);
          if (props.onDirtyChange) props.onDirtyChange(true);
        }
      }),
      createElement('div', { className: 'clash-proxy-lib-editor-foot' },
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('保存后若为当前配置会自动重载内核', 'saving the active profile reloads the kernel')),
        createElement(Button, { label: say('保存', 'Save'), variant: 'primary', busy: busy === 'save:' + editing.uid, onClick: saveEditor })
      )
    )
  ) : null;

  const [backups, setBackups] = useState(null);
  useEffect(() => {
    apiGet('/config').then((result) => { if (result) setDav({ url: result.webdavUrl || '', dir: result.webdavDir || '' }); }).catch(() => {});
    apiGet('/webdav/auth').then((result) => { if (result) setDavAuth({ username: result.username || '', password: '' }); }).catch(() => {});
  }, []);

  const loadDav = () => {
    apiGet('/webdav/backups').then((result) => setDavNames(result && result.names ? result.names : [])).catch(() => setDavNames([]));
  };

  const saveDav = () => {
    setBusy('dav');
    apiPost('/config', { webdavUrl: dav.url, webdavDir: dav.dir })
      .then((result) => {
        if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('save failed'))); return null; }
        return apiPost('/webdav/auth', { username: davAuth.username, password: davAuth.password });
      })
      .then((result) => {
        if (!result) return;
        if (!result.ok) { setError(result.error); return; }
        setError(null);
        notice(say('WebDAV 设置已保存', 'webdav settings saved'));
        loadDav();
      })
      .finally(() => setBusy(''));
  };

  const uploadDav = () => {
    setBusy('dav-up');
    apiPost('/backup/webdav', {}).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('upload failed'))); return; }
      setError(null);
      notice(say('已上传 ' + result.name, 'uploaded ' + result.name));
    }).finally(() => setBusy(''));
  };

  const restoreDav = () => {
    if (!davName.trim()) return notice(say('请填写远端备份名', 'provide the remote backup name'));
    setBusy('dav-down');
    apiPost('/backup/webdav/restore', { name: davName.trim() }).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('restore failed'))); return; }
      setError(null);
      setDavName('');
      notice(say('已从 WebDAV 恢复', 'restored from webdav'));
      refresh();
    }).finally(() => setBusy(''));
  };

  const loadBackups = () => {
    apiGet('/backups').then((result) => setBackups(result && result.items ? result.items : [])).catch(() => setBackups([]));
  };
  useEffect(() => { loadBackups(); }, []);
  const restoreFile = (name) => {
    setBusy('restore-file');
    apiPost('/backups/restore', { name }).then((result) => {
      if (!result || !result.ok) { setError(result ? result.error : normalizeError(new Error('restore failed'))); return; }
      setError(null);
      refresh();
    }).finally(() => setBusy(''));
  };

  const backupCard = createElement(Card, {
    title: say('备份与恢复', 'Backup & restore'),
    subtitle: say('导出全部配置文件与设置', 'export every profile and setting'),
    icon: 'cloudDownload',
    actions: createElement(Button, { label: say('导出', 'Export'), icon: 'cloudDownload', onClick: exportBackup })
  },
    createElement('div', { className: 'clash-proxy-lib-create' },
      createElement('span', { className: 'clash-proxy-lib-sub' }, say('恢复会覆盖同名配置并可重载内核', 'restoring replays the bundle and reloads the kernel')),
      createElement(Button, { label: say('选择文件', 'Choose file'), icon: 'cloudUpload', onClick: pickBackup }),
      backupFile ? createElement('span', { className: 'clash-proxy-lib-sub' }, backupFile) : null,
      createElement(Button, { label: say('恢复', 'Restore'), variant: 'danger', busy: busy === 'restore', disabled: !backupDraft, onClick: restoreBackup })
    ),
    createElement('div', { className: 'clash-proxy-lib-create clash-proxy-lib-dav', 'data-clash-dav': '1' },
      createElement('span', { className: 'clash-proxy-lib-sub' }, say('WebDAV 服务器', 'WebDAV server')),
      createElement(Input, { value: dav.url, placeholder: 'https://dav.example.com/remote.php/dav/files/u',
        onChange: (event) => setDav({ ...dav, url: event.target.value }) }),
      createElement(Input, { value: dav.dir, placeholder: 'clash-for-dsh',
        onChange: (event) => setDav({ ...dav, dir: event.target.value }) }),
      createElement(Input, { value: davAuth.username, placeholder: say('用户名', 'username'),
        onChange: (event) => setDavAuth({ ...davAuth, username: event.target.value }) }),
      createElement(Input, { value: davAuth.password, type: 'password', placeholder: say('密码', 'password'),
        onChange: (event) => setDavAuth({ ...davAuth, password: event.target.value }) }),
      createElement(Button, { label: say('保存设置', 'Save settings'), busy: busy === 'dav', onClick: saveDav }),
      createElement(Button, { label: say('上传备份', 'Upload backup'), icon: 'cloudUpload', busy: busy === 'dav-up', onClick: uploadDav }),
      createElement(Select, {
        value: davName,
        onChange: (event) => setDavName(event.target.value),
        ariaLabel: say('远端备份', 'remote backup'),
        options: [{ value: '', label: say('选择远端备份', 'pick a remote backup') }].concat(davNames.map((name) => ({ value: name, label: name })))
      }),
      createElement(Button, { iconOnly: true, icon: 'refresh', label: say('刷新列表', 'refresh list'), onClick: loadDav }),
      createElement(Button, { label: say('从 WebDAV 恢复', 'Restore from WebDAV'), variant: 'danger', busy: busy === 'dav-down', onClick: restoreDav })
    ),
    backups && backups.length
      ? createElement('div', { className: 'clash-proxy-lib-backups' },
        createElement('span', { className: 'clash-proxy-lib-sub' }, say('历史备份', 'Backups on disk')),
        backups.slice(0, 5).map((entry) => createElement('div', { key: entry.name, className: 'clash-proxy-lib-row', 'data-clash-backup': entry.name },
          createElement('div', { className: 'clash-proxy-lib-main' },
            createElement('span', { className: 'clash-proxy-lib-name' }, entry.name),
            createElement('span', { className: 'clash-proxy-lib-sub' }, formatBytes(entry.bytes) + ' · ' + formatTime(entry.createdAt))
          ),
          createElement(Button, { variant: 'ghost', label: say('恢复', 'Restore'), busy: busy === 'restore-file', onClick: () => restoreFile(entry.name) })
        ))
      )
      : null,
    createElement('input', {
      ref: backupInput,
      type: 'file',
      accept: 'application/json,.json',
      style: { display: 'none' },
      onChange: onPickBackup
    })
  );

  const runtimeCard = createElement(Card, {
    title: say('运行时配置', 'runtime config'),
    subtitle: say('内核实际加载的 YAML，只读', 'the YAML the kernel actually loaded, read-only'),
    icon: 'rules',
    className: 'clash-proxy-lib-runtime',
    actions: createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, {
        small: true,
        variant: 'ghost',
        icon: 'refresh',
        label: say('加载', 'load'),
        busy: runtimeBusy,
        'data-clash-runtime-load': '1',
        onClick: loadRuntime
      }),
      runtime && runtime.text ? createElement(Button, {
        small: true,
        variant: 'ghost',
        icon: 'copy',
        label: say('复制', 'copy'),
        'data-clash-runtime-copy': '1',
        onClick: copyRuntime
      }) : null
    )
  },
    runtimeError ? createElement('div', { className: 'clash-proxy-lib-sub' }, runtimeError.code + ': ' + runtimeError.message) : null,
    runtime && runtime.exists === false
      ? createElement('div', { className: 'clash-proxy-lib-sub' }, say('运行时配置还没生成，启动内核后即可查看。', 'no runtime config yet; start the kernel first.'))
      : null,
    runtime && runtime.text ? createElement('div', { className: 'clash-proxy-lib-sub' },
      String(runtime.lines) + ' ' + say('行', 'lines') + ' · ' + formatBytes(runtime.bytes) + ' · ' + (runtime.updatedAt ? formatTime(runtime.updatedAt) : '—')) : null,
    runtime && runtime.text ? createElement(Textarea, {
      className: 'clash-proxy-lib-paste clash-proxy-lib-runtime-text',
      'data-clash-runtime-text': '1',
      readOnly: true,
      rows: 12,
      value: runtime.text,
      onChange: function () {}
    }) : null
  );

  const errorBanner = error ? createElement(Card, {
    title: say('操作失败', 'operation failed'),
    icon: 'shield'
  }, createElement('div', { className: 'clash-proxy-lib-sub' }, error.code + ': ' + error.message)) : null;

  if (!library && !error) return createElement(Loading, { t });

  return createElement('div', { className: 'clash-proxy-lib', 'data-clash-library': '1' },
    errorBanner,
    editorCard,
    subscriptionCard,
    listCard,
    createCard,
    runtimeCard,
    backupCard
  );
}

