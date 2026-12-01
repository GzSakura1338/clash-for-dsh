import React from 'react';
import { h, cx } from './element.js';

export function Select(props) {
  var options = props.options || [];
  return h(
    'select',
    {
      className: cx('cv-select', props.className),
      value: props.value,
      disabled: !!props.disabled,
      onChange: props.onChange,
      'aria-label': props.ariaLabel,
      'data-test': props.testid,
    },
    options.map(function (option) {
      return h('option', { key: option.value, value: option.value }, option.label);
    }),
  );
}

export function Switch(props) {
  return h(
    'button',
    {
      type: 'button',
      role: 'switch',
      'aria-checked': !!props.checked,
      className: cx('cv-switch', !!props.checked && 'is-on'),
      disabled: !!props.disabled,
      onClick: function () {
        if (props.onChange) props.onChange(!props.checked);
      },
      'data-test': props.testid,
    },
    h('span', { className: 'cv-switch-thumb' }),
  );
}

export function Segmented(props) {
  var options = props.options || [];
  return h(
    'div',
    { className: cx('cv-segmented', props.className), role: 'tablist', 'aria-label': props.ariaLabel },
    options.map(function (option) {
      return h(
        'button',
        {
          key: option.value,
          type: 'button',
          role: 'tab',
          'aria-selected': props.value === option.value,
          className: cx('cv-segment', props.value === option.value && 'is-active'),
          disabled: !!option.disabled,
          onClick: function () {
            if (props.onChange) props.onChange(option.value);
          },
          'data-test': option.testid,
        },
        option.label,
      );
    }),
  );
}
