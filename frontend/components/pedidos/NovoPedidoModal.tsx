"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { AvisoDeErro } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { estiloLink } from "@/components/ui/Layout";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useConsulta } from "@/hooks/useConsulta";
import { ApiError, mensagemDeErro } from "@/lib/api/http";
import { clientesApi, pedidosApi } from "@/lib/api/recursos";
import type { Cliente } from "@/lib/api/tipos";
import { cnpjValido, formatarCnpj, limparCnpj } from "@/lib/format/cnpj";
import { formatarCodigoPedido } from "@/lib/format/data";

/** Quantos clientes a lista mostra de uma vez. O resto aparece ao refinar a busca. */
const MAXIMO_NA_LISTA = 6;

type Props = {
  aberto: boolean;
  aoFechar: () => void;
  /** Cliente já escolhido, quando o modal é aberto a partir do cadastro de clientes. */
  clienteInicial?: Cliente;
};

export function NovoPedidoModal({ aberto, aoFechar, clienteInicial }: Props) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Novo pedido"
      descricao="Escolha o cliente pelo nome ou pelo CNPJ. Os produtos entram na tela seguinte."
    >
      {/* Componente separado: o estado do formulário nasce limpo a cada abertura do modal. */}
      <Formulario aoFechar={aoFechar} clienteInicial={clienteInicial} />
    </Modal>
  );
}

type Erro = { mensagem: string; cnpjSemCadastro?: string };

