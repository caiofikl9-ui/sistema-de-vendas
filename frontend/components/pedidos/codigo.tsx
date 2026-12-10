import Link from "next/link";
import { ErroDeCarga } from "@/components/ui/Feedback";
import { PageHeader, estiloLink } from "@/components/ui/Layout";

/** Lê o código do pedido da URL. Só aceita inteiro positivo; qualquer outra coisa vira null. */
export function lerCodigoPedido(texto: string): number | null {
  if (!/^[0-9]{1,9}$/.test(texto)) {
    return null;
  }

  const codigo = Number(texto);
  return codigo > 0 ? codigo : null;
}

export function CodigoInvalido() {
  return (
    <>
      <PageHeader titulo="Pedido não encontrado" />
      <ErroDeCarga
        mensagem="O endereço não aponta para um pedido válido."
        acao={
          <Link href="/" className={estiloLink("self-center")}>
            Voltar para os pedidos
          </Link>
        }
      />
    </>
  );
}
