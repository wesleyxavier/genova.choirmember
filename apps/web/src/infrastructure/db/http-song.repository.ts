import type { Song } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { ISongRepository, SongListOptions, SongSaveInput } from "@/domain/interfaces/isong.repository";
import { apiFetch } from "../http/api-fetch";
import { type HttpCatalogDeps, arrayEnvelope, readCatalog, resolveView, sendJson } from "./http-catalog";

export class HttpSongRepository implements ISongRepository {
  private readonly deps: HttpCatalogDeps;

  constructor(deps: HttpCatalogDeps) {
    this.deps = { fetchFn: apiFetch, ...deps };
  }

  list(options: SongListOptions = {}): SwrStream<Song[]> {
    return readCatalog(
      this.deps,
      resolveView(this.deps, options.audience),
      "songs",
      {
        audience: options.audience,
        includeTrash: options.includeTrash,
        onlyActive: options.onlyActive,
        trashOnly: options.trashOnly,
      },
      "/api/songs",
      arrayEnvelope<Song>("songs")
    );
  }

  async save(input: SongSaveInput): Promise<Song> {
    const res = await sendJson<{ song: Song }>(this.deps, "/api/songs", "POST", input);
    return res.song;
  }
}
