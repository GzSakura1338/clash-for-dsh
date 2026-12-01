import React from 'react';

export const h = React.createElement;

export function cx() {
  var out = '';
  for (var i = 0; i < arguments.length; i += 1) {
    var value = arguments[i];
    if (value) out += out ? ' ' + value : value;
  }
  return out;
}

export function text(value) {
  if (value === null || value === undefined || value === false) return '';
  return String(value);
}
