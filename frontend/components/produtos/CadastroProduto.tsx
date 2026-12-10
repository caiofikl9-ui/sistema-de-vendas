"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Coluna } from "@/components/ui/DataTable";
import { AvisoDeErro, Badge, Carregando, ErroDeCarga, Vazio } from "@/components/ui/Feedback";
import { Input, IntegerInput, MoneyInput } from "@/components/ui/Input";
import { Card, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useConsulta } from "@/hooks/useConsulta";
import { ApiError, mensagemDeErro } from "@/lib/api/http";
import { produtosApi } from "@/lib/api/recursos";
import type { Produto } from "@/lib/api/tipos";
import { formatarInteiro, formatarMoeda } from "@/lib/format/moeda";

type Erros = { nome?: string; preco?: string; estoque?: string; geral?: string };

const colunas: Coluna<Produto>[] = [
  { chave: "nome", titulo: "Produto", principal: true, celula: (produto) => produto.nome },
  { chave: "codigo", titulo: "Código", celula: (produto) => produto.codProduto },
  { chave: "preco", titulo: "Preço", alinhar: "direita", celula: (produto) => formatarMoeda(produto.preco) },
  {
    chave: "estoque",
    titulo: "Estoque",
    alinhar: "direita",
    celula: (produto) =>
      produto.estoque === 0 ? <Badge tom="perigo">Sem estoque</Badge> : formatarInteiro(produto.estoque),
  },
];

export function CadastroProduto() {
  const toast = useToast();
  const campoNome = useRef<HTMLInputElement>(null);

  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState(0);
  const [estoque, setEstoque] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);

  const lista = useConsulta("produtos", (signal) => produtosApi.listar(signal));

  function validar(): Erros {
    const encontrados: Erros = {};

    if (nome.trim().length < 2) {
      encontrados.nome = "Informe o nome do produto (mínimo de 2 letras).";
    }

    if (estoque === "") {
      encontrados.estoque = "Informe o estoque. Use 0 se ainda não há unidades.";
    } else if (Number(estoque) > 1_000_000) {
      encontrados.estoque = "O estoque máximo é 1.000.000.";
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
      const criado = await produtosApi.criar({ nome: nome.trim(), preco, estoque: Number(estoque) });

      toast.sucesso(`Produto "${criado.nome}" cadastrado.`);
      setNome("");
      setPreco(0);
      setEstoque("");
      lista.recarregar();
      campoNome.current?.focus();
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 400) {
        // A API devolve os erros com o nome de cada campo; cada um aparece no seu lugar.
        setErros({
          nome: falha.campo("nome"),
          preco: falha.campo("preco"),
          estoque: falha.campo("estoque"),
          geral: Object.keys(falha.campos).length === 0 ? falha.message : undefined,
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
      <PageHeader titulo="Cadastro de produtos" descricao="Produtos cadastrados aqui ficam disponíveis para os pedidos." />

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_1fr]">
        <Card titulo="Novo produto">
          <form onSubmit={cadastrar} noValidate className="flex flex-col gap-4 p-4">
            <Input
              ref={campoNome}
              rotulo="Nome"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              erro={erros.nome}
              maxLength={150}
              autoComplete="off"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <MoneyInput rotulo="Preço" valor={preco} aoMudar={setPreco} erro={erros.preco} required />
              <IntegerInput
                rotulo="Estoque"
                valor={estoque}
                aoMudar={setEstoque}
                erro={erros.estoque}
                placeholder="0"
                required
              />
            </div>

            {erros.geral && <AvisoDeErro>{erros.geral}</AvisoDeErro>}

            <Button type="submit" carregando={enviando}>
              Cadastrar produto
            </Button>
          </form>
        </Card>

        <div className="flex flex-col gap-3">
          <h2 className="font-semibold">Produtos cadastrados</h2>

          {lista.erro ? (
            <ErroDeCarga mensagem={lista.erro} aoTentarDeNovo={lista.recarregar} />
          ) : !lista.dados ? (
            <Carregando rotulo="Carregando produtos" />
          ) : lista.dados.length === 0 ? (
            <Vazio titulo="Nenhum produto cadastrado." descricao="O primeiro produto aparece aqui assim que for cadastrado." />
          ) : (
            <DataTable
              legenda="Produtos cadastrados"
              colunas={colunas}
              linhas={lista.dados}
              chaveDaLinha={(produto) => produto.codProduto}
              atualizando={lista.carregando}
            />
          )}
        </div>
      </div>
    </>
  );
}
