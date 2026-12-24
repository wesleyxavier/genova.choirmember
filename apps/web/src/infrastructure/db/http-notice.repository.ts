import type { Notice } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { INoticeRepository, NoticeSaveInput } from "@/domain/interfaces/inotice.repository";
import { apiFetch } from "../http/api-fetch";
import { type HttpCatalogDeps, arrayEnvelope, readCatalog, resolveView, sendJson } from "./http-catalog";

export class HttpNoticeRepository implements INoticeRepository {
  private readonly deps: HttpCatalogDeps;

  constructor(deps: HttpCatalogDeps) {
    this.deps = { fetchFn: apiFetch, ...deps };
  }

  list(): SwrStream<Notice[]> {
    return readCatalog(
      this.deps,
      resolveView(this.deps),
      "notices",
      {},
      "/api/notices",
      arrayEnvelope<Notice>("notices")
    );
  }

  async save(input: NoticeSaveInput): Promise<Notice> {
    const res = await sendJson<{ notice: Notice }>(this.deps, "/api/notices", "POST", input);
    return res.notice;
  }

  async delete(id: string): Promise<void> {
    await sendJson(this.deps, `/api/notices?id=${encodeURIComponent(id)}`, "DELETE");
  }
}
