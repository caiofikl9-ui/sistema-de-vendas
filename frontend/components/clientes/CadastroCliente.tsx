"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Coluna } from "@/components/ui/DataTable";
import { AvisoDeErro, Carregando, ErroDeCarga, Vazio } from "@/components/ui/Feedback";
import { CnpjInput, Input } from "@/components/ui/Input";
import { NovoPedidoModal } from "@/components/pedidos/NovoPedidoModal";
import { Card, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useConsulta } from "@/hooks/useConsulta";
import { ApiError, mensagemDeErro } from "@/lib/api/http";
import { clientesApi } from "@/lib/api/recursos";
import type { Cliente } from "@/lib/api/tipos";
import { cnpjValido, formatarCnpj } from "@/lib/format/cnpj";
import { formatarData } from "@/lib/format/data";

type Erros = { cnpj?: string; nome?: string; email?: string; geral?: string };

const colunas: Coluna<Cliente>[] = [
  { chave: "nome", titulo: "Cliente", principal: true, celula: (cliente) => cliente.nome },
  { chave: "cnpj", titulo: "CNPJ", celula: (cliente) => formatarCnpj(cliente.cnpj) },
  { chave: "email", titulo: "E-mail", celula: (cliente) => <span className="break-all">{cliente.email}</span> },
  { chave: "cadastro", titulo: "Cadastro", celula: (cliente) => formatarData(cliente.dataCadastro) },
];

// Checagem simples de formato. A validação que vale é a do servidor.
const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Props = {
  /** CNPJ vindo do novo pedido ("Cadastrar cliente"): o campo já começa preenchido. */
  cnpjInicial?: string;
};

export function CadastroCliente({ cnpjInicial }: Props) {
  const toast = useToast();
  const campoCnpj = useRef<HTMLInputElement>(null);

  const [cnpj, setCnpj] = useState(() => formatarCnpj(cnpjInicial ?? ""));
  const [clienteDoPedido, setClienteDoPedido] = useState<Cliente>();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);

  const lista = useConsulta("clientes", (signal) => clientesApi.listar(signal));

  function validar(): Erros {
    const encontrados: Erros = {};

    if (!cnpjValido(cnpj)) {
      encontrados.cnpj = "CNPJ inválido. Confira os 14 caracteres.";
    }

    if (nome.trim().length < 2) {
      encontrados.nome = "Informe o nome do cliente (mínimo de 2 letras).";
    }

    if (!FORMATO_DE_EMAIL.test(email.trim())) {
      encontrados.email = "Informe um e-mail válido, como nome@empresa.com.br.";
    }

    return encontrados;
  }

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault();

    const encontrados = validar();
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) {
      return;
    }

    setEnviando(true);

    try {
      const criado = await clientesApi.criar({ cnpj, nome: nome.trim(), email: email.trim() });

      toast.sucesso(`Cliente "${criado.nome}" cadastrado.`);
      setCnpj("");
      setNome("");
      setEmail("");
      lista.recarregar();
      campoCnpj.current?.focus();
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 409) {
        // CNPJ repetido: o erro pertence ao campo do CNPJ.
        setErros({ cnpj: falha.message });
      } else if (falha instanceof ApiError && falha.status === 400) {
        const semCampo = Object.keys(falha.campos).length === 0;
        setErros({
          // O dígito verificador errado chega sem nome de campo; é do CNPJ.
          cnpj: falha.campo("cnpj") ?? (semCampo ? falha.message : undefined),
          nome: falha.campo("nome"),
          email: falha.campo("email"),
        });
      } else {
        setErros({ geral: mensagemDeErro(falha) });
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <PageHeader
        titulo="Cadastro de clientes"
        descricao="Para abrir um pedido, o cliente precisa estar cadastrado aqui. Cada CNPJ entra uma vez só."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
        <Card titulo="Novo cliente">
          <form onSubmit={cadastrar} noValidate className="flex flex-col gap-4 p-4">
            <CnpjInput ref={campoCnpj} rotulo="CNPJ" valor={cnpj} aoMudar={setCnpj} erro={erros.cnpj} required />
            <Input
              rotulo="Nome"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              erro={erros.nome}
              maxLength={150}
              autoComplete="organization"
              required
            />
            <Input
              rotulo="E-mail"
              type="email"
              inputMode="email"
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
              erro={erros.email}
              maxLength={254}
              autoComplete="email"
              required
            />

            {erros.geral && <AvisoDeErro>{erros.geral}</AvisoDeErro>}

            <Button type="submit" carregando={enviando}>
              Cadastrar cliente
            </Button>
          </form>
        </Card>

        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Clientes cadastrados</h2>

          {lista.erro ? (
            <ErroDeCarga mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />
          ) : !lista.dados ? (
            <Carregando rotulo="Carregando clientes" />
          ) : lista.dados.length === 0 ? (
            <Vazio titulo="Nenhum cliente cadastrado." descricao="O primeiro cliente aparece aqui assim que for cadastrado." />
          ) : (
            <DataTable
              legenda="Clientes cadastrados"
              colunas={colunas}
              linhas={lista.dados}
              chaveDaLinha={(cliente) => cliente.codCliente}
              atualizando={lista.carregando}
              acoes={(cliente) => (
                <Button variante="ghost" tamanho="sm" onClick={() => setClienteDoPedido(cliente)}>
                  Novo pedido
                  <span className="sr-only"> para {cliente.nome}</span>
                </Button>
              )}
            />
          )}
        </div>
      </div>

      <NovoPedidoModal
        aberto={clienteDoPedido !== undefined}
        aoFechar={() => setClienteDoPedido(undefined)}
        clienteInicial={clienteDoPedido}
      />
    </>
  );
}
