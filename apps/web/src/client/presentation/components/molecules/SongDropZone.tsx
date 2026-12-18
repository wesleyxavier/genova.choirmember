"use client";

import React, { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import type { AudioLabel, FileType } from "@/shared/domain/constants/choir.constants";
import { detectVoiceLabelFromPath } from "@/shared/domain/services/storage-path.service";
import { useI18n } from "@/client/i18n/use-i18n";

export interface ClassifiedUploadFile {
  file: File;
  type: FileType;
  label: "PDF" | AudioLabel;
}

export interface SongDropZoneProps {
  onFilesSelected: (files: ClassifiedUploadFile[]) => void;
  disabled?: boolean;
}

export function SongDropZone({ onFilesSelected, disabled = false }: SongDropZoneProps) {
  const { t } = useI18n();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function classifyAndEmit(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || disabled) return;
    const classified: ClassifiedUploadFile[] = Array.from(fileList).map((file) => {
      const detected = detectVoiceLabelFromPath(file.name);
      return {
        file,
        type: detected.type,
        label: detected.label,
      };
    });
    if (classified.length > 0) {
      onFilesSelected(classified);
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    classifyAndEmit(e.dataTransfer.files);
  }

  return (
    <div
      data-testid="song-dropzone"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={t.manage.dropZoneTitle}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`rounded-2xl border-dashed border-2 p-4 text-center transition-colors cursor-pointer ${
        isDragging
          ? "border-[#1F6B4A] bg-[#EAF4EE]"
          : "border-[#E5C99E] bg-[#F6F7F6] hover:bg-[#EEF0EF]"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <input
        ref={inputRef}
        data-testid="song-dropzone-input"
        type="file"
        multiple
        accept="application/pdf,audio/*"
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          classifyAndEmit(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="flex flex-col items-center gap-1.5">
        <UploadCloud className="w-6 h-6 text-[#1F6B4A]" />
        <p className="text-xs font-bold text-[#111827]">{t.manage.dropZoneTitle}</p>
        <p className="text-[11px] text-[#4B5563]">{t.manage.dropZoneHint}</p>
      </div>
    </div>
  );
}