function Formulario({ aoFechar, clienteInicial }: { aoFechar: () => void; clienteInicial?: Cliente }) {
  const router = useRouter();
  const toast = useToast();
  const clientes = useConsulta("clientes", (signal) => clientesApi.listar(signal));

  const [busca, setBusca] = useState(clienteInicial?.nome ?? "");
  const [escolhido, setEscolhido] = useState<Cliente | undefined>(clienteInicial);
  const [erroDoCampo, setErroDoCampo] = useState<string>();
  const [erro, setErro] = useState<Erro>();
  const [enviando, setEnviando] = useState(false);

  const encontrados = useMemo(() => filtrarClientes(clientes.dados ?? [], busca), [clientes.dados, busca]);
  const visiveis = encontrados.slice(0, MAXIMO_NA_LISTA);
  const escondidos = encontrados.length - visiveis.length;

  function aoDigitar(valor: string) {
    setBusca(pareceCnpj(valor) ? formatarCnpj(valor) : valor);
    setEscolhido(undefined);
    setErroDoCampo(undefined);
    setErro(undefined);
  }

  function escolher(cliente: Cliente) {
    setEscolhido(cliente);
    setErroDoCampo(undefined);
    setErro(undefined);
  }

  /** O CNPJ que vai para a API, ou a mensagem que explica por que ainda não dá para abrir. */
  function cnpjParaAbrir(): { cnpj: string } | { aviso: string } {
    if (escolhido) {
      return { cnpj: escolhido.cnpj };
    }

    // Digitar o CNPJ completo continua valendo, mesmo de cliente que não está na lista:
    // quem diz se ele existe é a API.
    if (cnpjValido(busca)) {
      return { cnpj: limparCnpj(busca) };
    }

    if (busca.trim() === "") {
      return { aviso: "Escolha um cliente da lista ou digite o CNPJ." };
    }

    if (pareceCnpj(busca) && limparCnpj(busca).length === 14) {
      return { aviso: "CNPJ inválido. Confira os 14 caracteres." };
    }

    if (encontrados.length === 1) {
      return { cnpj: encontrados[0].cnpj };
    }

    return encontrados.length > 1
      ? { aviso: "Mais de um cliente com esse nome. Escolha um na lista." }
      : { aviso: "Nenhum cliente com esse nome ou CNPJ." };
  }

  async function abrirPedido(evento: FormEvent) {
    evento.preventDefault();
    setErro(undefined);

    const decisao = cnpjParaAbrir();
    if ("aviso" in decisao) {
      setErroDoCampo(decisao.aviso);
      return;
    }

    setEnviando(true);

    try {
      const pedido = await pedidosApi.criar(decisao.cnpj);
      toast.sucesso(`Pedido ${formatarCodigoPedido(pedido.codPedido)} aberto para ${pedido.cliente.nome}.`);
      aoFechar();
      router.push(`/pedidos/${pedido.codPedido}/editar`);
    } catch (falha) {
      setEnviando(false);

      if (falha instanceof ApiError && falha.status === 400) {
        setErroDoCampo(falha.campo("cnpj") ?? falha.message);
        return;
      }

      setErro({
        mensagem: mensagemDeErro(falha),
        // 422 aqui significa: CNPJ bem formado, mas sem cliente cadastrado.
        cnpjSemCadastro: falha instanceof ApiError && falha.status === 422 ? decisao.cnpj : undefined,
      });
    }
  }

  const semNenhumCliente = clientes.dados?.length === 0;

  return (
    <form onSubmit={abrirPedido} noValidate className="flex flex-col gap-4">
      <Input
        rotulo="Cliente"
        placeholder="Nome ou CNPJ"
        value={busca}
        onChange={(evento) => aoDigitar(evento.target.value)}
        erro={erroDoCampo}
        dica={escolhido ? undefined : "Digite para filtrar e clique no cliente."}
        maxLength={150}
        autoComplete="off"
        spellCheck={false}
        autoFocus
      />

      <div className="flex flex-col gap-2">
        {clientes.erro ? (
          <p className="text-sm text-muted">
            Não foi possível carregar a lista de clientes. Digite o CNPJ completo para abrir o pedido.
          </p>
        ) : !clientes.dados ? (
          <p role="status" className="text-sm text-muted">
            Carregando clientes…
          </p>
        ) : semNenhumCliente ? (
          <p className="text-sm text-muted">
            Nenhum cliente cadastrado ainda.{" "}
            <Link href="/clientes/novo" className={estiloLink()}>
              Cadastrar cliente
            </Link>
          </p>
        ) : visiveis.length === 0 ? (
          // Com o aviso da API na tela (CNPJ sem cadastro), ele já traz o link de cadastro.
          !erro?.cnpjSemCadastro && (
          <p className="text-sm text-muted">
            Nenhum cliente com esse nome ou CNPJ.{" "}
            <Link href={linkDeCadastro(busca)} className={estiloLink()}>
              Cadastrar cliente
            </Link>
          </p>
          )
        ) : (
          <>
            <ul aria-label="Clientes encontrados" className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
              {visiveis.map((cliente) => {
                const selecionado = escolhido?.codCliente === cliente.codCliente;

                return (
                  <li key={cliente.codCliente}>
                    <button
                      type="button"
                      aria-pressed={selecionado}
                      onClick={() => escolher(cliente)}
                      className={
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors " +
                        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent " +
                        (selecionado ? "border-accent bg-accent/5" : "border-line hover:bg-canvas")
                      }
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{cliente.nome}</span>
                        <span className="block text-muted tabular-nums">{formatarCnpj(cliente.cnpj)}</span>
                      </span>
                      {selecionado && <MarcaDeEscolhido />}
                    </button>
                  </li>
                );
              })}
            </ul>
            {escondidos > 0 && (
              <p className="text-sm text-muted">
                {escondidos === 1 ? "Mais 1 cliente." : `Mais ${escondidos} clientes.`} Continue digitando para filtrar.
              </p>
            )}
          </>
        )}
      </div>

      {erro && (
        <AvisoDeErro>
          {erro.mensagem}{" "}
          {erro.cnpjSemCadastro && (
            <Link href={linkDeCadastro(erro.cnpjSemCadastro)} className={estiloLink("text-danger underline")}>
              Cadastrar cliente
            </Link>
          )}
        </AvisoDeErro>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variante="secondary" onClick={aoFechar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" carregando={enviando}>
          {escolhido ? `Abrir pedido para ${primeiroNome(escolhido.nome)}` : "Abrir pedido"}
        </Button>
      </div>
    </form>
  );
}

function MarcaDeEscolhido() {
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-accent">
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8.5l3 3 7-7" />
      </svg>
      Escolhido
    </span>
  );
}

/**
 * Clientes cujo nome contém o texto (sem diferenciar acento nem maiúscula) ou cujo CNPJ
 * contém os caracteres digitados. Como no filtro da lista de pedidos, o CNPJ só entra
 * na busca quando o texto tem algum dígito: "ab" procura só no nome.
 */
function filtrarClientes(clientes: Cliente[], busca: string): Cliente[] {
  const termo = normalizar(busca.trim());
  if (termo === "") {
    return clientes;
  }

  const cnpjBuscado = limparCnpj(busca);
  const buscaNoCnpj = /\d/.test(cnpjBuscado);

  return clientes.filter(
    (cliente) => normalizar(cliente.nome).includes(termo) || (buscaNoCnpj && cliente.cnpj.includes(cnpjBuscado)),
  );
}

function normalizar(texto: string): string {
  // NFD separa a letra do acento; \p{M} são os acentos soltos.
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Começa com dois dígitos e só tem caracteres de CNPJ: recebe a máscara enquanto digita. */
function pareceCnpj(valor: string): boolean {
  return /^\d{2}[0-9A-Za-z./-]*$/.test(valor);
}

/** Link para o cadastro de clientes, com o CNPJ já preenchido quando o texto é um CNPJ. */
function linkDeCadastro(texto: string): string {
  return cnpjValido(texto) ? `/clientes/novo?cnpj=${limparCnpj(texto)}` : "/clientes/novo";
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0];
}
