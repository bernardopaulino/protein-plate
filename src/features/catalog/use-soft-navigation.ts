"use client";

import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type SyntheticEvent } from "react";

/**
 * Navegação sem recarregar para os links dos cartões, com um só handler para a lista inteira: um
 * Link do Next por cartão eram 168 componentes a hidratar e a pré-carregar quando entram no ecrã.
 * Aqui pré-carrega-se o alimento quando o rato passa, o dedo toca ou o teclado foca o cartão.
 * Cliques com modificadores (abrir num separador) ficam com o browser.
 */
export function useSoftNavigation() {
  const router = useRouter();
  const prefetched = useRef(new Set<string>());
  const linkOf = (e: SyntheticEvent) =>
    e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-soft-nav]") : null;
  const prefetch = (e: SyntheticEvent) => {
    const href = linkOf(e)?.getAttribute("href");
    if (!href || prefetched.current.has(href)) return;
    prefetched.current.add(href);
    router.prefetch(href);
  };
  const onClick = (e: MouseEvent) => {
    const href = linkOf(e)?.getAttribute("href");
    if (!href || e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };
  return { onClick, onPointerOver: prefetch, onTouchStart: prefetch, onFocus: prefetch };
}
