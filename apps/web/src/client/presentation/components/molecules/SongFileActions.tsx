"use client";

import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import type { SongFile } from "@/shared/domain/entities/song-file";
import { useI18n } from "@/client/i18n/use-i18n";
import { ensureSongFileCached } from "@/client/presentation/lib/offline-files.client";
import {
  SongFileUnavailableError,
  UnauthorizedSessionError,
  fetchSongFileBlob,
  songFileUrl,
} from "@/client/presentation/lib/api-client";

const BUTTON_CLASS =
  "coral-pill-btn min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs";

/** Open, download and play actions for a file stored behind the BFF. */
export function SongFileActions({
  file,
  audience = "conductor",
}: {
  file: Pick<SongFile, "type" | "fileName" | "storageKey">;
  audience?: "conductor" | "chorister";
}) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);

  function messageFor(err: unknown): string {
    if (err instanceof SongFileUnavailableError) return t.library.fileUnavailable;
    if (err instanceof UnauthorizedSessionError) {
      return audience === "chorister" ? t.library.fileUnavailable : t.authPin.sessionExpiredWarning;
    }
    return t.library.fileLoadError;
  }

  async function withBlob(mode: "open" | "download") {
    setError(null);
    // Opened before the request so the browser still treats it as a user gesture.
    const tab = mode === "open" ? window.open("", "_blank") : null;
    try {
      const url = URL.createObjectURL(await fetchSongFileBlob(file.storageKey, audience));
      if (tab) {
        tab.location.href = url;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = file.fileName;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      tab?.close();
      setError(messageFor(err));
    }
  }

  async function explainPlaybackFailure() {
    try {
      await fetchSongFileBlob(file.storageKey, audience);
      setError(t.library.fileLoadError);
    } catch (err) {
      setError(messageFor(err));
    }
  }

  return (
    <div className="mt-1.5 space-y-1.5">
      {file.type === "audio" && (
        <audio
          controls
          preload="none"
          src={songFileUrl(file.storageKey)}
          aria-label={file.fileName}
          onPlay={() => {
            if (audience === "chorister") void ensureSongFileCached(file.storageKey);
          }}
          onError={() => void explainPlaybackFailure()}
          className="h-8 w-full max-w-xs"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {file.type === "pdf" && (
          <button type="button" className={BUTTON_CLASS} onClick={() => void withBlob("open")}>
            <ExternalLink className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
            <span>{t.library.openFile}</span>
          </button>
        )}
        <button type="button" className={BUTTON_CLASS} onClick={() => void withBlob("download")}>
          <Download className="w-3.5 h-3.5 text-[#1F6B4A]" aria-hidden="true" />
          <span>{t.library.downloadFile}</span>
        </button>
      </div>
      {error && (
        <p role="alert" data-testid="song-file-error" className="text-xs font-semibold text-[#B71C1C]">
          {error}
        </p>
      )}
    </div>
  );
}
