"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { ChoirVoice } from "@/domain/entities/choir";
import { useI18n } from "@/i18n/use-i18n";
import {
  fetchChoir,
  getChoristerProfile,
  saveChoristerProfile,
} from "@/presentation/lib/api-client";
import { ScreenHeader } from "@/presentation/components/organisms/ScreenHeader";

export default function WelcomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("unknown");
  const [voices, setVoices] = useState<ChoirVoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const existing = getChoristerProfile();
    if (existing.name) setName(existing.name);
    if (existing.voiceId) setSelectedVoiceId(existing.voiceId);
    else if (existing.unknownVoice) setSelectedVoiceId("unknown");

    let active = true;
    fetchChoir()
      .then(({ choir }) => {
        if (!active) return;
        const activeVoices = (choir.voices ?? [])
          .filter((v) => v.active)
          .sort((a, b) => a.order - b.order);
        setVoices(activeVoices);
      })
      .catch(() => {
        if (!active) return;
        setVoices([
          { id: "v-s", name: "Soprano", abbr: "S", aliases: ["soprano"], order: 1, active: true },
          { id: "v-c", name: "Contralto", abbr: "C", aliases: ["contralto", "alto"], order: 2, active: true },
          { id: "v-t", name: "Tenor", abbr: "T", aliases: ["tenor"], order: 3, active: true },
          { id: "v-b", name: "Baixo", abbr: "B", aliases: ["baixo", "bass"], order: 4, active: true },
        ]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const chosenVoice = voices.find((v) => v.id === selectedVoiceId);
    saveChoristerProfile({
      name: name.trim() || undefined,
      voiceId: chosenVoice?.id,
      voiceName: chosenVoice?.name,
      unknownVoice: selectedVoiceId === "unknown",
      onboarded: true,
    });
    router.push("/");
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] flex flex-col">
      <ScreenHeader active="home" />

      <main className="mx-auto w-full max-w-[440px] flex-1 px-4 py-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 mt-2">
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#111827]">
            {t.welcome.title}
          </h1>
          <p className="text-[15px] leading-[1.5] text-[#5F6672]">
            {t.welcome.subtitle}
          </p>
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col gap-4">
          <label
            htmlFor="chorister-name-input"
            className="flex flex-col gap-1.5"
          >
            <span className="text-[13px] font-semibold text-[#111827]">
              {t.welcome.nameLabel}
            </span>
            <input
              id="chorister-name-input"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.welcome.namePlaceholder}
              data-testid="welcome-name-input"
              className="min-h-[44px] w-full rounded-[10px] border border-[#D1D5DB] bg-white px-3.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-2 focus:border-[#2F7D5B]"
            />
            <span className="text-xs text-[#5F6672]">Fica só neste aparelho</span>
          </label>

          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-[#111827]">
              {t.welcome.voiceLabel}
            </p>

            {loading ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="h-24 rounded-[16px] bg-[#EEF0EF] animate-pulse" />
                <div className="h-24 rounded-[16px] bg-[#EEF0EF] animate-pulse" />
                <div className="h-24 rounded-[16px] bg-[#EEF0EF] animate-pulse" />
                <div className="h-24 rounded-[16px] bg-[#EEF0EF] animate-pulse" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {voices.map((voice) => {
                    const selected = selectedVoiceId === voice.id;
                    return (
                      <button
                        key={voice.id}
                        type="button"
                        onClick={() => setSelectedVoiceId(voice.id)}
                        aria-pressed={selected}
                        data-testid={`voice-option-${voice.abbr.toLowerCase()}`}
                        className={`relative min-h-[96px] rounded-[16px] bg-white p-4 flex flex-col justify-between text-left transition-colors ${
                          selected
                            ? "border-2 border-[#2F7D5B]"
                            : "border border-[#E5E7E6] hover:border-[#D1D5DB]"
                        }`}
                      >
                        {selected && (
                          <span className="absolute top-2.5 right-2.5 w-[22px] h-[22px] rounded-full bg-[#2F7D5B] text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-[15px] ${
                            selected
                              ? "bg-[#2F7D5B] text-white"
                              : "bg-[#EAF4EE] text-[#1F6B4A]"
                          }`}
                        >
                          {voice.abbr}
                        </span>
                        <span
                          className={`text-base text-[#111827] ${
                            selected ? "font-bold" : "font-semibold"
                          }`}
                        >
                          {voice.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 text-center">
                  <button
                    type="button"
                    onClick={() => setSelectedVoiceId("unknown")}
                    aria-pressed={selectedVoiceId === "unknown"}
                    data-testid="voice-option-unknown"
                    className={`min-h-[44px] inline-flex items-center justify-center px-4 rounded-[10px] text-sm font-semibold text-[#1F6B4A] transition-colors ${
                      selectedVoiceId === "unknown"
                        ? "bg-[#EAF4EE] underline"
                        : "hover:underline"
                    }`}
                  >
                    {t.welcome.unknownVoice}
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="mt-auto pt-2 flex flex-col gap-2">
            <button
              type="submit"
              data-testid="welcome-submit"
              className="w-full min-h-[52px] rounded-[14px] bg-[#2F7D5B] hover:bg-[#1F6B4A] border border-[#2F7D5B] text-white text-base font-semibold flex items-center justify-center transition-colors"
            >
              {t.welcome.saveAndContinue}
            </button>
            <p className="text-center text-xs text-[#5F6672]">
              {t.welcome.skipForNow}
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
