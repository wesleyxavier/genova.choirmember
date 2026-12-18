import { LoadHomeUseCase } from "@/client/application/use-cases/home/load-home.usecase";
import { LinkSongsToPresentationUseCase } from "@/client/application/use-cases/manage/link-songs-to-presentation.usecase";
import { SavePresentationUseCase } from "@/client/application/use-cases/manage/save-presentation.usecase";
import { SaveSongUseCase } from "@/client/application/use-cases/manage/save-song.usecase";
import { ListRepertoireUseCase } from "@/client/application/use-cases/repertoire/list-repertoire.usecase";
import { HttpChoirRepository } from "@/client/infrastructure/db/http-choir.repository";
import { HttpNoticeRepository } from "@/client/infrastructure/db/http-notice.repository";
import { HttpPresentationRepository } from "@/client/infrastructure/db/http-presentation.repository";
import { HttpSongRepository } from "@/client/infrastructure/db/http-song.repository";
import { IndexedDbChoirRepository } from "@/client/infrastructure/db/indexeddb-choir.repository";
import { IndexedDbPresentationRepository } from "@/client/infrastructure/db/indexeddb-presentation.repository";
import { IndexedDbSongRepository } from "@/client/infrastructure/db/indexeddb-song.repository";

export const choirRepository = new HttpChoirRepository(new IndexedDbChoirRepository());
export const presentationRepository = new HttpPresentationRepository(
  new IndexedDbPresentationRepository()
);
export const songRepository = new HttpSongRepository(new IndexedDbSongRepository());
export const noticeRepository = new HttpNoticeRepository();

export const loadHomeUseCase = new LoadHomeUseCase(
  choirRepository,
  presentationRepository,
  songRepository
);

export const listRepertoireUseCase = new ListRepertoireUseCase(
  choirRepository,
  presentationRepository,
  songRepository
);

export const savePresentationUseCase = new SavePresentationUseCase(presentationRepository);
export const saveSongUseCase = new SaveSongUseCase(songRepository);
export const linkSongsToPresentationUseCase = new LinkSongsToPresentationUseCase(
  presentationRepository,
  songRepository
);
