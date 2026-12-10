import type { ReactNode } from "react";

export type Coluna<T> = {
  chave: string;
  titulo: string;
  celula: (linha: T) => ReactNode;
  alinhar?: "direita";
  /** No celular, esta coluna vira o título do cartão. */
  principal?: boolean;
};

type Props<T> = {
  /** Descrição da tabela para leitor de tela. */
  legenda: string;
  colunas: Coluna<T>[];
  linhas: T[];
  chaveDaLinha: (linha: T) => string | number;
  /** Botões ou links da linha. */
  acoes?: (linha: T) => ReactNode;
  /** Esmaece enquanto dados novos estão chegando. */
  atualizando?: boolean;
};

/**
 * Tabela de dados. No computador é uma tabela; no celular, cada linha vira um cartão
 * com rótulo e valor, porque tabela larga não cabe em 375 px sem rolagem lateral.
 */
export function DataTable<T>({ legenda, colunas, linhas, chaveDaLinha, acoes, atualizando = false }: Props<T>) {
  const principal = colunas.find((coluna) => coluna.principal) ?? colunas[0];
  const demais = colunas.filter((coluna) => coluna !== principal);
  const esmaecer = atualizando ? "opacity-60" : "";

  return (
    <div aria-busy={atualizando || undefined} className={`transition-opacity ${esmaecer}`}>
      <div className="hidden overflow-hidden rounded-lg border border-line bg-surface md:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{legenda}</caption>
          <thead>
            <tr className="border-b border-line bg-canvas/60 text-left text-xs font-medium tracking-wide text-muted uppercase">
              {colunas.map((coluna) => (
                <th key={coluna.chave} scope="col" className={`px-4 py-2.5 ${coluna.alinhar === "direita" ? "text-right" : ""}`}>
                  {coluna.titulo}
                </th>
              ))}
              {acoes && (
                <th scope="col" className="px-4 py-2.5 text-right">
                  <span className="sr-only">Ações</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={chaveDaLinha(linha)} className="border-b border-line last:border-b-0 hover:bg-canvas/50">
                {colunas.map((coluna) => (
                  <td
                    key={coluna.chave}
                    className={`px-4 py-3 align-middle tabular-nums ${coluna.alinhar === "direita" ? "text-right" : ""}`}
                  >
                    {coluna.celula(linha)}
                  </td>
                ))}
                {acoes && (
                  <td className="px-4 py-2 text-right">
                    <div className="flex justify-end gap-1">{acoes(linha)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={legenda} className="flex flex-col gap-3 md:hidden">
        {linhas.map((linha) => (
          <li key={chaveDaLinha(linha)} className="rounded-lg border border-line bg-surface p-4">
            <div className="font-medium">{principal.celula(linha)}</div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {demais.map((coluna) => (
                <div key={coluna.chave} className="contents">
                  <dt className="text-muted">{coluna.titulo}</dt>
                  <dd className="text-right tabular-nums">{coluna.celula(linha)}</dd>
                </div>
              ))}
            </dl>
            {acoes && <div className="mt-3 flex gap-2 border-t border-line pt-3">{acoes(linha)}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
