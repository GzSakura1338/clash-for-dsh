import { createElement } from '../react.js';
import { Button, Card, Chip } from '../primitives.js';
import { detailRows } from '../lib/conn-detail.js';

export function ConnDetail(props) {
  const t = props.t;
  const entry = props.entry;
  if (!entry) return null;
  const rows = detailRows(entry, t, props.nowMs);
  return createElement(Card, {
    title: t('connDetail'),
    icon: 'activity',
    className: 'clash-proxy-conn-detail',
    actions: createElement('div', { className: 'clash-proxy-page-actions' },
      createElement(Button, {
        small: true,
        variant: 'ghost',
        icon: 'close',
        label: t('cancel'),
        onClick: function () { props.onClose(); }
      }),
      props.closed ? null : createElement(Button, {
        small: true,
        variant: 'danger',
        icon: 'close',
        label: t('connClose'),
        busy: props.closing,
        'data-clash-detail-close': String(entry.id || ''),
        onClick: function () { props.onCloseConnection(entry.id); }
      })
    )
  },
    createElement('div', { className: 'clash-proxy-conn-detail-body', 'data-clash-conn-detail': String(entry.id || '') },
      rows.map(function (row) {
        var linked = row.key === 'connRule' && typeof props.focusRules === 'function' && entry.rulePayload;
        return createElement('div', { key: row.key, className: 'clash-proxy-conn-detail-row' },
          createElement('span', { className: 'clash-proxy-conn-detail-label' }, row.label),
          linked
            ? createElement('button', {
                type: 'button',
                className: 'clash-proxy-conn-detail-value clash-proxy-linklike',
                'data-clash-detail-rule': String(entry.rulePayload || ''),
                onClick: function () { props.focusRules(entry.rulePayload); }
              }, row.value)
            : createElement('span', { className: 'clash-proxy-conn-detail-value' }, row.value)
        );
      }),
      props.closed ? createElement(Chip, { tone: 'warning', label: t('connTabClosed') }) : null
    )
  );
}
