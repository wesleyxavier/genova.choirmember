import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import type { SongFile } from "@/domain/entities/song-file";
import { useI18n } from "@/i18n/use-i18n";
import { ensureSongFileCached } from "@/presentation/lib/offline-files.client";
import {
  SongFileUnavailableError,
  UnauthorizedSessionError,
  fetchSongFileBlob,
  fetchSongFileDownloadUrl,
} from "@/presentation/lib/api-client";

const BUTTON_CLASS =
  "coral-pill-btn min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs";

/** Open, download, stream (via signed Blob URL) and optional delete actions for a song file. */
export function SongFileActions({
  file,
  audience = "conductor",
  onDelete,
}: {
  file: Pick<SongFile, "id" | "type" | "fileName" | "storageKey">;
  audience?: "conductor" | "chorister";
  onDelete?: () => void;
}) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const retriedRef = useRef(false);

  useEffect(() => {
    retriedRef.current = false;
    setAudioSrc(null);
    if (file.type !== "audio") return;
    let cancelled = false;
    void fetchSongFileDownloadUrl(file.storageKey, audience)
      .then((url) => {
        if (!cancelled) setAudioSrc(url);
      })
      .catch(() => {
        // Error surfaced cleanly when user hits play or via explicit action.
      });
    return () => {
      cancelled = true;
    };
  }, [file.type, file.storageKey, audience]);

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

  async function handleAudioError() {
    if (!retriedRef.current) {
      retriedRef.current = true;
      try {
        const refreshed = await fetchSongFileDownloadUrl(file.storageKey, audience, true);
        setAudioSrc(refreshed);
        return;
      } catch (err) {
        setError(messageFor(err));
        return;
      }
    }
    setError(t.library.fileLoadError);
  }

  return (
    <div className="mt-1.5 space-y-1.5">
      {file.type === "audio" && (
        <audio
          controls
          preload="none"
          src={audioSrc ?? undefined}
          aria-label={file.fileName}
          onPlay={() => {
            if (audience === "chorister") void ensureSongFileCached(file.storageKey);
          }}
          onError={() => {
            if (audioSrc) void handleAudioError();
          }}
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
        {onDelete && (
          <button
            type="button"
            className={`${BUTTON_CLASS} text-[#B71C1C]`}
            onClick={onDelete}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.library.deleteFile}</span>
          </button>
        )}
      </div>
      {error && (
        <p role="alert" data-testid="song-file-error" className="text-xs font-semibold text-[#B71C1C]">
          {error}
        </p>
      )}
    </div>
  );
}
