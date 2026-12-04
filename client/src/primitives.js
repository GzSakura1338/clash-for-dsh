// primitives.js — ported verbatim from the legacy bundle; keep the rendering
// structure intact. Cross-module references are resolved through imports.

import { Glyph } from './glyphs.js';
import { cx } from './hooks.js';
import { createElement } from './react.js';
import { delayText, delayTone, formatDelayClass, sanitizeLabel } from './text.js';
export function LabelText(props) {
  var sanitized = sanitizeLabel(props.value);
  var title = props.title === false ? null : (props.title || sanitized.plain || null);
  var parts = sanitized.parts.map(function (part, index) {
    if (part.kind === 'code') {
      return createElement('span', { key: 'c' + index, className: 'clash-proxy-country' }, part.value);
    }
    return createElement('span', { key: 't' + index, className: 'clash-proxy-label-text' }, part.value);
  });
  if (!parts.length && sanitized.plain) parts = [createElement('span', { key: 't0' }, sanitized.plain)];
  return createElement('span', {
    className: cx('clash-proxy-label', props.wrap ? 'is-wrap' : null, props.className),
    title: title
  }, parts);
}

export function Card(props) {
  var title = props.title;
  var head = null;
  if (title || props.subtitle || props.actions) {
    head = createElement('div', { className: 'clash-proxy-card-head' },
      createElement('div', { className: 'clash-proxy-card-heading' },
        title ? createElement('h3', { className: 'clash-proxy-card-title' },
          props.icon ? createElement(Glyph, { name: props.icon, size: 14 }) : null,
          typeof title === 'string' ? createElement(LabelText, { value: title }) : title
        ) : null,
        props.subtitle ? createElement('div', { className: 'clash-proxy-card-subtitle' },
      typeof props.subtitle === 'string' ? createElement(LabelText, { value: props.subtitle }) : props.subtitle) : null
      ),
      props.actions ? createElement('div', { className: 'clash-proxy-card-actions' }, props.actions) : null
    );
  }
  return createElement('section', {
    className: cx('clash-proxy-card', props.className, props.muted ? 'is-muted' : null),
    'data-clash-card': '1',
    'data-clash-group': props.group === undefined ? undefined : props.group
  }, head, createElement('div', {
    className: cx('clash-proxy-card-body', props.flush ? 'is-flush' : null, props.tight ? 'is-tight' : null)
  }, props.children));
}

export function Row(props) {
  var settings = props.settings === true;
  return createElement('div', {
    className: cx(settings ? 'clash-proxy-settings-row' : 'clash-proxy-row', !settings && props.stack ? 'is-stack' : null, props.className)
  },
    props.label === undefined ? null : createElement('div', { className: settings ? 'clash-proxy-settings-label' : 'clash-proxy-row-label' },
      typeof props.label === 'string' ? createElement(LabelText, { value: props.label, title: false }) : props.label,
      props.hint ? createElement('span', { className: settings ? 'clash-proxy-settings-hint' : 'clash-proxy-row-hint' }, props.hint) : null
    ),
    createElement('div', {
      className: cx(settings ? 'clash-proxy-settings-control' : 'clash-proxy-row-control',
        settings ? (props.grow ? 'is-wide' : null) : (props.grow ? 'is-grow' : null))
    }, props.control)
  );
}

export function KV(props) {
  return createElement('div', { className: cx('clash-proxy-kv', props.className), title: typeof props.kvTitle === 'string' && props.kvTitle ? props.kvTitle : undefined },
    createElement('span', { className: 'clash-proxy-kv-key' }, props.k),
    createElement('span', { className: cx('clash-proxy-kv-value', props.mono ? 'clash-proxy-mono' : null) },
      props.mono && typeof props.v === 'string' ? props.v : kValue(props.v))
  );
}

export function kValue(value) {
  if (typeof value === 'string') return createElement(LabelText, { value: value, wrap: true, title: false });
  return value === undefined || value === null ? '' : value;
}

