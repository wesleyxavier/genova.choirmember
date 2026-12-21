import type { Notice } from "../entities/choir";
import type { SwrStream } from "../entities/swr-result";

export interface NoticeSaveInput {
  id?: string;
  choirId?: string;
  text: string;
  active?: boolean;
}

export interface INoticeRepository {
  list(): SwrStream<Notice[]>;
  save(input: NoticeSaveInput): Promise<Notice>;
  delete(id: string): Promise<void>;
}
