import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  DeleteFileResult,
  ReadPrivateFileResult,
  StorageService,
  UploadPrivateFileInput,
  UploadPrivateFileResult,
} from "./storage.types.js";
import { logger } from "../../utils/logger.js";

const LOCAL_PREFIX = "local://";
const LOCAL_PRIVATE_ROOT = fileURLToPath(
  new URL("../../../storage/private", import.meta.url),
);

function resolveSafeLocalPath(localUri: string): string {
  const relativePath = localUri
    .slice(LOCAL_PREFIX.length)
    .replace(/^\/+/, "");
  if (!relativePath || relativePath.includes("..")) {
    throw new Error("Invalid local storage path");
  }
  const resolved = path.resolve(LOCAL_PRIVATE_ROOT, relativePath);
  const rootWithSep = LOCAL_PRIVATE_ROOT.endsWith(path.sep)
    ? LOCAL_PRIVATE_ROOT
    : `${LOCAL_PRIVATE_ROOT}${path.sep}`;
  if (!resolved.startsWith(rootWithSep)) {
    throw new Error("Local storage path escapes private root");
  }
  return resolved;
}

/**
 * Production storage service interacting with Vercel Blob,
 * with safe private local-disk fallback (local://) when BLOB_READ_WRITE_TOKEN is unset.
 */
export class VercelBlobStorageService implements StorageService {
  private readonly token?: string;

  constructor(token?: string) {
    this.token = token ?? process.env.BLOB_READ_WRITE_TOKEN;
  }

  public isConfigured(): boolean {
    return typeof this.token === "string" && this.token.trim().length > 0;
  }

  public async uploadPrivateFile(
    input: UploadPrivateFileInput,
  ): Promise<UploadPrivateFileResult> {
    const cleanPath = input.pathname.replace(/^\/+/, "");
    if (!cleanPath || cleanPath.includes("..")) {
      return { success: false, error: "Invalid storage pathname" };
    }

    if (this.isConfigured()) {
      try {
        const blobModule = await import("@vercel/blob").catch(() => null);
        if (!blobModule || typeof blobModule.put !== "function") {
          return { success: false, error: "@vercel/blob package not installed" };
        }
        const blob = await blobModule.put(cleanPath, input.buffer, {
          access: "private",
          addRandomSuffix: true,
          contentType: input.contentType,
          token: this.token,
        });
        return { success: true, path: blob.pathname || blob.url };
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : "Upload failed";
        logger.error(
          { context: "STORAGE", err: errMsg },
          "Failed to upload private file to Vercel Blob",
        );
        return { success: false, error: errMsg };
      }
    }

    try {
      const localUri = `${LOCAL_PREFIX}${cleanPath}`;
      const diskPath = resolveSafeLocalPath(localUri);
      await fs.mkdir(path.dirname(diskPath), { recursive: true });
      await fs.writeFile(diskPath, input.buffer);
      return { success: true, path: localUri };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Local upload failed";
      logger.error(
        { context: "STORAGE", err: errMsg },
        "Failed to write private file to local storage",
      );
      return { success: false, error: errMsg };
    }
  }

  public async readPrivateFile(pathOrUrl: string): Promise<ReadPrivateFileResult> {
    if (!pathOrUrl || typeof pathOrUrl !== "string") {
      return { success: false, error: "Path or URL is required" };
    }

    if (pathOrUrl.startsWith(LOCAL_PREFIX)) {
      try {
        const diskPath = resolveSafeLocalPath(pathOrUrl);
        const buffer = await fs.readFile(diskPath);
        return { success: true, buffer };
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : "File read failed";
        return { success: false, error: errMsg };
      }
    }

    if (!this.isConfigured()) {
      return { success: false, error: "BLOB_READ_WRITE_TOKEN not configured" };
    }

    try {
      const blobModule = await import("@vercel/blob").catch(() => null);
      if (!blobModule || typeof blobModule.get !== "function") {
        return { success: false, error: "@vercel/blob package not installed" };
      }
      const res = await blobModule.get(pathOrUrl, {
        access: "private",
        token: this.token,
      });
      if (!res || res.statusCode !== 200 || !res.stream) {
        return { success: false, error: "Private blob not found" };
      }
      const reader = res.stream.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      return {
        success: true,
        buffer: Buffer.concat(chunks),
        contentType: res.blob.contentType,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Blob read failed";
      return { success: false, error: errMsg };
    }
  }

  public async deleteFile(pathOrUrl: string): Promise<DeleteFileResult> {
    if (!pathOrUrl || typeof pathOrUrl !== "string" || pathOrUrl.trim().length === 0) {
      return { success: false, error: "Path or URL is required" };
    }

    if (pathOrUrl.startsWith(LOCAL_PREFIX)) {
      try {
        const diskPath = resolveSafeLocalPath(pathOrUrl.trim());
        await fs.unlink(diskPath);
        return { success: true, notFound: false };
      } catch (error) {
        if ((error as { code?: string })?.code === "ENOENT") {
          return { success: true, notFound: true };
        }
        const errMsg = error instanceof Error ? error.message : "Local delete failed";
        return { success: false, error: errMsg };
      }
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

