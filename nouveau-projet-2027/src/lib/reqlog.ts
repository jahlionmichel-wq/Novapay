import { appendFileSync, statSync, writeFileSync } from "fs";

const LOG_FILE = "/tmp/ht-requests.log";
const MAX_SIZE = 300_000;

type HeaderReader = { get(name: string): string | null };

/**
 * Lightweight request journal used to diagnose how the hosted preview reaches
 * the app (host, proto, fetch metadata, cookie / token presence). Never throws.
 */
export function logRequest(kind: string, h: HeaderReader, extra = ""): void {
  if (process.env.HT_REQUEST_LOG !== "1") return;
  try {
    const pick = (k: string) => h.get(k) || "-";
    const cookieNames =
      (h.get("cookie") || "")
        .split(";")
        .map((s) => s.trim().split("=")[0])
        .filter(Boolean)
        .join(",") || "-";

    const line = [
      new Date().toISOString(),
      kind,
      `host=${pick("host")}`,
      `xfh=${pick("x-forwarded-host")}`,
      `proto=${pick("x-forwarded-proto")}`,
      `origin=${pick("origin")}`,
      `ref=${pick("referer").slice(0, 90)}`,
      `sfs=${pick("sec-fetch-site")}`,
      `sfm=${pick("sec-fetch-mode")}`,
      `sfd=${pick("sec-fetch-dest")}`,
      `cookies=${cookieNames}`,
      `tok=${h.get("x-ht-token") ? "y" : "n"}`,
      `auth=${h.get("authorization") ? "y" : "n"}`,
      `e2b=${h.get("e2b-traffic-access-token") ? "y" : "n"}`,
      `ua=${pick("user-agent").slice(0, 60)}`,
      extra,
    ].join(" | ");

    try {
      if (statSync(LOG_FILE).size > MAX_SIZE) writeFileSync(LOG_FILE, "");
    } catch {}
    appendFileSync(LOG_FILE, line + "\n");
  } catch {}
}
