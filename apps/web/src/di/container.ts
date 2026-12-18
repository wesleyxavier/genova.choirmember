import { LoadHomeUseCase } from "@/application/use-cases/home/load-home.usecase";
import { LinkSongsToPresentationUseCase } from "@/application/use-cases/manage/link-songs-to-presentation.usecase";
import { SavePresentationUseCase } from "@/application/use-cases/manage/save-presentation.usecase";
import { SaveSongUseCase } from "@/application/use-cases/manage/save-song.usecase";
import { ListRepertoireUseCase } from "@/application/use-cases/repertoire/list-repertoire.usecase";
import { HttpChoirRepository } from "@/infrastructure/db/http-choir.repository";
import { HttpNoticeRepository } from "@/infrastructure/db/http-notice.repository";
import { HttpPresentationRepository } from "@/infrastructure/db/http-presentation.repository";
import { HttpSongRepository } from "@/infrastructure/db/http-song.repository";
import { IndexedDbChoirRepository } from "@/infrastructure/db/indexeddb-choir.repository";
import { IndexedDbPresentationRepository } from "@/infrastructure/db/indexeddb-presentation.repository";
import { IndexedDbSongRepository } from "@/infrastructure/db/indexeddb-song.repository";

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
