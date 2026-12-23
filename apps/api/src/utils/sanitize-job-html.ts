import sanitizeHtml from "sanitize-html";

/** Plain text from CSV imports and older records is left exactly as it is. */
export function sanitizeJobHtml(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!/<\/?[a-z!][\s\S]*>/i.test(value)) return value;
  return sanitizeHtml(value, {
    allowedTags: ["p", "br", "strong", "em", "u", "s", "h2", "h3", "h4", "ul", "ol", "li", "a", "blockquote"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer" }),
    },
  });
}
