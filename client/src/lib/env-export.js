const PROXY_VARS = ['http_proxy', 'https_proxy', 'all_proxy'];

export function envExports(port, type) {
  const url = 'http://127.0.0.1:' + String(port || 0);
  const lines = PROXY_VARS.map((name) => assignment(type, name, url));
  if (type === 'powershell') lines.push('$env:no_proxy=""');
  else if (type === 'shell') lines.push('export no_proxy=""');
  return lines.filter(Boolean).join('\n');
}

function assignment(type, name, url) {
  if (type === 'shell') return 'export ' + name + '=' + url;
  if (type === 'cmd') return 'set ' + name + '=' + url;
  if (type === 'powershell') return '$env:' + name + '="' + url + '"';
  if (type === 'fish') return 'set -x ' + name + ' ' + url;
  if (type === 'nushell') return '$env.' + name + ' = "' + url + '"';
  return '';
}

export function envShells() {
  return ['none', 'shell', 'cmd', 'powershell', 'fish', 'nushell'];
}
