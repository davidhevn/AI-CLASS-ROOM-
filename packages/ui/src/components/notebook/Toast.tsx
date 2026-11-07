"use client";

import { useEffect, useState } from "react";

let emitFn: ((msg: string) => void) | null = null;

export function showToast(msg: string) {
  emitFn?.(msg);
}

export function Toast() {
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    emitFn = (m: string) => {
      setMsg(m);
      const t = setTimeout(() => setMsg(null), 2400);
      return () => clearTimeout(t);
    };
    return () => {
      emitFn = null;
    };
  }, []);

  return (
    <output
      aria-live="polite"
      aria-atomic="true"
      className={`fixed bottom-4 right-4 bg-elevated dark:bg-border-strong text-fg px-4 py-2 rounded-lg shadow-lg border border-border-subtle z-50 transition-[transform,opacity] duration-300 ${
        msg
          ? "translate-y-0 opacity-100"
          : "translate-y-20 opacity-0 pointer-events-none"
      }`}
    >
      {msg ?? ""}
    </output>
  );
}
