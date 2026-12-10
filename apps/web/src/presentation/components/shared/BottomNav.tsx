"use client";

import Link from "next/link";
import { BarChart2, BookOpen, Home, Settings, Trophy, User } from "lucide-react";
import type { UserRole } from "@/domain/constants/choir.constants";

interface Props {
  active: "inicio" | "repertorio" | "gerenciar";
  role: UserRole;
}

export function BottomNav({ active, role }: Props) {
  const itemBase =
    "flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-bold gap-0.5 min-h-[56px]";

  return (
    <nav
      aria-label="Navegação inferior"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FCF8F2] border-t border-[#EADDCB] flex items-center"
    >
      <Link
        href="/"
        className={`${itemBase} ${active === "inicio" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
      >
        <Home className="w-5 h-5" />
        <span>Início</span>
      </Link>

      <Link
        href="/repertorio"
        className={`${itemBase} ${active === "repertorio" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
      >
        <BookOpen className="w-5 h-5" />
        <span>Repertório</span>
      </Link>

      <button
        type="button"
        disabled
        aria-disabled="true"
        title="Em breve"
        className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
      >
        <BarChart2 className="w-5 h-5" />
        <span>Treinar</span>
      </button>

      <button
        type="button"
        disabled
        aria-disabled="true"
        title="Em breve"
        className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
      >
        <Trophy className="w-5 h-5" />
        <span>Desafios</span>
      </button>

      {role === "regente" ? (
        <Link
          href="/gerenciar"
          className={`${itemBase} ${active === "gerenciar" ? "text-[#1F5236]" : "text-[#6B5B4B]"}`}
        >
          <Settings className="w-5 h-5" />
          <span>Gerenciar</span>
        </Link>
      ) : (
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="Em breve"
          className={`${itemBase} text-[#6B5B4B]/45 cursor-not-allowed`}
        >
          <User className="w-5 h-5" />
          <span>Perfil</span>
        </button>
      )}
    </nav>
  );
}
