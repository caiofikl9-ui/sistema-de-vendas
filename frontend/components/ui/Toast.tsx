"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Tipo = "sucesso" | "erro";
type Aviso = { id: number; tipo: Tipo; mensagem: string };

type ToastApi = {
  sucesso: (mensagem: string) => void;
  erro: (mensagem: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

// Erro fica mais tempo na tela: o usuário precisa ler e decidir o que fazer.
const DURACAO_MS: Record<Tipo, number> = { sucesso: 4500, erro: 9000 };
const MAXIMO_NA_TELA = 3;

/** Avisos curtos de sucesso ou falha, no canto da tela. Somem sozinhos e podem ser fechados. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const proximoId = useRef(0);
  const temporizadores = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const fechar = useCallback((id: number) => {
    clearTimeout(temporizadores.current.get(id));
    temporizadores.current.delete(id);
    setAvisos((lista) => lista.filter((aviso) => aviso.id !== id));
  }, []);

  const abrir = useCallback(
    (tipo: Tipo, mensagem: string) => {
      const id = ++proximoId.current;
      setAvisos((lista) => [...lista.slice(-(MAXIMO_NA_TELA - 1)), { id, tipo, mensagem }]);
      temporizadores.current.set(
        id,
        setTimeout(() => fechar(id), DURACAO_MS[tipo]),
      );
    },
    [fechar],
  );

  useEffect(() => {
    const ativos = temporizadores.current;
    return () => ativos.forEach((temporizador) => clearTimeout(temporizador));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      sucesso: (mensagem) => abrir("sucesso", mensagem),
      erro: (mensagem) => abrir("erro", mensagem),
    }),
    [abrir],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/* aria-live: o leitor de tela anuncia cada aviso novo sem tirar o foco de onde está. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-stretch gap-2 sm:left-auto sm:w-96"
      >
        {avisos.map((aviso) => (
          <div
            key={aviso.id}
            role={aviso.tipo === "erro" ? "alert" : "status"}
            className={
              "pointer-events-auto flex animate-entrar items-start gap-3 rounded-lg border bg-surface p-3 pl-4 text-sm shadow-lg " +
              (aviso.tipo === "erro" ? "border-danger/40" : "border-success/40")
            }
          >
            <span
              aria-hidden="true"
              className={
                "mt-1.5 size-2 shrink-0 rounded-full " + (aviso.tipo === "erro" ? "bg-danger" : "bg-success")
              }
            />
            <p className="flex-1 py-0.5 text-ink">
              <span className="sr-only">{aviso.tipo === "erro" ? "Erro: " : "Sucesso: "}</span>
              {aviso.mensagem}
            </p>
            <button
              type="button"
              onClick={() => fechar(aviso.id)}
              aria-label="Fechar aviso"
              className="-my-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-canvas focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);

  if (!api) {
    throw new Error("useToast precisa estar dentro de <ToastProvider>.");
  }

  return api;
}
