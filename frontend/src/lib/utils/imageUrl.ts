/**
 * Resolves a product image URL to a safe root-relative or absolute URL.
 * - Absolute URLs (https://…, http://…) returned as-is, EXCEPT a developer/LAN backend
 *   upload URL, which is normalised to root-relative `/uploads/...` so the Next.js rewrite
 *   proxy serves it on every device.
 * - Root-relative `/uploads/...` paths returned as root-relative URLs.
 * - Bare relative paths ("product.jpg") normalised to "/uploads/product.jpg".
 * - Empty/null returns a placeholder SVG.
 */

const PLACEHOLDER =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"%3E%3Crect width="400" height="300" fill="%23f4f4f5"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="14" fill="%23a1a1aa"%3ENo Image%3C/text%3E%3C/svg%3E';

/** Hosts that only exist on a developer machine / private LAN. */
export function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
    return true;
  }
  if (host.startsWith('10.') || host.startsWith('192.168.')) return true;
  // 172.16.0.0 – 172.31.255.255
  if (host.startsWith('172.')) {
    const second = Number(host.split('.')[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

export function resolveImageUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return PLACEHOLDER;
  }
  const trimmed = url.trim();

  // A local/LAN backend upload (e.g. http://localhost:8080/uploads/photo.jpg) is normalised to
  // the root-relative `/uploads/...` path so the Next.js rewrite proxy serves it.
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (isLocalOrPrivateHost(parsed.hostname) && parsed.pathname.startsWith('/uploads/')) {
        return parsed.pathname;
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }

  if (trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;
  return `/uploads/${trimmed}`;
}

/**
 * Whether `<Image>` must skip the optimizer for this source.
 * - `data:` URLs are already inline — nothing to fetch.
 * - Local/private hosts are unreachable from the image optimiser (and blocked by default).
 * - `/uploads/...` is same-origin via the proxy rewrite, so it CAN be optimised.
 */
export function isUnoptimized(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:')) return true;
  if (trimmed.startsWith('/')) return false;
  try {
    return isLocalOrPrivateHost(new URL(trimmed).hostname);
  } catch {
    return true;
  }
}
