import type { Presentation } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type {
  IPresentationRepository,
  PresentationListOptions,
  PresentationSaveInput,
} from "@/domain/interfaces/ipresentation.repository";
import { apiFetch } from "../http/api-fetch";
import { type HttpCatalogDeps, arrayEnvelope, readCatalog, resolveView, sendJson } from "./http-catalog";

export class HttpPresentationRepository implements IPresentationRepository {
  private readonly deps: HttpCatalogDeps;

  constructor(deps: HttpCatalogDeps) {
    this.deps = { fetchFn: apiFetch, ...deps };
  }

  list(options: PresentationListOptions = {}): SwrStream<Presentation[]> {
    return readCatalog(
      this.deps,
      resolveView(this.deps, options.audience),
      "presentations",
      { audience: options.audience },
      "/api/presentations",
      arrayEnvelope<Presentation>("presentations")
    );
  }

  async save(input: PresentationSaveInput): Promise<Presentation> {
    const res = await sendJson<{ presentation: Presentation }>(this.deps, "/api/presentations", "POST", input);
    return res.presentation;
  }

  async delete(id: string): Promise<void> {
    await sendJson(this.deps, `/api/presentations?id=${encodeURIComponent(id)}`, "DELETE");
  }
}
