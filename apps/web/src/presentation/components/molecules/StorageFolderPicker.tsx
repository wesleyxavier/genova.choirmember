"use client";

import React, { useId, useState } from "react";
import { Folder, FolderOpen, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";
import { StorageFolderBrowserModal } from "./StorageFolderBrowserModal";

export interface StorageFolderPickerProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  folders: string[];
  loading?: boolean;
  onRefresh?: () => void;
  placeholder?: string;
  providerId?: string | null;
  providerName?: string | null;
}

export function StorageFolderPicker({
  id = "presentation-folder-input",
  label,
  value,
  onChange,
  folders,
  loading = false,
  onRefresh,
  placeholder,
  providerId = null,
  providerName = null,
}: StorageFolderPickerProps) {
  const { t } = useI18n();
  const listId = useId();
  const [browserOpen, setBrowserOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-bold text-[#111827]"
      >
        {label}
      </label>

      <div className="flex items-center gap-1.5">
        <input
          id={id}
          type="text"
          list={listId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? t.manage.presentationFolderPlaceholder}
          className="w-full rounded-xl border border-[#E5E7E6] bg-white px-3 py-2 text-sm text-[#111827]"
        />
        <button
          type="button"
          aria-label={t.manage.browseFolders}
          title={t.manage.browseFolders}
          onClick={() => setBrowserOpen(true)}
          disabled={!providerId}
          className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#E5E7E6] bg-white px-2.5 py-2 text-xs font-bold text-[#111827] hover:bg-[#EEF0EF] disabled:opacity-50"
        >
          <FolderOpen className="w-4 h-4" />
          <span className="hidden sm:inline">{t.manage.browseFolders}</span>
        </button>
        {onRefresh && (
          <button
            type="button"
            aria-label={t.manage.refreshFolders}
            onClick={onRefresh}
            disabled={loading}
            className="shrink-0 rounded-xl border border-[#E5E7E6] bg-white p-2 text-[#111827] hover:bg-[#EEF0EF] disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        )}
      </div>

      <datalist id={listId}>
        {folders.map((folder) => (
          <option key={folder} value={folder} />
        ))}
      </datalist>

      {folders.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {folders.map((folder) => {
            const selected = value === folder;
            return (
              <button
                key={folder}
                type="button"
                onClick={() => onChange(folder)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                  selected
                    ? "border-[#1F6B4A] bg-[#EAF4EE] text-[#1F6B4A]"
                    : "border-[#E5E7E6] bg-white text-[#111827] hover:bg-[#EEF0EF]"
                }`}
              >
                <Folder className="w-3 h-3 shrink-0" />
                <span>{folder}</span>
              </button>
            );
          })}
        </div>
      )}

      <StorageFolderBrowserModal
        open={browserOpen}
        providerId={providerId}
        providerName={providerName}
        initialPath={value}
        onClose={() => setBrowserOpen(false)}
        onSelect={(selected) => {
          onChange(selected);
          onRefresh?.();
        }}
      />
    </div>
  );
}
