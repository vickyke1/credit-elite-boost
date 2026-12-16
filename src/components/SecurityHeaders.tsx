import { useEffect } from 'react';
import { useCSRF } from '@/hooks/useCSRF';

/**
 * Component that sets enhanced security headers
 * This provides comprehensive security protection
 */
export const SecurityHeaders = () => {
  const { isLoading } = useCSRF(); // This will fetch and apply security headers
  useEffect(() => {
    // Set enhanced fallback CSP headers when CSRF headers aren't loaded yet
    // Real security is enforced server-side via RLS, edge function validation, and rate limiting
    
    const fallbackCSP = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://www.youtube.com https://challenges.cloudflare.com https://telegram.org",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://c--9e172f90-7238-4a25-b3b0-f39c844a3cff-prod.lovable.cloud https://*.supabase.co https://*.supabase.com https://challenges.cloudflare.com",
      "frame-src 'self' https://www.youtube.com https://challenges.cloudflare.com https://oauth.telegram.org",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
      "block-all-mixed-content"
    ].join('; ');

    // Only set fallback headers if CSRF headers aren't loaded yet
    if (isLoading) {
      let cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]') as HTMLMetaElement;
      if (!cspMeta) {
        cspMeta = document.createElement('meta');
        cspMeta.setAttribute('http-equiv', 'Content-Security-Policy');
        document.head.appendChild(cspMeta);
      }
      cspMeta.setAttribute('content', fallbackCSP);
    }
  }, [isLoading]);

  return null;
};