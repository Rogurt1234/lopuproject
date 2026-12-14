import { retiredOperation } from './retired-operations.js';
export type HttpRoute = { method: string; path: string };
// Express does not export its router layer type. Read only the metadata tested below.
type Layer = {
  route?: { path: unknown; methods: Record<string, boolean> };
  handle?: { stack?: Layer[] };
  matchers?: ((path: string) => false | { path: string })[];
  name?: string;
};
type Document = { paths: Record<string, Record<string, unknown>> };
export function mountedRoutes(router: unknown, document: Document) {
  const prefixes = new Set(['/']);
  for (const path of Object.keys(document.paths)) {
    const parts = path.replaceAll(/\{[^}]+\}/g, 'probe').split('/');
    for (let index = 2; index <= parts.length; index++)
      prefixes.add(parts.slice(0, index).join('/'));
  }
  const candidates = [...prefixes].sort((a, b) => a.length - b.length),
    routes: HttpRoute[] = [],
    unresolved: string[] = [];
  function walk(value: unknown, prefix = '') {
    if (
      !value ||
      (typeof value !== 'object' && typeof value !== 'function') ||
      !('stack' in value) ||
      !Array.isArray(value.stack)
    ) {
      unresolved.push(prefix || '/');
      return;
    }
    if (!('caseSensitive' in value) || value.caseSensitive !== true)
      unresolved.push((prefix || '/') + ': router must be case-sensitive');
    for (const layer of value.stack as Layer[]) {
      if (layer.route) {
        for (const path of Array.isArray(layer.route.path)
          ? layer.route.path
          : [layer.route.path]) {
          if (typeof path !== 'string') {
            unresolved.push(prefix + ': unsupported non-string route');
            continue;
          }
          for (const [method, enabled] of Object.entries(layer.route.methods))
            if (enabled)
              routes.push({
                method,
                path: (prefix + path).replace(/:([A-Za-z][A-Za-z0-9_]*)/g, '{$1}'),
              });
        }
      } else if (layer.handle?.stack) {
        const mounts = new Set<string>();
        for (const matcher of layer.matchers ?? [])
          for (const candidate of candidates) {
            const match = matcher(candidate);
            if (match) {
              mounts.add(match.path === '/' ? '' : match.path);
              break;
            }
          }
        if (!mounts.size) unresolved.push(prefix + ': unresolved router ' + (layer.name ?? ''));
        for (const mount of mounts) walk(layer.handle, prefix + mount);
      }
    }
  }
  walk(router);
  return { routes, unresolved };
}

export function assertRouteCoverage(router: unknown, document: Document) {
  const result = mountedRoutes(router, document),
    implemented = result.routes.map((route) => route.method + ' ' + route.path),
    documented = Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.keys(methods)
        .filter((method) =>
          ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'].includes(method),
        )
        .map((method) => method + ' ' + path),
    ),
    missing = result.routes
      .filter(
        (route) =>
          !retiredOperation(route.method, route.path) &&
          !documented.includes(route.method + ' ' + route.path),
      )
      .map((route) => route.method + ' ' + route.path),
    absent = documented.filter((route) => !implemented.includes(route)),
    duplicates = implemented.filter((route, index) => implemented.indexOf(route) !== index);
  if (result.unresolved.length || missing.length || absent.length || duplicates.length)
    throw new Error(JSON.stringify({ unresolved: result.unresolved, missing, absent, duplicates }));
  return result.routes.filter((route) => !retiredOperation(route.method, route.path));
}
