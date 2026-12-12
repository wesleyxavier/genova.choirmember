"use client";

import { useCallback, useEffect, useState } from "react";
import { NAIPES, type Naipe } from "@/domain/constants/choir.constants";

const KEY_NAIPE = "choirmember_naipe_padrao";
const KEY_ACESSO = "choirmember_acesso_liberado";
const KEY_DESAFIO = "choirmember_modo_desafio";
const EVENT_NAME = "choirmember-prefs-change";

function isNaipeValido(valor: string | null): valor is Naipe {
  return valor !== null && (NAIPES as string[]).includes(valor);
}

export interface CoralistaPrefs {
  naipePadrao: Naipe;
  acessoLiberado: boolean;
  modoDesafio: boolean;
  salvarAcesso: (naipe: Naipe) => void;
  limparAcesso: () => void;
  setNaipePadrao: (naipe: Naipe) => void;
  setModoDesafio: (ativo: boolean) => void;
}

export function useCoralistaPrefs(): CoralistaPrefs {
  const [naipePadrao, setNaipeState] = useState<Naipe>("Soprano");
  const [acessoLiberado, setAcessoState] = useState<boolean>(false);
  const [modoDesafio, setModoDesafioState] = useState<boolean>(false);

  const sincronizar = useCallback(() => {
    if (typeof window === "undefined") return;
    const savedNaipe = window.localStorage.getItem(KEY_NAIPE);
    if (isNaipeValido(savedNaipe)) {
      setNaipeState(savedNaipe);
    }
    setAcessoState(window.localStorage.getItem(KEY_ACESSO) === "true");
    setModoDesafioState(window.localStorage.getItem(KEY_DESAFIO) === "true");
  }, []);

  useEffect(() => {
    sincronizar();
    window.addEventListener(EVENT_NAME, sincronizar);
    return () => window.removeEventListener(EVENT_NAME, sincronizar);
  }, [sincronizar]);

  const notificar = () => {
    window.dispatchEvent(new Event(EVENT_NAME));
  };

  const setNaipePadrao = useCallback((naipe: Naipe) => {
    window.localStorage.setItem(KEY_NAIPE, naipe);
    setNaipeState(naipe);
    notificar();
  }, []);

  const setModoDesafio = useCallback((ativo: boolean) => {
    window.localStorage.setItem(KEY_DESAFIO, ativo ? "true" : "false");
    setModoDesafioState(ativo);
    notificar();
  }, []);

  const salvarAcesso = useCallback((naipe: Naipe) => {
    window.localStorage.setItem(KEY_NAIPE, naipe);
    window.localStorage.setItem(KEY_ACESSO, "true");
    setNaipeState(naipe);
    setAcessoState(true);
    notificar();
  }, []);

  const limparAcesso = useCallback(() => {
    window.localStorage.removeItem(KEY_ACESSO);
    setAcessoState(false);
    notificar();
  }, []);

  return {
    naipePadrao,
    acessoLiberado,
    modoDesafio,
    salvarAcesso,
    limparAcesso,
    setNaipePadrao,
    setModoDesafio,
  };
}
