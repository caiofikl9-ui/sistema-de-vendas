import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { centavosDigitados, deCentavos, formatarDecimal } from "@/lib/format/moeda";
import { formatarCnpj } from "@/lib/format/cnpj";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string;
  /** Esconde o rótulo da vista, mas mantém para leitor de tela (ex.: campo dentro de tabela). */
  rotuloOculto?: boolean;
  erro?: string;
  dica?: string;
  /** Texto fixo antes do valor, como "R$". */
  prefixo?: ReactNode;
  ref?: Ref<HTMLInputElement>;
};

export function Input({ rotulo, rotuloOculto = false, erro, dica, prefixo, id, className = "", ref, ...resto }: Props) {
  const idGerado = useId();
  const campoId = id ?? idGerado;
  const mensagemId = `${campoId}-mensagem`;
  const temMensagem = Boolean(erro || dica);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={campoId} className={rotuloOculto ? "sr-only" : "text-sm font-medium text-ink"}>
        {rotulo}
      </label>

      <div className="relative">
        {prefixo && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted"
          >
            {prefixo}
          </span>
        )}

        <input
          ref={ref}
          id={campoId}
          aria-invalid={erro ? true : undefined}
          aria-describedby={temMensagem ? mensagemId : undefined}
          className={
            "h-11 w-full rounded-md border bg-surface px-3 text-sm text-ink tabular-nums placeholder:text-muted/70 sm:h-10 " +
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent " +
            "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted " +
            (prefixo ? "pl-10 " : "") +
            (erro ? "border-danger" : "border-line")
          }
          {...resto}
        />
      </div>

      {erro ? (
        <p id={mensagemId} role="alert" className="text-sm text-danger">
          {erro}
        </p>
      ) : dica ? (
        <p id={mensagemId} className="text-sm text-muted">
          {dica}
        </p>
      ) : null}
    </div>
  );
}

type PropsCnpj = Omit<Props, "value" | "onChange" | "type" | "maxLength"> & {
  valor: string;
  aoMudar: (valorComMascara: string) => void;
};

/** Campo de CNPJ: aplica a máscara 00.000.000/0000-00 enquanto o usuário digita. */
export function CnpjInput({ valor, aoMudar, ...resto }: PropsCnpj) {
  return (
    <Input
      {...resto}
      type="text"
      inputMode="text"
      autoCapitalize="characters"
      autoComplete="off"
      spellCheck={false}
      placeholder="00.000.000/0000-00"
      maxLength={18}
      value={valor}
      onChange={(evento) => aoMudar(formatarCnpj(evento.target.value))}
    />
  );
}

type PropsDinheiro = Omit<Props, "value" | "onChange" | "type" | "prefixo"> & {
  /** Em reais. */
  valor: number;
  aoMudar: (valor: number) => void;
};

/** Campo de valor em reais: os números entram pela direita, como em maquininha de cartão. */
export function MoneyInput({ valor, aoMudar, ...resto }: PropsDinheiro) {
  return (
    <Input
      {...resto}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      prefixo="R$"
      value={formatarDecimal(valor)}
      onChange={(evento) => aoMudar(deCentavos(centavosDigitados(evento.target.value)))}
      // Seleciona tudo ao entrar: digitar substitui o valor em vez de emendar nele.
      onFocus={(evento) => {
        evento.target.select();
        resto.onFocus?.(evento);
      }}
    />
  );
}

type PropsInteiro = Omit<Props, "value" | "onChange" | "type"> & {
  /** Texto, para o campo poder ficar vazio enquanto o usuário digita. */
  valor: string;
  aoMudar: (valor: string) => void;
  maximoDeDigitos?: number;
};

/** Campo de número inteiro (quantidade, estoque): aceita só dígitos. */
export function IntegerInput({ valor, aoMudar, maximoDeDigitos = 7, ...resto }: PropsInteiro) {
  return (
    <Input
      {...resto}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={valor}
      onChange={(evento) => aoMudar(evento.target.value.replace(/\D/g, "").slice(0, maximoDeDigitos))}
      onFocus={(evento) => {
        evento.target.select();
        resto.onFocus?.(evento);
      }}
    />
  );
}