export function Segmented(props) {
  var options = props.options || [];
  return createElement('div', {
    className: cx('clash-proxy-segmented', props.small ? 'is-small' : null, props.block ? 'is-block' : null, props.className),
    role: 'group',
    'aria-label': props.ariaLabel
  }, options.map(function (option) {
    var active = option.value === props.value;
    return createElement('button', {
      key: String(option.value),
      type: 'button',
      className: cx('clash-proxy-segment', active ? 'is-active' : null),
      'aria-pressed': active ? 'true' : 'false',
      disabled: props.disabled || option.disabled ? true : undefined,
      onClick: props.disabled ? undefined : function () { if (props.onChange) props.onChange(option.value); }
    }, option.icon ? createElement(Glyph, { name: option.icon, size: 20 }) : null, option.label);
  }));
}

function dataAttributes(props) {
  var extra = {};
  for (var key in props) {
    if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
    if (key.indexOf('data-') === 0) extra[key] = props[key];
  }
  return extra;
}

export function Button(props) {
  var variant = props.variant || 'default';
  return createElement('button', Object.assign({
    type: 'button',
    className: cx('clash-proxy-btn',
      variant === 'primary' ? 'is-primary' : null,
      variant === 'danger' ? 'is-danger' : null,
      variant === 'ghost' ? 'is-ghost' : null,
      props.small ? 'is-small' : null,
      props.iconOnly ? 'is-icon' : null,
      props.wide ? 'is-wide' : null,
      props.busy ? 'is-busy' : null,
      props.className),
    disabled: props.disabled || props.busy ? true : undefined,
    'aria-label': props.ariaLabel || (props.iconOnly ? props.label : undefined),
    title: props.title,
    'data-clash-busy': props.busy ? 'true' : undefined,
    onClick: props.disabled || props.busy ? undefined : props.onClick
  }, dataAttributes(props)),
    props.icon ? createElement(Glyph, { name: props.icon, size: props.small ? 11 : 13 }) : null,
    props.iconOnly ? null : (props.label === undefined ? null : props.label)
  );
}

export function Switch(props) {
  return createElement('button', {
    type: 'button',
    role: 'switch',
    className: cx('clash-proxy-switch', props.checked ? 'is-on' : null, props.className),
    'aria-checked': props.checked ? 'true' : 'false',
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    onClick: props.disabled ? undefined : function () { if (props.onChange) props.onChange(!props.checked); }
  }, createElement('span', { className: 'clash-proxy-switch-knob' }));
}

export function Input(props) {
  return createElement('input', {
    className: cx('clash-proxy-input', props.mono ? 'is-mono' : null, props.compact ? 'is-compact' : null, props.className),
    type: props.type || 'text',
    value: props.value === undefined || props.value === null ? '' : props.value,
    placeholder: props.placeholder,
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    maxLength: props.maxLength,
    onChange: props.onChange,
    onKeyDown: props.onKeyDown,
    spellCheck: false,
    autoComplete: 'off'
  });
}

function textareaData(props) {
  var out = {};
  Object.keys(props || {}).forEach(function (key) {
    if (key.indexOf('data-') === 0) out[key] = props[key];
  });
  return out;
}

export function Textarea(props) {
  return createElement('textarea', Object.assign(textareaData(props), {
    className: cx('clash-proxy-textarea', props.className),
    value: props.value === undefined || props.value === null ? '' : props.value,
    placeholder: props.placeholder,
    'aria-label': props.ariaLabel,
    disabled: props.disabled ? true : undefined,
    onChange: props.onChange,
    rows: props.rows,
    readOnly: props.readOnly ? true : undefined,
    spellCheck: false
  }));
}

export function Select(props) {
  var options = props.options || [];
  return createElement('div', { className: cx('clash-proxy-select-wrap', props.className) },
    createElement('select', {
      className: 'clash-proxy-select',
      value: props.value,
      'aria-label': props.ariaLabel,
      disabled: props.disabled ? true : undefined,
      onChange: props.onChange
    }, options.map(function (option) {
      return createElement('option', { key: String(option.value), value: option.value }, option.label);
    })),
    createElement(Glyph, { name: 'chevronDown', size: 11 })
  );
}

