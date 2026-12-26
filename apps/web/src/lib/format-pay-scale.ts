function formatInrAmount(rawDigits: string): string {
  const num = Number(rawDigits.replace(/,/g, ""));
  if (!Number.isFinite(num)) return rawDigits;
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(num)}`;
}

/**
 * Formats Indian salary/pay-scale ranges anywhere in a string (e.g.
 * "Pay Level 6 (35400 – 112400)" -> "Pay Level 6 (₹35,400 – ₹1,12,400)")
 * without modifying level numbers or unparseable free text.
 */
export function formatIndianPayScale(raw?: string | null): string {
  if (!raw || !raw.trim()) return "As per Govt norms";
  const text = raw.trim();

  // Match explicit currency ranges anywhere inside the string (e.g., parenthesised ranges)
  const rangeRegex =
    /(?:Rs\.?|INR|₹)?\s*([\d,]{4,}(?:\.\d+)?)\s*(?:-|–|—|to)\s*(?:Rs\.?|INR|₹)?\s*([\d,]{4,}(?:\.\d+)?)/gi;

  if (rangeRegex.test(text)) {
    rangeRegex.lastIndex = 0;
    return text.replace(rangeRegex, (_, minRaw: string, maxRaw: string) => {
      return `${formatInrAmount(minRaw)} – ${formatInrAmount(maxRaw)}`;
    });
  }

  // Match standalone explicit currency figure (e.g. "Rs. 44900" or "₹44900")
  const singleMatch = /^(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d+)?)$/i.exec(text);
  if (singleMatch) {
    return formatInrAmount(singleMatch[1]);
  }

  return text;
}
