/**
 * Camada de rede: o único lugar do front que chama fetch.
 *
 * - monta a URL a partir da base configurada e dos filtros;
 * - envia e lê JSON;
 * - transforma qualquer falha em ApiError, com mensagem pronta para a tela.
 *
 * A API responde erros no formato ProblemDetails:
 *   { title, status, detail, errors?: { campo: [mensagens] } }
 */

const URL_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080").replace(/\/+$/, "");

export type ErrosPorCampo = Record<string, string[]>;

export class ApiError extends Error {
  constructor(
    message: string,
    /** Status HTTP. 0 quando a requisição nem chegou ao servidor. */
    readonly status: number,
    /** Erros de validação por campo (resposta 400). */
    readonly campos: ErrosPorCampo = {},
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Primeira mensagem de erro de um campo, se houver. */
  campo(nome: string): string | undefined {
    return this.campos[nome]?.[0];
  }
}

type ValorDeFiltro = string | number | null | undefined;

type Opcoes = {
  filtros?: Record<string, ValorDeFiltro>;
  corpo?: unknown;
  signal?: AbortSignal;
};

async function requisitar<T>(metodo: string, caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const url = new URL(`${URL_BASE}${caminho}`);

  for (const [chave, valor] of Object.entries(opcoes.filtros ?? {})) {
    if (valor !== null && valor !== undefined && valor !== "") {
      url.searchParams.set(chave, String(valor));
    }
  }

  let resposta: Response;

  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: opcoes.corpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
      signal: opcoes.signal,
      cache: "no-store",
    });
  } catch (erro) {
    // Cancelamento não é falha: quem cancelou trata.
    if (erro instanceof DOMException && erro.name === "AbortError") {
      throw erro;
    }

    throw new ApiError("Não foi possível falar com o servidor. Confira se a API está no ar e tente de novo.", 0);
  }

  if (resposta.status === 204) {
    return undefined as T;
  }

  const corpo: unknown = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw paraApiError(resposta.status, corpo);
  }

  return corpo as T;
}

function paraApiError(status: number, corpo: unknown): ApiError {
  const problema = (corpo ?? {}) as { title?: unknown; detail?: unknown; errors?: unknown };

  const campos =
    problema.errors && typeof problema.errors === "object" ? (problema.errors as ErrosPorCampo) : {};

  const primeiraDeCampo = Object.values(campos)[0]?.[0];

  const mensagem =
    // Em erro de validação, a mensagem do campo diz mais que o texto genérico.
    (status === 400 ? primeiraDeCampo : undefined) ??
    (typeof problema.detail === "string" ? problema.detail : undefined) ??
    (typeof problema.title === "string" ? problema.title : undefined) ??
    "Ocorreu um erro inesperado. Tente de novo em instantes.";

  return new ApiError(mensagem, status, campos);
}

export const http = {
  get: <T>(caminho: string, opcoes?: Omit<Opcoes, "corpo">) => requisitar<T>("GET", caminho, opcoes),
  post: <T>(caminho: string, corpo: unknown, opcoes?: Opcoes) => requisitar<T>("POST", caminho, { ...opcoes, corpo }),
  put: <T>(caminho: string, corpo: unknown, opcoes?: Opcoes) => requisitar<T>("PUT", caminho, { ...opcoes, corpo }),
  delete: <T>(caminho: string, opcoes?: Opcoes) => requisitar<T>("DELETE", caminho, opcoes),
};

/** Texto para mostrar ao usuário a partir de qualquer erro capturado. */
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ApiError) {
    return erro.message;
  }

  return "Ocorreu um erro inesperado. Tente de novo em instantes.";
}

export function foiCancelada(erro: unknown): boolean {
  return erro instanceof DOMException && erro.name === "AbortError";
}
