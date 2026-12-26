import assert from "node:assert/strict";
import { formatIndianPayScale } from "./format-pay-scale";

assert.equal(
  formatIndianPayScale("Pay Level 6 (35400 – 112400)"),
  "Pay Level 6 (₹35,400 – ₹1,12,400)",
);
assert.equal(
  formatIndianPayScale("Pay Level 10 (56100-177500) + allowances"),
  "Pay Level 10 (₹56,100 – ₹1,77,500) + allowances",
);
assert.equal(formatIndianPayScale("35400 - 112400"), "₹35,400 – ₹1,12,400");
assert.equal(
  formatIndianPayScale("Rs. 56,100 to 1,77,500"),
  "₹56,100 – ₹1,77,500",
);
assert.equal(formatIndianPayScale("₹44900"), "₹44,900");
assert.equal(
  formatIndianPayScale("As per 7th CPC norms"),
  "As per 7th CPC norms",
);
assert.equal(formatIndianPayScale(""), "As per Govt norms");
assert.equal(formatIndianPayScale(null), "As per Govt norms");

console.log("formatIndianPayScale tests passed (8/8)");
