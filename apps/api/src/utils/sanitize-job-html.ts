const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "em",
  "u",
  "s",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "a",
  "blockquote",
]);

const DROP_WITH_CONTENT_PATTERN =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const UNCLOSED_DANGEROUS_TAG_PATTERN =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title)\b[\s\S]*$/gi;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const HTML_TAG_PATTERN =
  /<(\/?)([a-z][a-z0-9-]*)((?:\s+(?:"[^"]*"|'[^']*'|[^>"'])*)?)\s*\/?>/gi;
const HREF_ATTR_PATTERN =
  /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16) || 0),
    )
    .replace(/&#([0-9]+);?/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10) || 0),
    )
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sanitizeHref(rawHref: string): string | null {
  const decoded = decodeHtmlEntities(rawHref).trim();
  if (!decoded) return null;

  // Strip ASCII control characters and whitespace before evaluating URL scheme.
  let normalized = "";
  for (let i = 0; i < decoded.length; i += 1) {
    const code = decoded.charCodeAt(i);
    if (code > 0x20 && code !== 0x7f) {
      normalized += decoded[i];
    }
  }
  if (!normalized) return null;

  if (normalized.startsWith("/") && !normalized.startsWith("//")) {
    return decoded;
  }
  if (normalized.startsWith("#")) {
    return decoded;
  }

  const lower = normalized.toLowerCase();
  if (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("mailto:")
  ) {
    return decoded;
  }

  return null;
}

function stripDangerousBlocks(html: string): string {
  let clean = html.replace(HTML_COMMENT_PATTERN, "");
  let previous = "";
  while (clean !== previous) {
    previous = clean;
    clean = clean.replace(DROP_WITH_CONTENT_PATTERN, "");
  }
  return clean.replace(UNCLOSED_DANGEROUS_TAG_PATTERN, "");
}

/**
 * Plain text from CSV imports and older records is left exactly as it is.
 * HTML fragments are filtered strictly through an allowlist without CommonJS
 * parser dependencies that trigger ERR_REQUIRE_ESM on serverless runtimes.
 */
export function sanitizeJobHtml(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!/<\/?[a-z!][\s\S]*>/i.test(value)) return value;

  const stripped = stripDangerousBlocks(value);
  return stripped.replace(
    HTML_TAG_PATTERN,
    (_full, slash: string, rawTagName: string, rawAttrs: string) => {
      const tagName = rawTagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tagName)) {
        return "";
      }

      if (slash === "/") {
        return tagName === "br" ? "" : `</${tagName}>`;
      }

      if (tagName === "br") {
        return "<br />";
      }

      if (tagName === "a") {
        const hrefMatch = HREF_ATTR_PATTERN.exec(rawAttrs);
        const rawHref = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "";
        const safeHref = rawHref ? sanitizeHref(rawHref) : null;
        if (!safeHref) {
          return '<a target="_blank" rel="noopener noreferrer">';
        }
        return `<a href="${escapeAttr(safeHref)}" target="_blank" rel="noopener noreferrer">`;
      }

      return `<${tagName}>`;
    },
  );
}
