import type { PresentationStatus } from "../constants/choir.constants";

export interface SavePresentationDto {
  id?: string;
  choirId: string;
  name: string;
  status: PresentationStatus;
  order?: number;
  driveUrl?: string | null;
}

export interface SaveSongDto {
  id?: string;
  choirId: string;
  presentationId: string;
  title: string;
  note?: string | null;
  published?: boolean;
}
