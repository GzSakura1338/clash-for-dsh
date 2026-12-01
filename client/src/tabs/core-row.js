import { createElement, useState } from '../react.js';
import { apiPost } from '../transport.js';
import { Button, Row } from '../primitives.js';

export function CoreRow(props) {
  const zh = props.lang === 'zh';
  const say = (cn, en) => (zh ? cn : en);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const version = (props.status && props.status.kernelVersion) || '';
  const installed = (props.status && props.status.coreVersion) || '';

  function update() {
    setBusy(true);
    setNote('');
    apiPost('/core/update', {})
      .then((result) => {
        const data = result && result.data ? result.data : result;
        setNote(say('已下载 ', 'downloaded ') + ((data && data.version) || ''));
        if (props.refresh) props.refresh();
        return null;
      })
      .catch((error) => setNote(error && error.code ? error.code : 'E_INTERNAL'))
      .finally(() => setBusy(false));
  }

  const label = installed || version || '-';
  const text = note ? label + ' · ' + note : label;

  return createElement(Row, {
    key: 'core',
    settings: true,
    label: props.t('clashCore'),
    control: createElement('div', { className: 'clash-proxy-rows-inline' },
      createElement('span', { className: 'clash-proxy-settings-value' }, text),
      createElement(Button, {
        variant: 'ghost',
        label: say('更新内核', 'Update core'),
        busy: busy,
        onClick: update,
      }),
    ),
  });
}
