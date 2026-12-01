export function combineRoutes(groups) {
  return groups.flatMap((group) => group);
}

export function routeKey(route) {
  return `${route.method} ${route.path}`;
}

export function pathMatcher(pattern) {
  const segments = pattern.split('/');
  const names = [];
  const source = segments
    .map((segment) => {
      if (!segment.startsWith(':')) {
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      const name = segment.slice(1).replace(/[^A-Za-z0-9_]/g, '');
      names.push(name);
      return `(?<${name}>[^/]+)`;
    })
    .join('/');
  return { regex: new RegExp(`^${source}$`), names };
}
