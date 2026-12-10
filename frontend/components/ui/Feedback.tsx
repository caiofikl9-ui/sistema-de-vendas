import type { ReactNode } from "react";
import { Button } from "./Button";

type Tom = "neutro" | "sucesso" | "alerta" | "perigo";

const tons: Record<Tom, string> = {
  neutro: "bg-canvas text-muted",
  sucesso: "bg-success-soft text-success",
  alerta: "bg-warning-soft text-warning",
  perigo: "bg-danger-soft text-danger",
};

export function Badge({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tons[tom]}`}>
      {children}
    </span>
  );
}

/** Linhas cinzas no lugar do conteúdo enquanto a primeira carga não chega. */
export function Carregando({ linhas = 4, rotulo = "Carregando" }: { linhas?: number; rotulo?: string }) {
  return (
    <div role="status" className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
      <span className="sr-only">{rotulo}</span>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} aria-hidden="true" className="h-9 animate-pulse rounded-md bg-canvas" />
      ))}
    </div>
  );
}

/** Lista sem nenhum registro: diz o que falta e oferece o próximo passo. */
export function Vazio({ titulo, descricao, acao }: { titulo: string; descricao?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-surface px-6 py-10 text-center">
      <p className="font-medium">{titulo}</p>
      {descricao && <p className="max-w-md text-sm text-muted">{descricao}</p>}
      {acao}
    </div>
  );
}

/** Falha ao carregar: mostra o motivo e deixa tentar de novo. */
export function ErroDeCarga({ mensagem, aoTentarDeNovo, acao }: { mensagem: string; aoTentarDeNovo?: () => void; acao?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm">
      <div>
        <p className="font-medium text-danger">Não foi possível carregar.</p>
        <p className="mt-1 text-ink">{mensagem}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {aoTentarDeNovo && (
          <Button variante="secondary" tamanho="sm" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Button>
        )}
        {acao}
      </div>
    </div>
  );
}

/** Mensagem de erro dentro de um formulário (o que a API recusou). */
export function AvisoDeErro({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger">
      {children}
    </div>
  );
}
