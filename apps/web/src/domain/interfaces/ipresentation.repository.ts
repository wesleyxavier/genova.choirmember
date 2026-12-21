import type { Presentation, PresentationSongRef } from "../entities/choir";
import type { PresentationStatus } from "../constants/choir.constants";
import type { SwrStream } from "../entities/swr-result";

export interface PresentationListOptions {
  /** Forces the chorister view, even for a conductor session. */
  audience?: "chorister";
}

export interface PresentationSaveInput {
  id?: string;
  choirId?: string;
  name: string;
  status?: PresentationStatus;
  order?: number;
  driveUrl?: string | null;
  published?: boolean;
  songs?: PresentationSongRef[];
  date?: string | null;
  dates?: string[];
  time?: string | null;
  activeFrom?: string | null;
  activeUntil?: string | null;
}

export interface IPresentationRepository {
  list(options?: PresentationListOptions): SwrStream<Presentation[]>;
  save(input: PresentationSaveInput): Promise<Presentation>;
  delete(id: string): Promise<void>;
}
