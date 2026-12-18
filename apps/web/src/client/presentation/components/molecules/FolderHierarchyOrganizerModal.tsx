"use client";

import { FolderPlus, GripVertical, Music, X } from "lucide-react";
import { useState } from "react";
import {
  buildStandardizedTrackFileName,
  validateStandardHierarchy,
  type StandardHierarchyMode,
  type StandardHierarchyTree,
  type StandardPdfItem,
  type StandardSongFolder,
} from "@/shared/domain/services/folder-hierarchy-parser.service";
import { toSnakeFolderName } from "@/shared/domain/services/storage-path.service";
import { useI18n } from "@/client/i18n/use-i18n";

export interface FolderHierarchyOrganizerModalProps {
  initialTree: StandardHierarchyTree;
  importing?: boolean;
  onConfirm: (tree: StandardHierarchyTree) => Promise<void> | void;
  onClose: () => void;
}

type DragPayload =
  | { kind: "track"; trackId: string; fromSongId: string }
  | { kind: "pdf"; pdfId: string; fromBucket: "lyrics" | "sheet" };

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx === -1 ? "mp3" : fileName.slice(idx + 1).toLowerCase();
}

export function FolderHierarchyOrganizerModal({
  initialTree,
  importing = false,
  onConfirm,
  onClose,
}: FolderHierarchyOrganizerModalProps) {
  const { t } = useI18n();
  const [tree, setTree] = useState<StandardHierarchyTree>(initialTree);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);

  const validation = validateStandardHierarchy(tree);
  const missingThemePdfs =
    tree.mode === "theme" &&
    tree.lyricsPdfs.length === 0 &&
    tree.sheetPdfs.length === 0;

  function handleModeChange(mode: StandardHierarchyMode) {
    setTree((prev) => ({ ...prev, mode }));
  }

  function handleRootFolderChange(rootFolderName: string) {
    setTree((prev) => ({ ...prev, rootFolderName }));
  }

  function handlePdfNameChange(
    bucket: "lyrics" | "sheet",
    pdfId: string,
    fileName: string
  ) {
    setTree((prev) => ({
      ...prev,
      lyricsPdfs:
        bucket === "lyrics"
          ? prev.lyricsPdfs.map((item) =>
              item.id === pdfId ? { ...item, fileName } : item
            )
          : prev.lyricsPdfs,
      sheetPdfs:
        bucket === "sheet"
          ? prev.sheetPdfs.map((item) =>
              item.id === pdfId ? { ...item, fileName } : item
            )
          : prev.sheetPdfs,
    }));
  }

  function handleSongPdfNameChange(
    songId: string,
    pdfId: string,
    fileName: string
  ) {
    setTree((prev) => ({
      ...prev,
      songs: prev.songs.map((song) =>
        song.id === songId
          ? {
              ...song,
              pdfs: (song.pdfs ?? []).map((pdf) =>
                pdf.id === pdfId ? { ...pdf, fileName } : pdf
              ),
            }
          : song
      ),
    }));
  }

  function handleSongTitleChange(songId: string, title: string) {
    const folderName = toSnakeFolderName(title) || "untitled";
    setTree((prev) => ({
      ...prev,
      songs: prev.songs.map((song) => {
        if (song.id !== songId) return song;
        return {
          ...song,
          title,
          folderName,
          tracks: song.tracks.map((track) => ({
            ...track,
            standardizedFileName: buildStandardizedTrackFileName(
              track.label,
              title,
              getFileExtension(track.standardizedFileName)
            ),
          })),
        };
      }),
    }));
  }

  function handleAddSongFolder() {
    const index = tree.songs.length + 1;
    const defaultTitle = `${t.folderImport.newSongDefaultTitle} ${index}`;
    const newFolder: StandardSongFolder = {
      id: `song-custom-${Date.now()}-${index}`,
      title: defaultTitle,
      folderName: toSnakeFolderName(defaultTitle) || `song_${index}`,
      tracks: [],
      pdfs: [],
    };
    setTree((prev) => ({
      ...prev,
      songs: [...prev.songs, newFolder],
    }));
  }

  function readDragPayload(e: React.DragEvent): DragPayload | null {
    const raw = e.dataTransfer?.getData("application/json");
    if (raw) {
      try {
        return JSON.parse(raw) as DragPayload;
      } catch {
        return dragPayload;
      }
    }
    return dragPayload;
  }

  function handleDropPdf(
    e: React.DragEvent,
    targetBucket: "lyrics" | "sheet"
  ) {
    e.preventDefault();
    const payload = readDragPayload(e);
    setDragPayload(null);
    if (!payload || payload.kind !== "pdf" || payload.fromBucket === targetBucket) {
      return;
    }

    setTree((prev) => {
      const sourceList =
        payload.fromBucket === "lyrics" ? prev.lyricsPdfs : prev.sheetPdfs;
      const movedPdf = sourceList.find((item) => item.id === payload.pdfId);
      if (!movedPdf) return prev;

      const nextLyrics =
        payload.fromBucket === "lyrics"
          ? prev.lyricsPdfs.filter((item) => item.id !== payload.pdfId)
          : [...prev.lyricsPdfs, movedPdf];
      const nextSheets =
        payload.fromBucket === "sheet"
          ? prev.sheetPdfs.filter((item) => item.id !== payload.pdfId)
          : [...prev.sheetPdfs, movedPdf];

      return {
        ...prev,
        lyricsPdfs: nextLyrics,
        sheetPdfs: nextSheets,
      };
    });
  }

  function handleDropTrack(e: React.DragEvent, targetSongId: string) {
    e.preventDefault();
    const payload = readDragPayload(e);
    setDragPayload(null);
    if (!payload || payload.kind !== "track" || payload.fromSongId === targetSongId) {
      return;
    }

    setTree((prev) => {
      const sourceSong = prev.songs.find((s) => s.id === payload.fromSongId);
      const targetSong = prev.songs.find((s) => s.id === targetSongId);
      if (!sourceSong || !targetSong) return prev;

      const movedTrack = sourceSong.tracks.find((tr) => tr.id === payload.trackId);
      if (!movedTrack) return prev;

      const updatedTrack = {
        ...movedTrack,
        standardizedFileName: buildStandardizedTrackFileName(
          movedTrack.label,
          targetSong.title,
          getFileExtension(movedTrack.standardizedFileName)
        ),
      };

      return {
        ...prev,
        songs: prev.songs.map((song) => {
          if (song.id === payload.fromSongId) {
            return {
              ...song,
              tracks: song.tracks.filter((tr) => tr.id !== payload.trackId),
            };
          }
          if (song.id === targetSongId) {
            return {
              ...song,
              tracks: [...song.tracks, updatedTrack],
            };
          }
          return song;
        }),
      };
    });
  }

  function renderPdfList(
    pdfs: StandardPdfItem[],
    bucket: "lyrics" | "sheet"
  ) {
    if (pdfs.length === 0) {
      return (
        <p className="text-xs text-[#4B5563] italic">
          {t.folderImport.emptyPdfSection}
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {pdfs.map((pdf) => (
          <div
            key={pdf.id}
            draggable
            data-testid={`pdf-item-${pdf.id}`}
            onDragStart={(e) => {
              const payload: DragPayload = {
                kind: "pdf",
                pdfId: pdf.id,
                fromBucket: bucket,
              };
              setDragPayload(payload);
              e.dataTransfer?.setData("application/json", JSON.stringify(payload));
            }}
            className="flex items-center gap-2 bg-[#FFFFFF] border border-[#E5E7E6] rounded-xl px-2.5 py-1.5 cursor-grab"
          >
            <GripVertical className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
            <input
              type="text"
              value={pdf.fileName}
              onChange={(e) =>
                handlePdfNameChange(bucket, pdf.id, e.target.value)
              }
              aria-label={pdf.fileName}
              className="flex-1 bg-transparent text-xs font-medium text-[#111827] focus:outline-none"
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-organizer-title"
    >
      <div className="coral-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="folder-organizer-title"
              className="font-bold text-lg text-[#111827]"
            >
              {t.folderImport.modalTitle}
            </h2>
            <p className="text-xs text-[#4B5563] mt-0.5">
              {t.folderImport.dragHint}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-full hover:bg-[#EAF4EE] text-[#111827]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#111827] block">
              {t.folderImport.modeLabel}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleModeChange("theme")}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  tree.mode === "theme"
                    ? "bg-[#1F6B4A] text-white"
                    : "bg-[#EEF0EF] text-[#111827]"
                }`}
              >
                {t.folderImport.modeTheme}
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("standalone")}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  tree.mode === "standalone"
                    ? "bg-[#1F6B4A] text-white"
                    : "bg-[#EEF0EF] text-[#111827]"
                }`}
              >
                {t.folderImport.modeStandalone}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="root-folder-name-input"
              className="text-xs font-bold text-[#111827] block mb-1"
            >
              {t.folderImport.rootFolderLabel}
            </label>
            <input
              id="root-folder-name-input"
              type="text"
              value={tree.rootFolderName}
              onChange={(e) => handleRootFolderChange(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7E6] bg-[#FFFFFF] px-3 py-2 text-sm text-[#111827]"
            />
          </div>
        </div>

        {missingThemePdfs && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 text-xs font-bold"
          >
            {t.folderImport.themeRequiresPdfError}
          </div>
        )}

        {!missingThemePdfs && !validation.valid && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 text-xs font-bold"
          >
            {validation.errors.join(" ")}
          </div>
        )}

        {tree.mode === "theme" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section
              data-testid="dropzone-lyrics"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropPdf(e, "lyrics")}
              className="rounded-2xl border border-dashed border-[#D1D5DB] bg-[#F6F7F6] p-3.5 space-y-2.5"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#1F6B4A]">
                {t.folderImport.lyricsSectionTitle}
              </h3>
              {renderPdfList(tree.lyricsPdfs, "lyrics")}
            </section>

            <section
              data-testid="dropzone-sheets"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropPdf(e, "sheet")}
              className="rounded-2xl border border-dashed border-[#D1D5DB] bg-[#F6F7F6] p-3.5 space-y-2.5"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#1F6B4A]">
                {t.folderImport.sheetsSectionTitle}
              </h3>
              {renderPdfList(tree.sheetPdfs, "sheet")}
            </section>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[#111827]">
              {t.folderImport.songFoldersTitle} ({tree.songs.length})
            </h3>
            <button
              type="button"
              onClick={handleAddSongFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EAF4EE] text-[#1F6B4A] hover:bg-[#DCEEE3] text-xs font-bold transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              {t.folderImport.newSongFolderButton}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tree.songs.map((song) => (
              <div
                key={song.id}
                data-testid={`song-folder-${song.id}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDropTrack(e, song.id)}
                className="rounded-2xl border border-[#E5E7E6] bg-[#FFFFFF] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-[#1F6B4A] shrink-0" />
                  <input
                    type="text"
                    value={song.title}
                    onChange={(e) => handleSongTitleChange(song.id, e.target.value)}
                    aria-label={`${t.folderImport.songTitleLabel}: ${song.title}`}
                    className="flex-1 rounded-lg border border-[#E5E7E6] bg-[#F6F7F6] px-2.5 py-1 text-sm font-bold text-[#111827]"
                  />
                </div>
                <p className="text-[11px] text-[#4B5563]">
                  {song.folderName}/
                </p>

                {tree.mode === "standalone" && (song.pdfs?.length ?? 0) > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#4B5563]">
                      {t.folderImport.songPdfsLabel}
                    </p>
                    {(song.pdfs ?? []).map((pdf) => (
                      <input
                        key={pdf.id}
                        type="text"
                        value={pdf.fileName}
                        onChange={(e) =>
                          handleSongPdfNameChange(song.id, pdf.id, e.target.value)
                        }
                        aria-label={pdf.fileName}
                        className="w-full rounded-lg border border-[#E5E7E6] bg-[#F6F7F6] px-2.5 py-1 text-xs text-[#111827]"
                      />
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#4B5563]">
                    {t.folderImport.tracksLabel}
                  </p>
                  {song.tracks.length === 0 ? (
                    <p className="text-xs text-[#4B5563] italic border border-dashed border-[#E5E7E6] rounded-xl px-3 py-2">
                      {t.folderImport.emptyTracks}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {song.tracks.map((track) => (
                        <div
                          key={track.id}
                          draggable
                          data-testid={`track-item-${track.id}`}
                          onDragStart={(e) => {
                            const payload: DragPayload = {
                              kind: "track",
                              trackId: track.id,
                              fromSongId: song.id,
                            };
                            setDragPayload(payload);
                            e.dataTransfer?.setData(
                              "application/json",
                              JSON.stringify(payload)
                            );
                          }}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7E6] bg-[#F6F7F6] px-2.5 py-1.5 cursor-grab"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                            <span className="text-xs font-medium text-[#111827] truncate">
                              {track.standardizedFileName}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#1F6B4A] shrink-0">
                            {t.audioLabels[track.label] ?? track.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7E6]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#EEF0EF] text-[#111827] text-xs font-bold"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={!validation.valid || importing}
            onClick={() => void onConfirm(tree)}
            className="px-5 py-2 rounded-full bg-[#1F6B4A] text-white text-xs font-bold disabled:opacity-50"
          >
            {importing
              ? t.folderImport.importing
              : t.folderImport.confirmImport}
          </button>
        </div>
      </div>
    </div>
  );
}
