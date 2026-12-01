import React from 'react';
import { h, cx } from './element.js';

export function Card(props) {
  var style = props.style || {};
  return h(
    'div',
    {
      className: cx('cv-card', props.className),
      style: style,
      'data-test': props.testid,
    },
    props.title || props.actions
      ? h(
          'div',
          { className: 'cv-card-header' },
          h(
            'div',
            { className: 'cv-card-title-row' },
            props.icon ? h('span', { className: 'cv-card-icon' }, props.icon) : null,
            h('span', { className: 'cv-card-title' }, props.title || ''),
          ),
          props.actions ? h('div', { className: 'cv-card-actions' }, props.actions) : null,
        )
      : null,
    h('div', { className: 'cv-card-body' }, props.children),
  );
}

export function Stat(props) {
  return h(
    'div',
    { className: cx('cv-stat', props.className) },
    h('span', { className: 'cv-stat-label' }, props.label || ''),
    h('span', { className: 'cv-stat-value' }, props.value === null || props.value === undefined ? '-' : props.value),
  );
}

export function Empty(props) {
  return h(
    'div',
    { className: 'cv-empty' },
    h('div', { className: 'cv-empty-title' }, props.title || ''),
    props.hint ? h('div', { className: 'cv-empty-hint' }, props.hint) : null,
  );
}
