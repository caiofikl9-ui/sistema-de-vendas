import Link from "next/link";
import { PageHeader, estiloLink } from "@/components/ui/Layout";

export default function NaoEncontrada() {
  return (
    <>
      <PageHeader titulo="Página não encontrada" descricao="O endereço digitado não existe neste sistema." />
      <Link href="/" className={estiloLink()}>
        Voltar para os pedidos
      </Link>
    </>
  );
}
