"use client";

import { useEffect, useState } from "react";

/**
 * Devolve o valor só depois que ele para de mudar por `atrasoMs`.
 * Usado no filtro por texto, para não chamar a API a cada tecla.
 */
export function useValorComAtraso<T>(valor: T, atrasoMs = 350): T {
  const [estavel, setEstavel] = useState(valor);

  useEffect(() => {
    const temporizador = setTimeout(() => setEstavel(valor), atrasoMs);
    return () => clearTimeout(temporizador);
  }, [valor, atrasoMs]);

  return estavel;
}
