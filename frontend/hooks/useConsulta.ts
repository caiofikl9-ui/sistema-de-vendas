"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { foiCancelada, mensagemDeErro } from "@/lib/api/http";

type Resultado<T> = { chave: string; dados?: T; erro?: string };

type Opcoes = {
  /** Com false, a busca não roda e os dados atuais ficam na tela. */
  ativa?: boolean;
};

/**
 * Busca dados da API e guarda o resultado em estado.
 *
 * `chave` identifica a busca: quando muda (um filtro novo, outro pedido), a busca
 * roda de novo e a anterior é cancelada. Enquanto a nova não chega, os dados
 * antigos continuam disponíveis, para a tela não piscar.
 */
export function useConsulta<T>(chave: string, buscar: (signal: AbortSignal) => Promise<T>, { ativa = true }: Opcoes = {}) {
  const [versao, setVersao] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);

  const chaveAtual = `${chave}#${versao}`;

  // Sempre a versão mais recente de `buscar`, sem fazer o efeito rodar de novo por causa dela.
  const executar = useEffectEvent(buscar);

  useEffect(() => {
    if (!ativa) {
      return;
    }

    const controle = new AbortController();

    executar(controle.signal).then(
      (dados) => {
        if (!controle.signal.aborted) {
          setResultado({ chave: chaveAtual, dados });
        }
      },
      (erro: unknown) => {
        if (!controle.signal.aborted && !foiCancelada(erro)) {
          setResultado({ chave: chaveAtual, erro: mensagemDeErro(erro) });
        }
      },
    );

    // Se a chave mudar ou a tela fechar antes da resposta, a requisição é cancelada.
    return () => controle.abort();
  }, [chaveAtual, ativa]);

  const emDia = resultado?.chave === chaveAtual;

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  /** Troca os dados sem ir ao servidor (ex.: a resposta de uma alteração já traz o novo estado). */
  const definir = useCallback((dados: T) => setResultado({ chave: chaveAtual, dados }), [chaveAtual]);

  return {
    dados: resultado?.dados,
    erro: emDia ? resultado?.erro : undefined,
    carregando: ativa && !emDia,
    recarregar,
    definir,
  };
}
