/**
 * Returns the IP address supplied by Cloudflare's edge, never a caller-provided
 * forwarding header. A missing value stays null so callers can fail closed or
 * use a shared fallback without letting a request choose its own rate key.
 */
export function getTrustedClientIp(req: Request): string | null {
  const value = req.headers.get("cf-connecting-ip")?.trim();
  if (!value || value.length > 64 || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  return value.toLowerCase();
}