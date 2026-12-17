"use client";

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  HardDrive,
  KeyRound,
  Plus,
  Trash2,
  Volume2,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  setActiveStorageProvider,
  useStorageProviders,
} from "@/application/hooks/use-storage-providers";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { Choir, ChoirVoice, Song } from "@/domain/entities/choir";
import type { ClientStorageProvider } from "@/domain/services/storage-configurator.service";
import type { Locale } from "@/i18n/types";
import { useI18n } from "@/i18n/use-i18n";
import {
  UnauthorizedSessionError,
  fetchChoir,
  fetchSongs,
  updateChoirProfile,
} from "@/presentation/lib/api-client";
import { FeedbackBanner } from "../molecules/FeedbackBanner";
import {
  ListErrorState,
  ListSkeleton,
} from "../molecules/ListStateView";
import { StorageProviderSelector } from "../molecules/StorageProviderSelector";
import { ScreenHeader } from "./ScreenHeader";

const KNOWN_PROVIDERS: ClientStorageProvider[] = [
  { id: "google-drive", name: "Google Drive", configured: false },
  { id: "dropbox", name: "Dropbox", configured: false },
];

const FIXED_CATEGORIES = ["Todos", "Playback", "Partitura", "Letra"];

export function SettingsScreen() {
  const { t, locale, setLocale } = useI18n();
  const [role, toggleRole] = useUserRole();
  const storage = useStorageProviders();

  const [choir, setChoir] = useState<Choir | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [choirName, setChoirName] = useState("");
  const [regenteName, setRegenteName] = useState("");
  const [voices, setVoices] = useState<ChoirVoice[]>([]);
  const [newVoiceName, setNewVoiceName] = useState("");
  const [newVoiceAbbr, setNewVoiceAbbr] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [choirRes, songsRes] = await Promise.all([
        fetchChoir(),
        fetchSongs({ includeTrash: true }).catch(() => ({ songs: [] as Song[] })),
      ]);
      setChoir(choirRes.choir);
      setChoirName(choirRes.choir.name);
      setRegenteName(choirRes.choir.regenteName ?? "");
      setVoices(
        [...(choirRes.choir.voices ?? [])].sort((a, b) => a.order - b.order)
      );
      setSongs(songsRes.songs);
    } catch {
      setError(t.states.errorDescription);
    } finally {
      setLoading(false);
    }
  }, [t.states.errorDescription]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setActiveStorageProvider(storage.selectedProviderId);
  }, [storage.selectedProviderId]);

  const providerCards = useMemo(() => {
    const byId = new Map<string, ClientStorageProvider>();
    for (const fallback of KNOWN_PROVIDERS) byId.set(fallback.id, fallback);
    for (const provider of storage.allProviders) byId.set(provider.id, provider);
    return Array.from(byId.values());
  }, [storage.allProviders]);

  function handleSelectProvider(providerId: string) {
    storage.setSelectedProviderId(providerId);
    setActiveStorageProvider(providerId);
    setFeedback({ type: "success", message: t.settings.activeProviderSaved });
  }

  async function saveChoirAndVoices(nextVoices: ChoirVoice[] = voices) {
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateChoirProfile({
        choirId: choir?.id,
        name: choirName.trim() || choir?.name,
        regenteName: regenteName.trim(),
        voices: nextVoices,
      });
      setChoir(updated);
      setVoices([...(updated.voices ?? [])].sort((a, b) => a.order - b.order));
      setFeedback({ type: "success", message: t.settingsV3.choirSaved });
    } catch (err) {
      if (err instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.manage.feedbackError });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVoice(e: React.FormEvent) {
    e.preventDefault();
    const vName = newVoiceName.trim();
    const vAbbr = newVoiceAbbr.trim().toUpperCase();
    if (!vName || !vAbbr) return;

    const duplicate = voices.some(
      (v) =>
        v.name.toLowerCase() === vName.toLowerCase() ||
        v.abbr.toLowerCase() === vAbbr.toLowerCase()
    );
    if (duplicate) {
      setFeedback({ type: "error", message: t.settingsV3.voiceDuplicateError });
      return;
    }

    const nextVoice: ChoirVoice = {
      id: `v-${Date.now()}`,
      name: vName,
      abbr: vAbbr,
      aliases: [vName.toLowerCase(), vAbbr.toLowerCase()],
      order: voices.length + 1,
      active: true,
    };
    const nextList = [...voices, nextVoice];
    setNewVoiceName("");
    setNewVoiceAbbr("");
    await saveChoirAndVoices(nextList);
  }

  async function handleMoveVoice(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= voices.length) return;
    const copy = [...voices];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    const reordered = copy.map((v, i) => ({ ...v, order: i + 1 }));
    await saveChoirAndVoices(reordered);
  }

  async function handleToggleVoice(voiceId: string) {
    const nextList = voices.map((v) =>
      v.id === voiceId ? { ...v, active: !v.active } : v
    );
    await saveChoirAndVoices(nextList);
  }

  async function handleDeleteVoice(voice: ChoirVoice) {
    const hasFiles = songs.some((song) =>
      (song.files ?? []).some(
        (f) =>
          f.voiceId === voice.id ||
          f.label.toLowerCase() === voice.name.toLowerCase() ||
          f.label.toLowerCase() === voice.abbr.toLowerCase()
      )
    );
    if (hasFiles) {
      setFeedback({ type: "error", message: t.settingsV3.voiceInUseError });
      return;
    }
    const nextList = voices
      .filter((v) => v.id !== voice.id)
      .map((v, idx) => ({ ...v, order: idx + 1 }));
    await saveChoirAndVoices(nextList);
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-12">
      <ScreenHeader active="settings" role={role} onToggleRole={toggleRole} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">{t.settings.title}</h1>
          <p className="text-sm text-[#4B5563] mt-1">{t.settings.subtitle}</p>
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        {loading && <ListSkeleton count={4} />}

        {!loading && error && (
          <ListErrorState message={error} onRetry={() => void loadAll()} />
        )}

        {!loading && !error && (
          <>
            <section className="coral-card p-5 space-y-4">
              <h2 className="text-base font-bold text-[#111827]">
                {t.settingsV3.choirSectionTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="settings-choir-name"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.settingsV3.choirNameLabel}
                  </label>
                  <input
                    id="settings-choir-name"
                    type="text"
                    value={choirName}
                    onChange={(e) => setChoirName(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="settings-regente-name"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.settingsV3.regenteNameLabel}
                  </label>
                  <input
                    id="settings-regente-name"
                    type="text"
                    value={regenteName}
                    onChange={(e) => setRegenteName(e.target.value)}
                    placeholder={t.settingsV3.regenteNamePlaceholder}
                    data-testid="settings-regente-name"
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3.5 py-2 text-sm text-[#111827]"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveChoirAndVoices(voices)}
                className="coral-btn-primary px-5 py-2.5 text-sm"
              >
                {t.settingsV3.saveChoir}
              </button>
            </section>

            <section className="coral-card p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#111827]">
                  {t.settingsV3.voicesSectionTitle}
                </h2>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  {t.settingsV3.voicesSectionDesc}
                </p>
              </div>

              <ul className="divide-y divide-[#E5E7E6]" data-testid="voices-list">
                {voices.map((voice, idx) => (
                  <li
                    key={voice.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EAF4EE] text-[#1F6B4A] text-xs font-bold">
                        {voice.abbr}
                      </span>
                      <span
                        className={`text-sm font-semibold ${
                          voice.active
                            ? "text-[#111827]"
                            : "text-[#4B5563] line-through"
                        }`}
                      >
                        {voice.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`${t.presentations.reorderUp} ${voice.name}`}
                        disabled={idx === 0 || saving}
                        onClick={() => void handleMoveVoice(idx, -1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF] disabled:opacity-40"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.presentations.reorderDown} ${voice.name}`}
                        disabled={idx === voices.length - 1 || saving}
                        onClick={() => void handleMoveVoice(idx, 1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#EEF0EF] disabled:opacity-40"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleVoice(voice.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-[#E5E7E6] text-xs font-bold text-[#111827] hover:bg-[#EEF0EF]"
                      >
                        {voice.active ? "Ativo" : "Inativo"}
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.common.delete} ${voice.name}`}
                        onClick={() => void handleDeleteVoice(voice)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#B71C1C] hover:bg-[#FDECEA]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <form
                onSubmit={handleAddVoice}
                className="flex flex-wrap items-end gap-2 pt-2 border-t border-[#E5E7E6]"
              >
                <div className="flex-1 min-w-[160px] space-y-1">
                  <label
                    htmlFor="new-voice-name"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.settingsV3.voiceNameLabel}
                  </label>
                  <input
                    id="new-voice-name"
                    type="text"
                    value={newVoiceName}
                    onChange={(e) => setNewVoiceName(e.target.value)}
                    placeholder="Ex.: Barítono"
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="w-28 space-y-1">
                  <label
                    htmlFor="new-voice-abbr"
                    className="text-xs font-bold text-[#4B5563]"
                  >
                    {t.settingsV3.voiceAbbrLabel}
                  </label>
                  <input
                    id="new-voice-abbr"
                    type="text"
                    maxLength={4}
                    value={newVoiceAbbr}
                    onChange={(e) => setNewVoiceAbbr(e.target.value)}
                    placeholder="Bar"
                    className="min-h-[44px] w-full rounded-xl border border-[#E5E7E6] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="coral-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{t.settingsV3.addVoice}</span>
                </button>
              </form>

              <div className="pt-2">
                <p className="text-xs font-semibold text-[#4B5563] mb-1.5">
                  {t.settingsV3.fixedCategoriesTitle}
                </p>
                <div className="flex flex-wrap gap-2">
                  {FIXED_CATEGORIES.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full bg-[#EEF0EF] px-3 py-1 text-xs font-semibold text-[#4B5563]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="coral-card p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-[#EAF4EE] flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#111827]">
                    {t.settings.storageSectionTitle}
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    {t.settings.storageSectionDescription}
                  </p>
                </div>
              </div>

              {storage.loading ? (
                <div className="h-16 rounded-xl bg-[#EEF0EF] animate-pulse" />
              ) : (
                <StorageProviderSelector
                  providers={storage.providers}
                  selectedProviderId={storage.selectedProviderId}
                  showSelector={storage.showSelector}
                  onSelect={handleSelectProvider}
                />
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {providerCards.map((provider) => {
                  const isActive =
                    provider.configured &&
                    storage.selectedProviderId === provider.id;

                  return (
                    <div
                      key={provider.id}
                      data-testid={`provider-card-${provider.id}`}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
                        isActive
                          ? "border-[#1F6B4A] bg-[#EAF4EE]/30"
                          : "border-[#E5E7E6] bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Cloud
                          className="w-5 h-5 text-[#1F6B4A] shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#111827] truncate">
                            {provider.name}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            {provider.configured ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-2.5 py-0.5 text-[11px] font-bold text-[#1F6B4A]">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                {t.settings.configuredStatus}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF0EF] px-2.5 py-0.5 text-[11px] font-bold text-[#4B5563]">
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                                {t.settings.notConfiguredStatus}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {provider.configured && !isActive && (
                        <button
                          type="button"
                          onClick={() => handleSelectProvider(provider.id)}
                          className="min-h-[44px] shrink-0 rounded-full bg-[#1F6B4A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2F7D5B]"
                        >
                          {t.settings.activateProvider}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <section className="coral-card p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#111827]">
                    {t.settingsV3.pinSectionTitle}
                  </h2>
                </div>
                <p className="text-xs text-[#4B5563]">{t.settingsV3.pinSectionDesc}</p>
              </section>

              <section className="coral-card p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#1F6B4A]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#111827]">
                    {t.settingsV3.audioQualityTitle}
                  </h2>
                </div>
                <p className="text-xs text-[#4B5563]">
                  {t.settingsV3.audioQualityDesc}
                </p>
              </section>
            </div>

            <section className="coral-card p-5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-[#111827]">
                {t.navV3.language}
              </span>
              <div className="flex items-center gap-2">
                {(["pt-BR", "en-US", "es-ES"] as Locale[]).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocale(loc)}
                    className={`min-h-[44px] rounded-xl px-4 text-xs font-bold ${
                      locale === loc
                        ? "bg-[#1F6B4A] text-white"
                        : "border border-[#E5E7E6] bg-white text-[#111827]"
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
