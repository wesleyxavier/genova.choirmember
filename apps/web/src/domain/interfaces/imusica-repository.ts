import type { SalvarMusicaDto } from "../dtos/gerenciar.dto";
import type { ArquivoMusica } from "../entities/arquivo-musica";
import type { Musica } from "../entities/coral";

export interface IMusicaRepository {
  listarPorCoral(coralId: string, apenasPublicadas?: boolean): Promise<Musica[]>;
  obterPorId(musicaId: string): Promise<Musica | null>;
  salvar(dto: SalvarMusicaDto): Promise<Musica>;
  registrarArquivo(musicaId: string, arquivo: Omit<ArquivoMusica, "id" | "enviadoEm">): Promise<ArquivoMusica>;
  excluirPermanentemente(musicaId: string): Promise<string[]>;
}
