import { NextRequest, NextResponse } from "next/server";

/**
 * CORS layer for the API.
 *
 * The embedded preview can render the app inside a sandboxed iframe (opaque
 * origin). In that case every call to /api/* is treated as cross-origin and
 * the browser blocks it unless the server answers the preflight and sends
 * Access-Control-Allow-* headers. Authentication uses a Bearer token (no
 * cookies / no credentials), so allowing any origin does not expose sessions.
 */
function corsHeaders(req: NextRequest): Record<string, string> {
  const requested = req.headers.get("access-control-request-headers");
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      requested || "Content-Type, Authorization, e2b-traffic-access-token",
    "Access-Control-Max-Age": "86400",
  };
}

export function proxy(req: NextRequest) {
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
  }

  const res = NextResponse.next();
  for (const [key, value] of Object.entries(corsHeaders(req))) {
    res.headers.set(key, value);
  }
  return res;
}

export const config = {
  // API calls + page / RSC navigation requests (Next.js client-side routing
  // fetches "?_rsc=" payloads, which are also cross-origin inside the
  // sandboxed preview iframe). Static assets are handled in next.config.ts.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
