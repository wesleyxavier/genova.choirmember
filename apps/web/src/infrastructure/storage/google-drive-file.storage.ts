import { apiFetch } from "../http/api-fetch";
import type { IFileStorage } from "@/domain/interfaces/ifile.storage";

export class GoogleDriveFileStorage implements IFileStorage {
  async put(storageKey: string, blob: Blob): Promise<void> {
    const formData = new FormData();
    formData.append("path", storageKey);
    formData.append("file", blob);

    const response = await apiFetch("/api/storage/google-drive/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      let errorMessage = `Failed to upload file to Google Drive (${response.status})`;
      try {
        const payload = (await response.json()) as { error?: string };
        errorMessage = payload.error || errorMessage;
      } catch {
        // Ignore JSON parse errors
      }
      throw new Error(errorMessage);
    }
  }

  async get(storageKey: string): Promise<Blob | null> {
    const url = `/api/storage/download?provider=google-drive&path=${encodeURIComponent(storageKey)}`;
    const response = await apiFetch(url);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Failed to download file from Google Drive (${response.status})`);
    }
    return response.blob();
  }

  async delete(_storageKey: string): Promise<void> {
    // Google Drive deletion is handled by trash retention policy on the backend
  }
}
