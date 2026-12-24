import type { Choir, ChoirVoice } from "../entities/choir";
import type { SwrStream } from "../entities/swr-result";

export interface ChoirUpdate {
  choirId?: string;
  name?: string;
  church?: string;
  regenteName?: string;
  conductorNote?: string | null;
  voices?: ChoirVoice[];
}

export interface IChoirRepository {
  /** The choir of the session: cache first, then the network. */
  get(): SwrStream<Choir>;
  update(patch: ChoirUpdate): Promise<Choir>;
}