export function StatusDot(props) {
  return createElement('span', {
    className: cx('clash-proxy-status-dot', props.tone ? 'is-' + props.tone : null, props.className),
    title: props.title,
    'aria-hidden': 'true'
  });
}

export function Chip(props) {
  return createElement('span', {
    className: cx('clash-proxy-chip', props.tone ? 'is-' + props.tone : null, props.className),
    title: props.title
  }, props.label);
}

export function DelayPill(props) {
  var t = props.t;
  var tone = delayTone(props.delay);
  var className = tone === 'untested' ? 'is-untested' : formatDelayClass(props.delay);
  var text = props.short && tone === 'error' ? t('nodeTimeout') : delayText(t, props.delay);
  return createElement('span', {
    className: cx('clash-proxy-delay', className, props.className),
    title: tone === 'untested' ? t('nodeUntested') : text,
    'data-clash-delay': props.delay === null || props.delay === undefined || Number(props.delay) <= 0
      ? '-1'
      : String(Math.round(Number(props.delay)))
  }, text);
}

export function MonoPath(props) {
  return createElement('span', { className: 'clash-proxy-mono' }, props.text);
}

export function Loading(props) {
  return createElement('div', { className: 'clash-proxy-loading' },
    createElement('span', { className: 'clash-proxy-spinner', 'aria-hidden': 'true' }),
    createElement('span', null, props.text || props.label || (typeof props.t === 'function' ? props.t('loading') : ''))
  );
}

export function EmptyState(props) {
  var say = typeof props.t === 'function' ? props.t : function (key) { return key; };
  var title = props.title === undefined ? null : props.title;
  var hint = props.hint === undefined ? null : props.hint;
  var text = props.text === undefined ? null : props.text;
  if (!title && !hint && text === null) return createElement('div', { className: 'clash-proxy-empty' }, say('emptyGeneric'));
  return createElement('div', { className: cx('clash-proxy-empty', title || hint ? 'is-rich' : null) },
    props.icon ? createElement(Glyph, { name: props.icon, size: 18 }) : null,
    title ? createElement('div', { className: 'clash-proxy-empty-title' }, title) : null,
    hint ? createElement('div', { className: 'clash-proxy-empty-hint' }, hint) : null,
    text === null ? null : createElement('div', { className: 'clash-proxy-empty-text' }, text)
  );
}

export function Banner(props) {
  var tone = props.tone || 'info';
  return createElement('div', { className: cx('clash-proxy-banner', tone === 'info' ? null : 'is-' + tone) },
    props.icon ? createElement(Glyph, { name: props.icon, size: 14 }) : null,
    createElement('div', { className: 'clash-proxy-banner-body' },
      createElement('div', { className: 'clash-proxy-banner-title' }, props.title,
        props.code ? createElement('span', { className: 'clash-proxy-banner-code' }, props.code) : null),
      props.message ? createElement('div', { className: 'clash-proxy-banner-msg' }, props.message) : null
    ),
    props.onDismiss ? createElement('span', { className: 'clash-proxy-banner-dismiss' },
      createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: props.dismissLabel, onClick: props.onDismiss })
    ) : null
  );
}

export function CardError(props) {
  if (!props.error) return null;
  var t = props.t;
  return createElement(Banner, {
    tone: 'error',
    title: t('errorTitle'),
    code: props.error.code,
    message: props.error.message,
    dismissLabel: t('dismiss'),
    onDismiss: props.onDismiss
  });
}

export function Notice(props) {
  if (!props.notice) return null;
  return createElement('div', { className: 'clash-proxy-notice' },
    createElement('span', { className: 'clash-proxy-notice-text' }, props.notice.text),
    createElement(Button, { small: true, iconOnly: true, icon: 'close', ariaLabel: props.dismissLabel, onClick: props.onDismiss })
  );
}

// ------------------------------------------------------------- traffic widget
