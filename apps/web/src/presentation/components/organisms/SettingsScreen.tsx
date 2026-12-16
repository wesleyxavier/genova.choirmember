"use client";

import { CheckCircle2, Cloud, HardDrive, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  setActiveStorageProvider,
  useStorageProviders,
} from "@/application/hooks/use-storage-providers";
import { useUserRole } from "@/application/hooks/use-user-role";
import type { ClientStorageProvider } from "@/domain/services/storage-configurator.service";
import { useI18n } from "@/i18n/use-i18n";
import { EmptyState } from "../molecules/EmptyState";
import { FeedbackBanner } from "../molecules/FeedbackBanner";
import { StorageProviderSelector } from "../molecules/StorageProviderSelector";
import { BottomNav } from "./BottomNav";
import { ScreenHeader } from "./ScreenHeader";

const KNOWN_PROVIDERS: ClientStorageProvider[] = [
  { id: "dropbox", name: "Dropbox", configured: false },
  { id: "google-drive", name: "Google Drive", configured: false },
];

export function SettingsScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const storage = useStorageProviders();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    setActiveStorageProvider(storage.selectedProviderId);
  }, [storage.selectedProviderId]);

  const providerCards = useMemo(() => {
    const byId = new Map<string, ClientStorageProvider>();
    for (const fallback of KNOWN_PROVIDERS) {
      byId.set(fallback.id, fallback);
    }
    for (const provider of storage.allProviders) {
      byId.set(provider.id, provider);
    }
    return Array.from(byId.values());
  }, [storage.allProviders]);

  function handleSelectProvider(providerId: string) {
    storage.setSelectedProviderId(providerId);
    setActiveStorageProvider(providerId);
    setFeedback({
      type: "success",
      message: t.settings.activeProviderSaved,
    });
  }

  return (
    <div className="min-h-screen bg-[#F8F1E6] pb-20 md:pb-10">
      <ScreenHeader active="settings" role={role} onToggleRole={toggleRole} />

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 space-y-6">
        <div>
          <h1 className="font-serif-hero text-2xl font-bold text-[#2B2118]">
            {t.settings.title}
          </h1>
          <p className="text-sm text-[#6B5B4B] mt-1">{t.settings.subtitle}</p>
        </div>

        {role !== "conductor" ? (
          <EmptyState
            title={t.manage.conductorOnly}
            description={t.manage.conductorOnlyDescription}
          />
        ) : (
          <>
            {feedback && (
              <FeedbackBanner
                type={feedback.type}
                message={feedback.message}
                onDismiss={() => setFeedback(null)}
              />
            )}

            <section className="coral-card p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-[#E5EFE8] flex items-center justify-center shrink-0">
                  <HardDrive className="w-4 h-4 text-[#1F5236]" />
                </div>
                <div>
                  <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
                    {t.settings.storageSectionTitle}
                  </h2>
                  <p className="text-xs text-[#6B5B4B]">
                    {t.settings.storageSectionDescription}
                  </p>
                </div>
              </div>

              {storage.loading ? (
                <div className="h-16 rounded-xl bg-[#F1E6D6]/60 animate-pulse" />
              ) : (
                <StorageProviderSelector
                  providers={storage.providers}
                  selectedProviderId={storage.selectedProviderId}
                  showSelector={storage.showSelector}
                  onSelect={handleSelectProvider}
                />
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-serif-hero text-lg font-bold text-[#2B2118]">
                {t.settings.providersStatusTitle}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {providerCards.map((provider) => {
                  const isActive =
                    provider.configured &&
                    storage.selectedProviderId === provider.id;

                  return (
                    <div
                      key={provider.id}
                      data-testid={`provider-card-${provider.id}`}
                      className={`coral-card p-4 flex items-center justify-between gap-4 border-2 transition-colors ${
                        isActive ? "border-[#1F5236]" : "border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#F1E6D6] flex items-center justify-center shrink-0">
                          <Cloud className="w-5 h-5 text-[#1F5236]" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#2B2118] truncate">
                            {provider.name}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            {provider.configured ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E5EFE8] px-2.5 py-0.5 text-[11px] font-bold text-[#1F5236]">
                                <CheckCircle2 className="w-3 h-3" />
                                {t.settings.configuredStatus}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1E6D6] px-2.5 py-0.5 text-[11px] font-bold text-[#6B5B4B]">
                                <XCircle className="w-3 h-3" />
                                {t.settings.notConfiguredStatus}
                              </span>
                            )}

                            {isActive && (
                              <span className="inline-flex items-center rounded-full bg-[#1F5236] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                {t.settings.activeStatus}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {provider.configured && !isActive && (
                        <button
                          type="button"
                          onClick={() => handleSelectProvider(provider.id)}
                          className="shrink-0 rounded-full bg-[#1F5236] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#173F29] transition-colors"
                        >
                          {t.settings.activateProvider}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>

      <BottomNav active="settings" role={role} />
    </div>
  );
}
