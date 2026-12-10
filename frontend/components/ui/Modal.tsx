"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

type Props = {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children?: ReactNode;
  /** Botões de ação, alinhados no rodapé. */
  rodape?: ReactNode;
};

/**
 * Modal sobre o elemento nativo <dialog>. O navegador cuida de prender o foco,
 * fechar com Esc, devolver o foco a quem abriu e bloquear o resto da página.
 */
export function Modal({ aberto, aoFechar, titulo, descricao, children, rodape }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const descricaoId = useId();

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) {
      return;
    }

    if (aberto && !elemento.open) {
      elemento.showModal();
    }

    // Fecha quando `aberto` vira false e também quando a tela sai de cena. Ao navegar, o Next
    // guarda a tela anterior escondida: um <dialog> modal esquecido aberto ali deixaria a
    // página nova inteira sem resposta a clique e a teclado.
    return () => {
      if (elemento.open) {
        elemento.close();
      }
    };
  }, [aberto]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={tituloId}
      aria-describedby={descricao ? descricaoId : undefined}
      // "close" dispara com Esc e com .close(); os dois caminhos avisam quem controla o estado.
      onClose={aoFechar}
      // Clique fora do conteúdo (no fundo escurecido) cai no próprio <dialog>.
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) {
          aoFechar();
        }
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/45 open:animate-surgir"
    >
      {/* O conteúdo só existe com o modal aberto: cada abertura começa com o formulário limpo. */}
      {aberto && (
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <header className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id={tituloId} className="text-lg font-semibold">
                {titulo}
              </h2>
              {descricao && (
                <p id={descricaoId} className="text-sm text-muted">
                  {descricao}
                </p>
              )}
            </div>

            <Button variante="ghost" tamanho="sm" aria-label="Fechar" onClick={aoFechar} className="-mr-2 -mt-2 px-2 text-muted">
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
              </svg>
            </Button>
          </header>

          {children}

          {rodape && <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{rodape}</footer>}
        </div>
      )}
    </dialog>
  );
}

type PropsConfirmacao = {
  aberto: boolean;
  titulo: string;
  mensagem: string;
  rotuloConfirmar: string;
  /** "danger" para ações que apagam ou desfazem algo. */
  variante?: "primary" | "danger";
  carregando?: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
};

/** Pergunta antes de uma ação crítica. Cancelar é o caminho seguro e vem primeiro no foco. */
export function ConfirmDialog({
  aberto,
  titulo,
  mensagem,
  rotuloConfirmar,
  variante = "danger",
  carregando = false,
  aoConfirmar,
  aoCancelar,
}: PropsConfirmacao) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={aoCancelar}
      titulo={titulo}
      descricao={mensagem}
      rodape={
        <>
          <Button variante="secondary" onClick={aoCancelar} disabled={carregando} autoFocus>
            Cancelar
          </Button>
          <Button variante={variante} onClick={aoConfirmar} carregando={carregando}>
            {rotuloConfirmar}
          </Button>
        </>
      }
    />
  );
}
