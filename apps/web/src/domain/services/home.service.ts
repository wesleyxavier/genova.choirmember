import type { ChoirVoice, Presentation, Song } from "../entities/choir";
import type { SongFile } from "../entities/song-file";
import { normalizeSearchText } from "./song.service";

/** Returns sorted unique YYYY-MM-DD dates for a presentation. */
export function listPresentationDates(p: Presentation): string[] {
  if (p.dates && p.dates.length > 0) {
    return [...new Set(p.dates)].sort();
  }
  return p.date ? [p.date] : [];
}

/** Next upcoming date (>= today), or null when none/past. */
export function nextPresentationDate(p: Presentation, today: string): string | null {
  return listPresentationDates(p).find((d) => d >= today) ?? null;
}

function isUpcomingCandidate(p: Presentation, today: string): boolean {
  if (p.published === false) return false;
  if (p.status !== "publicada" && p.status !== "current") return false;
  if (p.activeFrom && today < p.activeFrom) return false;
  if (p.activeUntil && today > p.activeUntil) return false;
  const dates = listPresentationDates(p);
  return dates.length === 0 || dates.some((d) => d >= today);
}

/**
 * Published, not done, closest in time. Dated presentations come first (from
 * `today`, YYYY-MM-DD, onwards); presentations without a date follow, by `order`.
 */
export function findNextPresentation(
  presentations: Presentation[],
  today: string
): Presentation | null {
  const candidates = presentations
    .filter((p) => isUpcomingCandidate(p, today))
    .sort((a, b) => {
      const aDate = nextPresentationDate(a, today);
      const bDate = nextPresentationDate(b, today);
      if (aDate && bDate) {
        return (
          aDate.localeCompare(bDate) ||
          (a.time || "99:99").localeCompare(b.time || "99:99") ||
          a.order - b.order
        );
      }
      if (aDate) return -1;
      if (bDate) return 1;
      return a.order - b.order;
    });
  return candidates[0] ?? null;
}

/** Songs of the presentation, in the order the conductor arranged them. */
export function listPresentationSongs(
  presentation: Presentation,
  songs: Song[]
): Song[] {
  const refs = presentation.songs ?? [];
  if (refs.length === 0) {
    return songs.filter((s) => s.presentationId === presentation.id);
  }
  const byId = new Map(songs.map((s) => [s.id, s]));
  return [...refs]
    .sort((a, b) => a.order - b.order)
    .flatMap((ref) => {
      const song = byId.get(ref.songId);
      return song ? [song] : [];
    });
}

// Audio labels are stored in English; choir voices are usually registered in Portuguese.
const LABEL_SYNONYMS: string[][] = [
  ["soprano"],
  ["alto", "contralto"],
  ["tenor"],
  ["bass", "baixo"],
];

function fileMatchesVoice(file: SongFile, voice: ChoirVoice): boolean {
  if (file.voiceId) return file.voiceId === voice.id;
  const names = new Set(
    [voice.name, voice.abbr, ...voice.aliases].map(normalizeSearchText)
  );
  for (const group of LABEL_SYNONYMS) {
    if (group.some((n) => names.has(n))) group.forEach((n) => names.add(n));
  }
  return names.has(normalizeSearchText(file.label));
}

export interface SongMaterial {
  hasPdf: boolean;
  voices: Array<{ voice: ChoirVoice; present: boolean }>;
  hasFull: boolean;
  hasPlayback: boolean;
  missingVoices: ChoirVoice[];
  /** PDF plus one audio for every active voice of the choir. */
  complete: boolean;
}

export function computeSongMaterial(
  song: Pick<Song, "files">,
  choirVoices: ChoirVoice[]
): SongMaterial {
  const files = (song.files ?? []).filter((f) => f.active);
  const audios = files.filter((f) => f.type === "audio");
  const hasLabel = (label: string) =>
    audios.some((f) => normalizeSearchText(f.label) === label);
  const voices = choirVoices
    .filter((v) => v.active)
    .sort((a, b) => a.order - b.order)
    .map((voice) => ({
      voice,
      present: audios.some((f) => fileMatchesVoice(f, voice)),
    }));
  const hasPdf = files.some((f) => f.type === "pdf");
  const missingVoices = voices.filter((v) => !v.present).map((v) => v.voice);
  return {
    hasPdf,
    voices,
    hasFull: hasLabel("full"),
    hasPlayback: hasLabel("instrumental"),
    missingVoices,
    complete: hasPdf && missingVoices.length === 0,
  };
}

/** Length of the song: the "all voices" track when it has one, otherwise the longest track. */
export function songDurationSec(song: Pick<Song, "files">): number | null {
  const audios = (song.files ?? []).filter(
    (f) => f.active && f.type === "audio" && (f.durationSec ?? 0) > 0
  );
  if (audios.length === 0) return null;
  const full = audios.find((f) => normalizeSearchText(f.label) === "full");
  return full?.durationSec ?? Math.max(...audios.map((f) => f.durationSec!));
}

export function formatDuration(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}
