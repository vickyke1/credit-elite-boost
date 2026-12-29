const ALLOWED_ORIGINS = [
  "https://cpncreditboost.com",
  "https://www.cpncreditboost.com",
  "https://credit-elite-boost.lovable.app",
];

export function getAllowedCheckoutOrigin(candidate?: string): string {
  if (!candidate) return ALLOWED_ORIGINS[0];
  try {
    const origin = new URL(candidate).origin;
    return ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  } catch {
    return ALLOWED_ORIGINS[0];
  }
}