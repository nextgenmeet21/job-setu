
import { afterEach, describe, expect, it, vi } from "vitest";

const { delMock, warnMock, infoMock, errorMock } = vi.hoisted(() => ({
  delMock: vi.fn(),
  warnMock: vi.fn(),
  infoMock: vi.fn(),
  errorMock: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({
  del: delMock,
}));

vi.mock("../../utils/logger.js", () => ({
  logger: {
    warn: warnMock,
    info: infoMock,
    error: errorMock,
  },
}));

import { VercelBlobStorageService } from "./storage.service.js";

describe("VercelBlobStorageService", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an empty path", async () => {
    const service = new VercelBlobStorageService("test-token");

    await expect(service.deleteFile(" ")).resolves.toEqual({
      success: false,
      error: "Path or URL is required",
    });

    expect(delMock).not.toHaveBeenCalled();
  });

  it("reports missing credentials without calling Blob", async () => {
    const service = new VercelBlobStorageService("");

    await expect(service.deleteFile("resume/test.pdf")).resolves.toEqual({
      success: false,
      error: "BLOB_READ_WRITE_TOKEN not configured",
    });

    expect(delMock).not.toHaveBeenCalled();
  });

  it("deletes a file successfully", async () => {
    delMock.mockResolvedValueOnce(undefined);
    const service = new VercelBlobStorageService("test-token");

    await expect(
      service.deleteFile("https://example.test/resume/test.pdf"),
    ).resolves.toEqual({
      success: true,
      notFound: false,
    });

    expect(delMock).toHaveBeenCalledWith(
      "https://example.test/resume/test.pdf",
      { token: "test-token" },
    );
  });

  it("treats a 404 response as already deleted", async () => {
    delMock.mockRejectedValueOnce(
      Object.assign(new Error("Not found"), { status: 404 }),
    );
    const service = new VercelBlobStorageService("test-token");

    await expect(service.deleteFile("resume/missing.pdf")).resolves.toEqual({
      success: true,
      notFound: true,
    });
  });

  it("returns failure for other Blob errors", async () => {
    delMock.mockRejectedValueOnce(new Error("Storage unavailable"));
    const service = new VercelBlobStorageService("test-token");

    await expect(service.deleteFile("resume/test.pdf")).resolves.toEqual({
      success: false,
      error: "Storage unavailable",
    });
  });
});
