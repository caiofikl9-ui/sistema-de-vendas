// CNPJ no formato alfanumérico (IN RFB 2.229/2024): 12 posições com letras ou números
// e 2 dígitos verificadores numéricos. A regra é a mesma do backend, que é quem decide;
// aqui ela serve para avisar o usuário antes de enviar.

const TAMANHO = 14;
const PESOS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Só letras e números, em maiúsculas, no máximo 14. */
export function limparCnpj(valor: string): string {
  return valor
    .replace(/[^0-9a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, TAMANHO);
}

/** Máscara progressiva, para usar enquanto o usuário digita: 11.222.333/0001-81 */
export function formatarCnpj(valor: string): string {
  const c = limparCnpj(valor);

  let resultado = c.slice(0, 2);
  if (c.length > 2) resultado += `.${c.slice(2, 5)}`;
  if (c.length > 5) resultado += `.${c.slice(5, 8)}`;
  if (c.length > 8) resultado += `/${c.slice(8, 12)}`;
  if (c.length > 12) resultado += `-${c.slice(12, 14)}`;

  return resultado;
}

export function cnpjValido(valor: string): boolean {
  const c = limparCnpj(valor);

  if (c.length !== TAMANHO || !/^[0-9A-Z]{12}[0-9]{2}$/.test(c)) {
    return false;
  }

  // "00000000000000" passa na conta, mas não é um CNPJ.
  if ([...c].every((caractere) => caractere === c[0])) {
    return false;
  }

  return digito(c.slice(0, 12)) === Number(c[12]) && digito(c.slice(0, 13)) === Number(c[13]);
}

function digito(posicoes: string): number {
  const deslocamento = PESOS.length - posicoes.length;

  let soma = 0;
  for (let i = 0; i < posicoes.length; i++) {
    // Cada caractere vale o código ASCII menos 48: "0" a "9" valem 0 a 9, "A" vale 17.
    soma += (posicoes.charCodeAt(i) - 48) * PESOS[i + deslocamento];
  }

  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}
