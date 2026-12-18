/**
 * Sanitasi HTML konten CMS (blog/agenda) sebelum di-render dengan
 * dangerouslySetInnerHTML.
 *
 * Backend sudah menyaring dengan App\Services\HtmlSanitizer di server.
 * Fungsi ini memberikan lapisan pertahanan kedua murni JS tanpa ketergantungan jsdom,
 * sehingga aman dan bebas error di lingkungan serverless/Vercel maupun edge runtime.
 */

// Tag terlarang yang berisiko script execution atau frame injection
const FORBIDDEN_TAGS_REGEX = /<\s*(script|object|embed|form|input|button|link|meta|base|applet)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|object|embed|form|input|button|link|meta|base|applet)[^>]*\/?>/gi;

// Atribut event listener berbahaya (onclick, onerror, onload, onmouseover, dll.)
const EVENT_HANDLER_REGEX = /\s+on[a-z0-9_-]+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi;

// Skema URL berbahaya di dalam atribut href/src (javascript:, vbscript:, data:text/html)
const DANGEROUS_PROTO_REGEX = /\s+(href|src)\s*=\s*("|')(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi;

export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';
  return dirty
    .replace(FORBIDDEN_TAGS_REGEX, '')
    .replace(EVENT_HANDLER_REGEX, '')
    .replace(DANGEROUS_PROTO_REGEX, '');
}

// Spasi tak-terputus (non-breaking space): entitas &nbsp; / &#160; / &#xA0; maupun karakter U+00A0.
const NBSP_REGEX = /&nbsp;|&#160;|&#x0*a0;|\u00a0/gi;

// Paragraf yang isinya hanya spasi tak-terputus (baris kosong dari editor).
const NBSP_ONLY_PARAGRAPH_REGEX = /(<p[^>]*>)(?:\s|&nbsp;|&#160;|&#x0*a0;|\u00a0)+(<\/p>)/gi;

/**
 * Ganti spasi tak-terputus dengan spasi biasa pada konten CMS.
 *
 * Teks yang ditempel dari Word/Google Docs/WhatsApp sering membawa U+00A0 di antara
 * setiap kata, sehingga satu paragraf dianggap satu "kata" panjang dan browser
 * memotongnya di tengah kata (mis. "pelat-ihan" jadi "pelat" | "ihan").
 * Paragraf kosong tetap dipertahankan sebagai baris kosong.
 */
export function normalizeSpaces(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(NBSP_ONLY_PARAGRAPH_REGEX, '$1<br>$2')
    .replace(NBSP_REGEX, ' ');
}

/**
 * Escape nilai agar aman dimasukkan ke dalam blok <script type="application/ld+json">.
 * Mencegah breakout `</script>` pada data dari DB.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
