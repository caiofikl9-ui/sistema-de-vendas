"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { AvisoDeErro } from "@/components/ui/Feedback";
import { CnpjInput } from "@/components/ui/Input";
import { estiloLink } from "@/components/ui/Layout";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ApiError, mensagemDeErro } from "@/lib/api/http";
import { pedidosApi } from "@/lib/api/recursos";
import { cnpjValido } from "@/lib/format/cnpj";
import { formatarCodigoPedido } from "@/lib/format/data";

type Props = {
  aberto: boolean;
  aoFechar: () => void;
};

export function NovoPedidoModal({ aberto, aoFechar }: Props) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Novo pedido"
      descricao="Informe o CNPJ de um cliente já cadastrado. Os produtos entram na tela seguinte."
    >
      {/* Componente separado: o estado do formulário nasce limpo a cada abertura do modal. */}
      <Formulario aoFechar={aoFechar} />
    </Modal>
  );
}

function Formulario({ aoFechar }: { aoFechar: () => void }) {
  const router = useRouter();
  const toast = useToast();

  const [cnpj, setCnpj] = useState("");
  const [erroDoCampo, setErroDoCampo] = useState<string>();
  const [erro, setErro] = useState<{ mensagem: string; clienteNaoCadastrado: boolean }>();
  const [enviando, setEnviando] = useState(false);

  async function abrirPedido(evento: FormEvent) {
    evento.preventDefault();
    setErro(undefined);

    if (!cnpjValido(cnpj)) {
      setErroDoCampo("CNPJ inválido. Confira os 14 caracteres.");
      return;
    }

    setEnviando(true);

    try {
      const pedido = await pedidosApi.criar(cnpj);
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
        clienteNaoCadastrado: falha instanceof ApiError && falha.status === 422,
      });
    }
  }

  return (
    <form onSubmit={abrirPedido} noValidate className="flex flex-col gap-5">
      <CnpjInput
        rotulo="CNPJ do cliente"
        valor={cnpj}
        aoMudar={(valor) => {
          setCnpj(valor);
          setErroDoCampo(undefined);
        }}
        erro={erroDoCampo}
        autoFocus
        required
      />

      {erro && (
        <AvisoDeErro>
          {erro.mensagem}{" "}
          {erro.clienteNaoCadastrado && (
            <Link href="/clientes/novo" className={estiloLink("text-danger underline")}>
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
          Abrir pedido
        </Button>
      </div>
    </form>
  );
}
