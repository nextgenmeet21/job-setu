import { describe, expect, it } from "vitest";
import { AuthService } from "./auth.service.js";

describe("AuthService", () => {
  describe("verifyOtp", () => {
    it("should reject an invalid email address", async () => {
      const authService = new AuthService();

      await expect(
        authService.verifyOtp({
          email: "invalid-email",
          otp: "123456",
          device_name: "Test Device",
          platform: "web",
        }),
      ).rejects.toThrow("Invalid verification request parameters.");
    });
    it("should reject an invalid email address", async () => {
      const authService = new AuthService();

      await expect(
        authService.requestOtp("invalid-email"),
      ).rejects.toThrow("Invalid email format.");
    });
  });
});
