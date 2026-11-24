import type { DeleteFileResult, StorageService } from "./storage.types.js";
import { logger } from "../../utils/logger.js";

/**
 * Production storage service interacting with Vercel Blob.
 * Handles missing credentials gracefully without throwing unhandled exceptions.
 */
export class VercelBlobStorageService implements StorageService {
  private readonly token?: string;

  constructor(token?: string) {
    this.token = token ?? process.env.BLOB_READ_WRITE_TOKEN;
  }

  public isConfigured(): boolean {
    return typeof this.token === "string" && this.token.trim().length > 0;
  }

  public async deleteFile(pathOrUrl: string): Promise<DeleteFileResult> {
    if (!pathOrUrl || typeof pathOrUrl !== "string" || pathOrUrl.trim().length === 0) {
      return { success: false, error: "Path or URL is required" };
    }

    if (!this.isConfigured()) {
      logger.warn(
        { context: "STORAGE", path: pathOrUrl },
        "BLOB_READ_WRITE_TOKEN not configured; skipping physical Vercel Blob deletion",
      );
      return { success: false, error: "BLOB_READ_WRITE_TOKEN not configured" };
    }

    try {
      // Dynamic import to avoid build-time errors if @vercel/blob is not installed
      // @ts-expect-error dynamic resolution of optional Vercel Blob package
      const blobModule = await import("@vercel/blob").catch(() => null);
      if (!blobModule || typeof blobModule.del !== "function") {
        logger.warn(
          { context: "STORAGE", path: pathOrUrl },
          "@vercel/blob package not installed; cannot execute physical blob deletion",
        );
        return { success: false, error: "@vercel/blob package not installed" };
      }

      await blobModule.del(pathOrUrl.trim(), { token: this.token });
      logger.info(
        { context: "STORAGE", path: pathOrUrl },
        "Successfully deleted file from Vercel Blob storage",
      );
      return { success: true, notFound: false };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Unknown storage error";
      const errName = error instanceof Error ? error.name : "";
      const status =
        (error as { status?: number; statusCode?: number })?.status ??
        (error as { status?: number; statusCode?: number })?.statusCode;

      // Detect 404 / BlobNotFoundError (file was already deleted or not found)
      const isNotFound =
        status === 404 ||
        errName === "BlobNotFoundError" ||
        /not found|404|BlobNotFound/i.test(errMsg);

      if (isNotFound) {
        logger.info(
          { context: "STORAGE", path: pathOrUrl },
          "File already absent or deleted from Vercel Blob storage (404 treated as success)",
        );
        return { success: true, notFound: true };
      }

      logger.error(
        {
          context: "STORAGE",
          path: pathOrUrl,
          err: errMsg,
        },
        "Failed to delete file from Vercel Blob storage",
      );
      return { success: false, error: errMsg };
    }
  }
}

/**
 * In-memory Mock Storage Service for automated tests and local offline development.
 */
export class MockStorageService implements StorageService {
  public deletedPaths: string[] = [];
  public shouldFail: boolean = false;
  public returnNotFound: boolean = false;

  public isConfigured(): boolean {
    return true;
  }

  public async deleteFile(pathOrUrl: string): Promise<DeleteFileResult> {
    if (this.shouldFail) {
      throw new Error("Mock storage deletion failure");
    }
    this.deletedPaths.push(pathOrUrl);
    if (this.returnNotFound) {
      return { success: true, notFound: true };
    }
    return { success: true, notFound: false };
  }

  public reset(): void {
    this.deletedPaths = [];
    this.shouldFail = false;
    this.returnNotFound = false;
  }
}

export const storageService = new VercelBlobStorageService();

