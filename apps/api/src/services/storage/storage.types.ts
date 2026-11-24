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

export interface StorageService {
  /**
   * Deletes a file from physical storage by its path or public/private URL.
   *
   * @param pathOrUrl - File path or URL to delete.
   * @returns Promise resolving to DeleteFileResult indicating success/404 or failure details.
   */
  deleteFile(pathOrUrl: string): Promise<DeleteFileResult>;

  /**
   * Indicates whether the storage provider has required credentials configured.
   */
  isConfigured(): boolean;
}

