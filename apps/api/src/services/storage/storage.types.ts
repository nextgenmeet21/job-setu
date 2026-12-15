/**
 * Storage service abstraction contract for JOB SETU.
 */

/**
 * Result returned upon file deletion attempt.
 */
export interface DeleteFileResult {
  success: boolean;
  notFound?: boolean;
  error?: string;
}

export interface UploadPrivateFileInput {
  pathname: string;
  buffer: Buffer;
  contentType: string;
}

export interface UploadPrivateFileResult {
  success: boolean;
  path?: string;
  error?: string;
}

export interface ReadPrivateFileResult {
  success: boolean;
  buffer?: Buffer;
  contentType?: string;
  error?: string;
}

export interface StorageService {
  /**
   * Deletes a file from physical storage by its path or public/private URL.
   *
   * @param pathOrUrl - File path or URL to delete.
   * @returns Promise resolving to DeleteFileResult indicating success/404 or failure details.
   */
  deleteFile(pathOrUrl: string): Promise<DeleteFileResult>;

  /**
   * Uploads a private file (e.g. candidate resume) to storage.
   */
  uploadPrivateFile?(input: UploadPrivateFileInput): Promise<UploadPrivateFileResult>;

  /**
   * Reads a previously uploaded private file by its stored path/URL.
   */
  readPrivateFile?(pathOrUrl: string): Promise<ReadPrivateFileResult>;

  /**
   * Indicates whether the storage provider has required credentials configured.
   */
  isConfigured(): boolean;
}

