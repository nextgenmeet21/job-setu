import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  generateTotpCode,
  generateTotpSecret,
  generateTotpUri,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from "./admin-crypto.js";

describe("admin-crypto utilities", () => {
  describe("Base32 encoding and decoding", () => {
    it("round-trips arbitrary buffers correctly", () => {
      const buffer = Buffer.from("JobSetuAdminSecret2026!#", "utf-8");
      const encoded = base32Encode(buffer);
      expect(typeof encoded).toBe("string");
      expect(encoded.length).toBeGreaterThan(0);

      const decoded = base32Decode(encoded);
      expect(decoded.toString("utf-8")).toBe("JobSetuAdminSecret2026!#");
    });

    it("handles lowercase, whitespace, and hyphens in base32Decode", () => {
      const buffer = Buffer.from("admin-test", "utf-8");
      const encoded = base32Encode(buffer);
      const withFormatting = ` ${encoded.slice(0, 4)}-${encoded.slice(4).toLowerCase()} `;
      const decoded = base32Decode(withFormatting);
      expect(decoded.toString("utf-8")).toBe("admin-test");
    });
  });

  describe("TOTP generation and verification (RFC 6238)", () => {
    it("generates a valid 32-character Base32 secret", () => {
      const secret = generateTotpSecret(20);
      expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    });

    it("generates a 6-digit TOTP code and verifies successfully within window", () => {
      const secret = generateTotpSecret();
      const now = new Date("2026-05-15T12:00:00.000Z");
      const code = generateTotpCode(secret, now);

      expect(code).toMatch(/^\d{6}$/);

      // Verify at the exact same time
      expect(verifyTotpCode(code, secret, 1, now)).toBe(true);

      // Verify 25 seconds later (within same 30s step or window 1)
      const shortlyAfter = new Date(now.getTime() + 25 * 1000);
      expect(verifyTotpCode(code, secret, 1, shortlyAfter)).toBe(true);

      // Rejects invalid code
      expect(verifyTotpCode("000000", secret, 1, now)).toBe(false);
      // Rejects malformed code
      expect(verifyTotpCode("123", secret, 1, now)).toBe(false);
      expect(verifyTotpCode(null, secret, 1, now)).toBe(false);
    });

    it("generates standard otpauth URI", () => {
      const secret = "JBSWY3DPEHPK3PXP";
      const uri = generateTotpUri("admin@jobsetu.in", secret, "Job Setu");
      expect(uri).toBe(
        "otpauth://totp/Job%20Setu:admin%40jobsetu.in?secret=JBSWY3DPEHPK3PXP&issuer=Job+Setu&algorithm=SHA1&digits=6&period=30",
      );
    });
  });

  describe("Password hashing and verification", () => {
    it("hashes and verifies a password with bcrypt", async () => {
      const password = "SuperSecretPassword123!";
      const hash = await hashPassword(password);

      expect(hash).toMatch(/^\$2[aby]\$/);
      expect(await verifyPassword(password, hash)).toBe(true);
      expect(await verifyPassword("WrongPassword!", hash)).toBe(false);
      expect(await verifyPassword("", hash)).toBe(false);
      expect(await verifyPassword(null, hash)).toBe(false);
    });
  });
});
