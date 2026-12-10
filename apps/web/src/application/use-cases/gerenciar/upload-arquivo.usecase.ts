import type { RotuloAudio, TipoArquivo } from "@/domain/constants/choir.constants";
import type { ArquivoMusica } from "@/domain/entities/arquivo-musica";
import type { IArquivoStorage } from "@/domain/interfaces/iarquivo-storage";
import type { IMusicaRepository } from "@/domain/interfaces/imusica-repository";
import { validarArquivoUpload } from "@/domain/services/musica.service";

export interface UploadArquivoInput {
  musicaId: string;
  tipo: TipoArquivo;
  rotulo: "PDF" | RotuloAudio;
  file: File | Blob;
  nomeArquivo: string;
}

export class UploadArquivoUseCase {
  constructor(
    private readonly musicaRepo: IMusicaRepository,
    private readonly storage: IArquivoStorage
  ) {}

  async execute(input: UploadArquivoInput): Promise<ArquivoMusica> {
    validarArquivoUpload(input.tipo, input.file.size);

    const storageKey = `${input.musicaId}/${input.rotulo}-${Date.now()}-${input.nomeArquivo}`;
    await this.storage.save(storageKey, input.file);

    return this.musicaRepo.registrarArquivo(input.musicaId, {
      musicaId: input.musicaId,
      tipo: input.tipo,
      rotulo: input.rotulo,
      nomeArquivo: input.nomeArquivo,
      storageKey,
      mimeType: input.file.type || (input.tipo === "pdf" ? "application/pdf" : "audio/mpeg"),
      tamanhoBytes: input.file.size,
      ativo: true,
    });
  }
}
