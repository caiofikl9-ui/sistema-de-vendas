const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inteiro = new Intl.NumberFormat("pt-BR");

/** 1234.5 -> "R$ 1.234,50" */
export function formatarMoeda(valor: number): string {
  return moeda.format(valor);
}

/** 1234.5 -> "1.234,50" (sem o símbolo, para dentro do campo) */
export function formatarDecimal(valor: number): string {
  return decimal.format(valor);
}

/** 1000000 -> "1.000.000" */
export function formatarInteiro(valor: number): string {
  return inteiro.format(valor);
}

/**
 * Conta com dinheiro em centavos inteiros, para não herdar o erro de
 * arredondamento do ponto flutuante (0.1 + 0.2 !== 0.3).
 */
export function paraCentavos(valor: number): number {
  return Math.round(valor * 100);
}

export function deCentavos(centavos: number): number {
  return centavos / 100;
}

/**
 * Máscara de valor: o usuário digita só números e eles entram pela direita.
 * "1" -> 0,01 · "123" -> 1,23 · "123456" -> 1.234,56
 */
export function centavosDigitados(texto: string, maximoDeDigitos = 9): number {
  const digitos = texto.replace(/\D/g, "").slice(-maximoDeDigitos);
  return digitos === "" ? 0 : Number(digitos);
}
