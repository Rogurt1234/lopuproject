export function compileEndpointMatcher<T extends { method: string; path: string }>(endpoints: T[]) {
  const routes = endpoints.map((endpoint) => ({
    endpoint,
    matcher: new RegExp(
      '^' +
        endpoint.path
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/:[A-Za-z][A-Za-z0-9_]*/g, '[^/]+') +
        '/?$',
    ),
  }));
  return (method: string, path: string) =>
    routes.find((row) => row.endpoint.method === method.toLowerCase() && row.matcher.test(path))
      ?.endpoint;
}
