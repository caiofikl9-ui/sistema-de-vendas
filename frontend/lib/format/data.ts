const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

// A API manda a data sem fuso ("2026-12-10T12:47:45"), no horário do servidor.
// new Date() lê esse formato como horário local, que é o que queremos mostrar.

/** "2026-12-10T12:47:45" -> "10/12/2026" */
export function formatarData(iso: string): string {
  return data.format(new Date(iso));
}

/** "2026-12-10T12:47:45" -> "10/12/2026, 12:47" */
export function formatarDataHora(iso: string): string {
  return dataHora.format(new Date(iso));
}

/** Código do pedido com zeros à esquerda: 7 -> "#00007" */
export function formatarCodigoPedido(codPedido: number): string {
  return `#${String(codPedido).padStart(5, "0")}`;
}
