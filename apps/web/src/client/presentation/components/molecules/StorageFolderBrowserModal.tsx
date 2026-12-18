"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Folder,
  FolderPlus,
  Loader2,
  X,
} from "lucide-react";
import { useStorageFolders } from "@/client/application/hooks/use-storage-folders";
import { useI18n } from "@/client/i18n/use-i18n";

export interface StorageFolderBrowserModalProps {
  open: boolean;
  providerId: string | null;
  providerName?: string | null;
  initialPath?: string;
  onClose: () => void;
  onSelect: (path: string) => void;
}

export function StorageFolderBrowserModal({
  open,
  providerId,
  providerName,
  initialPath = "",
  onClose,
  onSelect,
}: StorageFolderBrowserModalProps) {
  const { t } = useI18n();
  const [currentPath, setCurrentPath] = useState(
    initialPath.replace(/^\/+|\/+$/g, "").trim()
  );
  const [newFolderName, setNewFolderName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentPath(initialPath.replace(/^\/+|\/+$/g, "").trim());
      setNewFolderName("");
    }
  }, [open, initialPath]);

  const { folders, loading, error, createFolder } = useStorageFolders(
    open ? providerId : null,
    currentPath
  );

  if (!open) return null;

  const segments = currentPath ? currentPath.split("/").filter(Boolean) : [];

  const handleBack = () => {
    if (segments.length <= 1) {
      setCurrentPath("");
    } else {
      setCurrentPath(segments.slice(0, -1).join("/"));
    }
  };

  const handleCreateFolder = async () => {
    const cleanName = newFolderName.replace(/^\/+|\/+$/g, "").trim();
    if (!cleanName || creating) return;

    setCreating(true);
    const targetPath = currentPath ? `${currentPath}/${cleanName}` : cleanName;
    const result = await createFolder(targetPath);
    setCreating(false);

    if (result.ok) {
      setNewFolderName("");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.manage.folderBrowserTitle}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div className="coral-card w-full max-w-md rounded-2xl border border-[#E5E7E6] bg-[#F6F7F6] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5E7E6] px-4 py-3">
          <div>
            <h4 className="font-serif-hero text-base font-bold text-[#111827]">
              {t.manage.folderBrowserTitle}
            </h4>
            {providerName && (
              <p className="text-xs font-medium text-[#4B5563]">
                {providerName}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#111827] hover:bg-[#EEF0EF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-[#E5E7E6] bg-[#EEF0EF] px-4 py-2 text-xs">
          <button
            type="button"
            onClick={handleBack}
            disabled={segments.length === 0 || loading}
            aria-label={t.manage.folderBack}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7E6] bg-white px-2 py-1 font-bold text-[#111827] hover:bg-[#EEF0EF] disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.manage.folderBack}</span>
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1 text-[#111827]"
          >
            <button
              type="button"
              onClick={() => setCurrentPath("")}
              className={`font-bold hover:underline ${
                segments.length === 0 ? "text-[#1F6B4A]" : ""
              }`}
            >
              {t.manage.folderRoot}
            </button>
            {segments.map((segment, index) => {
              const segmentPath = segments.slice(0, index + 1).join("/");
              const isLast = index === segments.length - 1;
              return (
                <React.Fragment key={segmentPath}>
                  <ChevronRight className="w-3 h-3 text-[#5F6672]" />
                  <button
                    type="button"
                    onClick={() => setCurrentPath(segmentPath)}
                    className={`font-bold hover:underline ${
                      isLast ? "text-[#1F6B4A]" : ""
                    }`}
                  >
                    {segment}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        <div className="p-4 space-y-3">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto rounded-xl border border-[#E5E7E6] bg-white divide-y divide-[#EEF0EF]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs font-medium text-[#4B5563]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.common.loading}</span>
              </div>
            ) : folders.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#4B5563]">
                {t.manage.folderEmpty}
              </div>
            ) : (
              folders.map((folderPath) => {
                const displayName =
                  folderPath.split("/").filter(Boolean).pop() ?? folderPath;
                return (
                  <div
                    key={folderPath}
                    className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#F6F7F6]"
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentPath(folderPath)}
                      className="flex flex-1 items-center gap-2 text-left text-sm font-medium text-[#111827] hover:text-[#1F6B4A]"
                    >
                      <Folder className="w-4 h-4 shrink-0 text-[#B68938]" />
                      <span className="truncate">{displayName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(folderPath);
                        onClose();
                      }}
                      className="shrink-0 rounded-full border border-[#1F6B4A] bg-[#EAF4EE] px-2.5 py-1 text-[11px] font-bold text-[#1F6B4A] hover:bg-[#DCEEE3]"
                    >
                      {t.manage.folderSelect}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCreateFolder();
                }
              }}
              placeholder={t.manage.newFolderPlaceholder}
              aria-label={t.manage.newFolderPlaceholder}
              className="w-full rounded-xl border border-[#E5E7E6] bg-white px-3 py-2 text-sm text-[#111827]"
            />
            <button
              type="button"
              onClick={() => void handleCreateFolder()}
              disabled={!newFolderName.trim() || creating}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#1F6B4A] px-3 py-2 text-xs font-bold text-white hover:bg-[#14502F] disabled:opacity-50"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{t.manage.createFolder}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E7E6] bg-[#EEF0EF] px-4 py-3">
          {currentPath && (
            <button
              type="button"
              onClick={() => {
                onSelect(currentPath);
                onClose();
              }}
              className="rounded-full bg-[#1F6B4A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#14502F]"
            >
              {t.manage.folderSelectCurrent}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#E5E7E6] bg-white px-3.5 py-1.5 text-xs font-bold text-[#111827] hover:bg-[#EEF0EF]"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
