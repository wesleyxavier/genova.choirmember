import type { Choir, Presentation, Song } from "@/domain/entities/choir";
import { idbGetAll, idbPut, STORES } from "./indexeddb-client";

const SEED_CHOIR: Choir = {
  id: "coral-ipb-alvorada",
  slug: "ipb-jardim-alvorada",
  name: "Coral IPB Jardim Alvorada",
  church: "IPB Jardim Alvorada",
  conductorNote: "Ensaio quinta-feira às 20h no salão principal. Tragam a partitura de Castelo Forte.",
};

const SEED_PRESENTATIONS: Presentation[] = [
  {
    id: "pres-pascoa-2026",
    choirId: SEED_CHOIR.id,
    name: "Culto de Páscoa 2026",
    status: "current",
    order: 1,
    driveUrl: null,
  },
  {
    id: "pres-natal-2025",
    choirId: SEED_CHOIR.id,
    name: "Cantata de Natal 2025",
    status: "past",
    order: 2,
    driveUrl: null,
  },
];

const now = new Date().toISOString();

const SEED_SONGS: Song[] = [
  {
    id: "song-castelo-forte",
    choirId: SEED_CHOIR.id,
    presentationId: "pres-pascoa-2026",
    title: "Castelo Forte",
    note: "Atenção à entrada do coro no compasso 12.",
    published: true,
    createdAt: now,
    updatedAt: now,
    files: [
      {
        id: "file-castelo-pdf",
        songId: "song-castelo-forte",
        type: "pdf",
        label: "PDF",
        fileName: "castelo-forte.pdf",
        storageKey: "seed/castelo-forte.pdf",
        mimeType: "application/pdf",
        sizeBytes: 245760,
        active: true,
        uploadedAt: now,
      },
      {
        id: "file-castelo-full",
        songId: "song-castelo-forte",
        type: "audio",
        label: "Full",
        fileName: "castelo-forte-full.mp3",
        storageKey: "seed/castelo-forte-full.mp3",
        mimeType: "audio/mpeg",
        sizeBytes: 3145728,
        active: true,
        uploadedAt: now,
      },
    ],
  },
  {
    id: "song-grandioso-es-tu",
    choirId: SEED_CHOIR.id,
    presentationId: "pres-pascoa-2026",
    title: "Grandioso És Tu",
    note: null,
    published: true,
    createdAt: now,
    updatedAt: now,
    files: [
      {
        id: "file-grandioso-pdf",
        songId: "song-grandioso-es-tu",
        type: "pdf",
        label: "PDF",
        fileName: "grandioso-es-tu.pdf",
        storageKey: "seed/grandioso-es-tu.pdf",
        mimeType: "application/pdf",
        sizeBytes: 180000,
        active: true,
        uploadedAt: now,
      },
    ],
  },
];

let seedPromise: Promise<void> | null = null;

export function ensureIndexedDbSeed(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const choirs = await idbGetAll<Choir>(STORES.CORAIS);
    if (choirs.length > 0) return;

    await idbPut(STORES.CORAIS, SEED_CHOIR);
    for (const pres of SEED_PRESENTATIONS) {
      await idbPut(STORES.APRESENTACOES, pres);
    }
    for (const song of SEED_SONGS) {
      await idbPut(STORES.MUSICAS, song);
    }
  })();
  return seedPromise;
}
