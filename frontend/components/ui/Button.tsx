import type { ButtonHTMLAttributes } from "react";

type Variante = "primary" | "secondary" | "ghost" | "danger";
type Tamanho = "md" | "sm";

const base =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap " +
  "transition-colors active:translate-y-px " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0";

const variantes: Record<Variante, string> = {
  primary: "bg-accent text-white hover:bg-accent-strong",
  secondary: "border border-line bg-surface text-ink hover:bg-canvas",
  ghost: "text-accent hover:bg-accent/10",
  danger: "bg-danger text-white hover:bg-danger/90",
};

// 44 px de altura no toque (celular); um pouco mais compacto com mouse.
const tamanhos: Record<Tamanho, string> = {
  md: "h-11 px-4 text-sm sm:h-10",
  sm: "h-11 px-3 text-sm sm:h-9",
};

/** Classes de botão, para usar também em <Link> que tem cara de botão. */
export function estiloDeBotao(variante: Variante = "primary", tamanho: Tamanho = "md", extra = ""): string {
  return `${base} ${variantes[variante]} ${tamanhos[tamanho]} ${extra}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  tamanho?: Tamanho;
  /** Mostra o indicador de espera e bloqueia novos cliques. */
  carregando?: boolean;
};

export function Button({
  variante = "primary",
  tamanho = "md",
  carregando = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...resto
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={estiloDeBotao(variante, tamanho, className)}
      {...resto}
    >
      {carregando && <Girando />}
      {children}
    </button>
  );
}

export function Girando() {
  return (
    <span
      aria-hidden="true"
      className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
