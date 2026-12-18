import type { Presentation, Song } from "@/shared/domain/entities/choir";

/** Returns today's calendar date (YYYY-MM-DD) in America/Sao_Paulo (UTC-3/BRT). */
export function todayInBrasilia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(now);
}

/** Inclusive calendar window check (`activeFrom <= today <= activeUntil`, Brasília time). */
export function isWithinActivePeriod(
  activeFrom?: string | null,
  activeUntil?: string | null,
  today: string = todayInBrasilia()
): boolean {
  if (activeFrom && today < activeFrom) return false;
  if (activeUntil && today > activeUntil) return false;
  return true;
}

/** Published presentation whose scheduled start date is still in the future. */
export function isPresentationScheduled(
  presentation: Presentation,
  today: string = todayInBrasilia()
): boolean {
  return Boolean(
    presentation.published !== false &&
      presentation.status !== "preparacao" &&
      presentation.status !== "realizada" &&
      presentation.status !== "arquivada" &&
      presentation.activeFrom &&
      today < presentation.activeFrom
  );
}

/** A presentation the conductor left visible to choristers within its optional period. */
export function isPresentationActive(
  presentation: Presentation,
  today: string = todayInBrasilia()
): boolean {
  return (
    presentation.published !== false &&
    presentation.status !== "preparacao" &&
    presentation.status !== "arquivada" &&
    isWithinActivePeriod(presentation.activeFrom, presentation.activeUntil, today)
  );
}

function containsSong(presentation: Presentation, song: Song): boolean {
  return (
    presentation.id === song.presentationId ||
    (presentation.songs ?? []).some((ref) => ref.songId === song.id)
  );
}

function isSongVisibleBase(song: Song): boolean {
  if (song.deleteAt) return false;
  if (song.published === false) return false;
  if (song.status === "rascunho" || song.status === "arquivada") return false;
  return true;
}

/**
 * Active songs are published, not trashed/draft/archived, and either:
 * - inside at least one active presentation, or
 * - standalone (`ativa`, not `disponivel`) within their optional active period.
 * Only active songs are queued for automatic offline download.
 */
export function isSongActiveForChoristers(
  song: Song,
  presentations: Presentation[],
  today: string = todayInBrasilia()
): boolean {
  if (!isSongVisibleBase(song)) return false;

  const containing = presentations.filter(
    (p) => p.choirId === song.choirId && containsSong(p, song)
  );

  if (song.status === "disponivel") {
    return containing.some((p) => isPresentationActive(p, today));
  }

  if (containing.length > 0) {
    return containing.some((p) => isPresentationActive(p, today));
  }

  return isWithinActivePeriod(song.activeFrom, song.activeUntil, today);
}

/**
 * Readable songs include active songs plus songs marked `disponivel`
 * ("Todas as músicas" in Repertoire), without queuing `disponivel` for offline sync.
 */
export function isSongReadableByChoristers(
  song: Song,
  presentations: Presentation[],
  today: string = todayInBrasilia()
): boolean {
  if (!isSongVisibleBase(song)) return false;
  if (song.status === "disponivel") return true;
  return isSongActiveForChoristers(song, presentations, today);
}
