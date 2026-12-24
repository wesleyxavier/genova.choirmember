import type { Choir } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { ChoirUpdate, IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import { apiFetch } from "../http/api-fetch";
import { type HttpCatalogDeps, objectEnvelope, readCatalog, resolveView, sendJson } from "./http-catalog";

export class HttpChoirRepository implements IChoirRepository {
  private readonly deps: HttpCatalogDeps;

  constructor(deps: HttpCatalogDeps) {
    this.deps = { fetchFn: apiFetch, ...deps };
  }

  get(): SwrStream<Choir> {
    return readCatalog(this.deps, resolveView(this.deps), "choir", {}, "/api/choir", objectEnvelope<Choir>("choir"));
  }

  async update(patch: ChoirUpdate): Promise<Choir> {
    const res = await sendJson<{ choir: Choir }>(this.deps, "/api/choir", "POST", patch);
    return res.choir;
  }
}
