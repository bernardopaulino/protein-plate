"use client";

import { useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { setShowKcalAction } from "@/server/actions/account";

/**
 * "Calorias": off by default; turned on here and stored in the account. Updates the screen at once
 * and rolls back if saving fails (only the latest request counts).
 */
export function useShowKcal(initial: boolean) {
  const [show, setShow] = useState(initial);
  const latest = useRef(0);
  const router = useRouter();
  const toggle = async (next: boolean) => {
    const request = ++latest.current;
    setShow(next);
    let ok = false;
    try {
      ok = (await setShowKcalAction({ show: next })).ok;
    } catch {
      ok = false;
    }
    // Also what "back" would show of this page
    if (ok) router.refresh();
    else if (request === latest.current) setShow(!next);
  };
  return [show, toggle] as const;
}
