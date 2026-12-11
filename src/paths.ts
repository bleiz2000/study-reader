const base = import.meta.env.BASE_URL;
const hashRoutes = base !== '/';

export function assetHref(path: string) {
  return base + path.replace(/^\//, '');
}

export function appHref(path: string) {
  return hashRoutes ? base + '#' + path : path;
}

export function readRoute() {
  if (hashRoutes) {
    const [path, query] = location.hash.slice(1).split('?');
    return {path: path?.startsWith('/') ? path : '/library', query: query ? '?' + query : ''};
  }
  return {path: location.pathname.replace(/\/$/, '') || '/library', query: location.search};
}

export function routeParams() {
  return new URLSearchParams(readRoute().query);
}
