import { NextRequest, NextResponse } from "next/server";

const TOKEN_HEADER = "x-ht-token";
const PATH_HEADER = "x-ht-path";

/**
 * 1) CORS for every non-static route: the embedded preview may render the app
 *    inside a sandboxed iframe (opaque origin) where API and RSC requests are
 *    treated as cross-origin. Auth never relies on credentials for CORS
 *    requests (token header / query), so "*" is safe.
 * 2) Session token bridge: a `_t` query parameter is forwarded to the app as
 *    the x-ht-token header, so server components and API routes can read the
 *    session even when cookies / storage are unavailable.
 */
function corsHeaders(req: NextRequest): Record<string, string> {
  const requested = req.headers.get("access-control-request-headers");
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      requested ||
      `Content-Type, Authorization, ${TOKEN_HEADER}, e2b-traffic-access-token`,
    "Access-Control-Max-Age": "86400",
  };
}

export function proxy(req: NextRequest) {
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
  }

  const url = req.nextUrl;
  const requestHeaders = new Headers(req.headers);

  const t = url.searchParams.get("_t");
  if (t && /^[a-f0-9]{32,128}$/i.test(t) && !requestHeaders.get(TOKEN_HEADER)) {
    requestHeaders.set(TOKEN_HEADER, t);
  }

  const cleanParams = new URLSearchParams(url.search);
  cleanParams.delete("_t");
  const qs = cleanParams.toString();
  requestHeaders.set(PATH_HEADER, url.pathname + (qs ? `?${qs}` : ""));

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [key, value] of Object.entries(corsHeaders(req))) {
    res.headers.set(key, value);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
