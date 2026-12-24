import { LoadCatalogUseCase } from "@/application/use-cases/catalog/load-catalog.usecase";
import { LoadHomeUseCase } from "@/application/use-cases/home/load-home.usecase";
import { LinkSongsToPresentationUseCase } from "@/application/use-cases/manage/link-songs-to-presentation.usecase";
import { ListRepertoireUseCase } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { HttpChoirRepository } from "@/infrastructure/db/http-choir.repository";
import { HttpNoticeRepository } from "@/infrastructure/db/http-notice.repository";
import { HttpPresentationRepository } from "@/infrastructure/db/http-presentation.repository";
import { HttpSongRepository } from "@/infrastructure/db/http-song.repository";
import { getCurrentView } from "@/infrastructure/session/session-view";

const deps = { getView: getCurrentView };

export const choirRepository = new HttpChoirRepository(deps);
export const presentationRepository = new HttpPresentationRepository(deps);
export const songRepository = new HttpSongRepository(deps);
export const noticeRepository = new HttpNoticeRepository(deps);

export const loadCatalogUseCase = new LoadCatalogUseCase(
  choirRepository,
  presentationRepository,
  songRepository,
  noticeRepository
);

export const loadHomeUseCase = new LoadHomeUseCase(choirRepository, presentationRepository, songRepository);

export const listRepertoireUseCase = new ListRepertoireUseCase(
  choirRepository,
  presentationRepository,
  songRepository
);

export const linkSongsToPresentationUseCase = new LinkSongsToPresentationUseCase(
  presentationRepository,
  songRepository
);
