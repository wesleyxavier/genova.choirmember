import { CarregarMusicaEstudoUseCase } from "@/application/use-cases/estudo/carregar-musica-estudo.usecase";
import { ExcluirMusicaPermanenteUseCase } from "@/application/use-cases/gerenciar/excluir-musica-permanente.usecase";
import { SalvarApresentacaoUseCase } from "@/application/use-cases/gerenciar/salvar-apresentacao.usecase";
import { SalvarMusicaUseCase } from "@/application/use-cases/gerenciar/salvar-musica.usecase";
import { UploadArquivoUseCase } from "@/application/use-cases/gerenciar/upload-arquivo.usecase";
import { CarregarInicioUseCase } from "@/application/use-cases/home/carregar-inicio.usecase";
import { ListarRepertorioUseCase } from "@/application/use-cases/repertorio/listar-repertorio.usecase";
import { IndexedDbApresentacaoRepository } from "@/infrastructure/db/indexeddb-apresentacao.repository";
import { IndexedDbCoralRepository } from "@/infrastructure/db/indexeddb-coral.repository";
import { IndexedDbMembroRepository } from "@/infrastructure/db/indexeddb-membro.repository";
import { IndexedDbMusicaRepository } from "@/infrastructure/db/indexeddb-musica.repository";
import { PacoteTreinoRepository } from "@/infrastructure/db/pacote-treino.repository";
import { IndexedDbArquivoStorage } from "@/infrastructure/storage/indexeddb-arquivo-storage";

const coralRepo = new IndexedDbCoralRepository();
const apresentacaoRepo = new IndexedDbApresentacaoRepository();
const musicaRepo = new IndexedDbMusicaRepository();
const membroRepo = new IndexedDbMembroRepository();
const pacoteTreinoRepo = new PacoteTreinoRepository();
const arquivoStorage = new IndexedDbArquivoStorage();

export const container = {
  coralRepo,
  musicaRepo,
  membroRepo,
  pacoteTreinoRepo,
  arquivoStorage,
  carregarInicio: new CarregarInicioUseCase(coralRepo, apresentacaoRepo, musicaRepo),
  listarRepertorio: new ListarRepertorioUseCase(coralRepo, apresentacaoRepo, musicaRepo),
  carregarMusicaEstudo: new CarregarMusicaEstudoUseCase(musicaRepo, apresentacaoRepo, arquivoStorage),
  salvarApresentacao: new SalvarApresentacaoUseCase(apresentacaoRepo),
  salvarMusica: new SalvarMusicaUseCase(musicaRepo),
  uploadArquivo: new UploadArquivoUseCase(musicaRepo, arquivoStorage),
  excluirMusicaPermanente: new ExcluirMusicaPermanenteUseCase(musicaRepo, arquivoStorage),
};
