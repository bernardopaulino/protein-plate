"use client";

import { useRef, useState } from "react";
import { setShowKcalAction } from "@/server/actions/account";

/**
 * "Calorias": desligado por defeito; liga-se aqui e fica na conta. Muda logo no ecrã e volta atrás
 * se não se conseguir guardar (só o pedido mais recente conta).
 */
export function useShowKcal(initial: boolean) {
  const [show, setShow] = useState(initial);
  const latest = useRef(0);
  const toggle = async (next: boolean) => {
    const request = ++latest.current;
    setShow(next);
    let ok = false;
    try {
      ok = (await setShowKcalAction({ show: next })).ok;
    } catch {
      ok = false;
    }
    if (!ok && request === latest.current) setShow(!next);
  };
  return [show, toggle] as const;
}
