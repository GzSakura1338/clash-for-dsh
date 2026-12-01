import React from 'react';
import { h, cx } from './element.js';
import { Icon } from '../icons.js';

export function Button(props) {
  var variant = props.variant || 'contained';
  return h(
    'button',
    {
      type: 'button',
      className: cx('cv-btn', 'cv-btn-' + variant, props.full && 'cv-btn-full', props.className),
      disabled: !!props.disabled,
      onClick: props.onClick,
      title: props.title,
      'data-test': props.testid,
    },
    props.icon ? h(Icon, { name: props.icon, size: 16 }) : null,
    props.label ? h('span', null, props.label) : null,
    props.children,
  );
}

export function IconButton(props) {
  return h(
    'button',
    {
      type: 'button',
      className: cx('cv-iconbtn', props.active && 'is-active', props.className),
      disabled: !!props.disabled,
      onClick: props.onClick,
      title: props.title,
      'aria-label': props.ariaLabel || props.title,
      'data-test': props.testid,
    },
    h(Icon, { name: props.icon, size: props.size || 18 }),
  );
}

export function Chip(props) {
  return h(
    'span',
    { className: cx('cv-chip', props.tone && 'cv-chip-' + props.tone, props.className) },
    props.children,
  );
}
