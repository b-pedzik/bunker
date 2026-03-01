import type { Route } from "../config/schema";

/** Match a request against configured routes by path prefix and method */
export const matchRoute = (req: Request, routes: Route[]): Route | null => {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;

  for (const route of routes) {
    if (!path.startsWith(route.match.path_prefix)) continue;
    if (route.match.methods && !route.match.methods.includes(method)) continue;
    return route;
  }

  return null;
};
