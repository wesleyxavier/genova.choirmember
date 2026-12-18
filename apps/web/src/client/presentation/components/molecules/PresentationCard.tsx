"use client";

import type { Presentation } from "@/shared/domain/entities/choir";
import { useI18n } from "@/client/i18n/use-i18n";
import { Badge } from "../atoms/Badge";
import { Card } from "../atoms/Card";

interface PresentationCardProps {
  presentation: Presentation;
  readyCount: number;
  totalCount: number;
}

export function PresentationCard({
  presentation,
  readyCount,
  totalCount,
}: PresentationCardProps) {
  const { t } = useI18n();

  return (
    <Card className="flex flex-col gap-2 bg-gradient-to-br from-indigo-50/70 to-white">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
          {t.home.currentPresentation}
        </span>
        <Badge variant={presentation.status === "current" ? "info" : "neutral"}>
          {presentation.status === "current" ? t.manage.statusCurrent : t.manage.statusPast}
        </Badge>
      </div>
      <h2 className="text-lg font-bold text-slate-900">{presentation.name}</h2>
      <p className="text-sm text-slate-600">
        {readyCount} / {totalCount} {t.home.songsReady}
      </p>
    </Card>
  );
}
