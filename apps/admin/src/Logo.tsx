import { logo } from '@bbyo/theme';

/** El símbolo de BBYO, del color del texto que lo rodea. */
export function Simbolo({ alto = 26 }: { alto?: number }) {
  return (
    <svg height={alto} viewBox={`0 0 ${logo.anchoSimbolo} ${logo.alto}`} fill="currentColor" fillRule="evenodd" aria-hidden="true">
      <path d={logo.simbolo} />
    </svg>
  );
}
