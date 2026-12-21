import type { Choir, Notice, Presentation, Song } from "@/domain/entities/choir";
import type { SwrStream } from "@/domain/entities/swr-result";
import type { IChoirRepository } from "@/domain/interfaces/ichoir.repository";
import type { INoticeRepository } from "@/domain/interfaces/inotice.repository";
import type { IPresentationRepository } from "@/domain/interfaces/ipresentation.repository";
import type { ISongRepository, SongListOptions } from "@/domain/interfaces/isong.repository";
import { type CombinedData, combineSwr, withFallback } from "@/application/swr/combine-swr";

type ListName = "presentations" | "songs" | "notices";

/** What a screen needs. Each key that is set adds that data to the answer. */
export interface CatalogRequest {
  choir?: boolean;
  presentations?: boolean;
  /** `true` for the plain list, or the options of the list (trash, audience). */
  songs?: boolean | SongListOptions;
  notices?: boolean;
  /** Lists that may fail without failing the screen: they fall back to an empty list. */
  optional?: ListName[];
}

type Has<R, K extends keyof R> = R[K] extends false | undefined ? never : R[K] extends boolean | object ? K : never;

export type CatalogResult<R extends CatalogRequest> = (Has<R, "choir"> extends never ? unknown : { choir: Choir }) &
  (Has<R, "presentations"> extends never ? unknown : { presentations: Presentation[] }) &
  (Has<R, "songs"> extends never ? unknown : { songs: Song[] }) &
  (Has<R, "notices"> extends never ? unknown : { notices: Notice[] });

/**
 * Reads the data of a screen: cache first, then the network. Every screen that used
 * `fetchChoir`, `fetchPresentations`, `fetchSongs` and `fetchNotices` goes through here.
 */
export class LoadCatalogUseCase {
  constructor(
    private readonly choirRepo: IChoirRepository,
    private readonly presentationRepo: IPresentationRepository,
    private readonly songRepo: ISongRepository,
    private readonly noticeRepo: INoticeRepository
  ) {}

  execute<R extends CatalogRequest>(request: R): SwrStream<CatalogResult<R>> {
    const optional = new Set<ListName>(request.optional ?? []);
    const streams: Record<string, SwrStream<unknown>> = {};

    if (request.choir) streams.choir = this.choirRepo.get();
    if (request.presentations) {
      const stream = this.presentationRepo.list();
      streams.presentations = optional.has("presentations") ? withFallback(stream, [] as Presentation[]) : stream;
    }
    if (request.songs) {
      const options = request.songs === true ? {} : request.songs;
      const stream = this.songRepo.list(options);
      streams.songs = optional.has("songs") ? withFallback(stream, [] as Song[]) : stream;
    }
    if (request.notices) {
      const stream = this.noticeRepo.list();
      streams.notices = optional.has("notices") ? withFallback(stream, [] as Notice[]) : stream;
    }

    return combineSwr(streams) as unknown as SwrStream<CatalogResult<R>>;
  }
}

export type { CombinedData };
