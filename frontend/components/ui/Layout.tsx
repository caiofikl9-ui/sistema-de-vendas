import type { ReactNode } from "react";

type PropsCabecalho = {
  titulo: string;
  descricao?: ReactNode;
  /** Botões à direita do título. */
  acoes?: ReactNode;
  /** Link de volta, acima do título. */
  voltar?: ReactNode;
};

export function PageHeader({ titulo, descricao, acoes, voltar }: PropsCabecalho) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        {voltar && <div className="text-sm">{voltar}</div>}
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <div className="text-sm text-muted">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}

type PropsCard = {
  titulo?: string;
  /** Texto pequeno à direita do título (ex.: contagem). */
  resumo?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Card({ titulo, resumo, children, className = "" }: PropsCard) {
  return (
    <section className={`rounded-lg border border-line bg-surface ${className}`}>
      {titulo && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-line px-4 py-3">
          <h2 className="font-semibold">{titulo}</h2>
          {resumo && <span className="text-sm text-muted">{resumo}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

const estiloDeLink =
  "rounded-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Classes de link de texto, para <Link> e <a>. */
export function estiloLink(extra = ""): string {
  return `${estiloDeLink} ${extra}`;
}
