import { describe, expect, it } from "vitest";
import { MAX_PDF_BYTES } from "@/domain/constants/choir.constants";
import type { Musica } from "@/domain/entities/coral";
import { ArquivoLimiteError } from "@/domain/errors/domain.error";
import {
  calcularSituacaoMusica,
  listarPendenciasAtencao,
  normalizarTextoBusca,
  validarArquivoUpload,
} from "./musica.service";

describe("musica.service", () => {
  it("normaliza busca removendo acentos e caixa", () => {
    expect(normalizarTextoBusca("  Canção da Alvorada ")).toBe("cancao da alvorada");
  });

  it("classifica situação da música corretamente", () => {
    const base: Musica = {
      id: "m1",
      coralId: "c1",
      apresentacaoId: "a1",
      titulo: "Hino",
      observacao: null,
      publicada: true,
      atualizadaEm: "2026-12-09T00:00:00.000Z",
      criadoEm: "2026-12-09T00:00:00.000Z",
      arquivos: [],
    };
    expect(calcularSituacaoMusica(base)).toBe("Em edição");

    expect(
      calcularSituacaoMusica({
        ...base,
        arquivos: [
          {
            id: "1",
            musicaId: "m1",
            tipo: "pdf",
            rotulo: "PDF",
            nomeArquivo: "a.pdf",
            storageKey: "k1",
            mimeType: "application/pdf",
            tamanhoBytes: 100,
            ativo: true,
            enviadoEm: "2026-12-09T00:00:00.000Z",
          },
        ],
      })
    ).toBe("Sem áudio");
  });

  it("lista apenas músicas com pendência em Precisa de atenção", () => {
    const pronta: Musica = {
      id: "m1",
      coralId: "c1",
      apresentacaoId: "a1",
      titulo: "Pronta",
      observacao: null,
      publicada: true,
      atualizadaEm: "2026-12-09T00:00:00.000Z",
      criadoEm: "2026-12-09T00:00:00.000Z",
      arquivos: [
        {
          id: "1",
          musicaId: "m1",
          tipo: "pdf",
          rotulo: "PDF",
          nomeArquivo: "a.pdf",
          storageKey: "k1",
          mimeType: "application/pdf",
          tamanhoBytes: 100,
          ativo: true,
          enviadoEm: "2026-12-09T00:00:00.000Z",
        },
        {
          id: "2",
          musicaId: "m1",
          tipo: "audio",
          rotulo: "Completa",
          nomeArquivo: "a.mp3",
          storageKey: "k2",
          mimeType: "audio/mpeg",
          tamanhoBytes: 100,
          ativo: true,
          enviadoEm: "2026-12-09T00:00:00.000Z",
        },
      ],
    };
    const semAudio: Musica = { ...pronta, id: "m2", titulo: "Castelo", arquivos: [pronta.arquivos[0]] };
    expect(listarPendenciasAtencao([pronta, semAudio])).toEqual([
      { musicaId: "m2", titulo: "Castelo", situacao: "Sem áudio" },
    ]);
  });

  it("recusa PDF acima de 10 MB", () => {
    expect(() => validarArquivoUpload("pdf", MAX_PDF_BYTES + 1)).toThrow(ArquivoLimiteError);
    expect(() => validarArquivoUpload("pdf", MAX_PDF_BYTES)).not.toThrow();
  });
});
