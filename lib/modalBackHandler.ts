"use client";

import { useEffect, useRef } from "react";

const modalBackStack: Array<{ key: string; onClose: () => void }> = [];
let pendingProgrammaticBacks = 0;
let modalPopListenerAttached = false;

function handleGlobalModalPopState() {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks--;
    return;
  }
  const top = modalBackStack[modalBackStack.length - 1];
  if (top) {
    top.onClose();
  }
}

export function useModalBackHandler(isOpen: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;

    if (!modalPopListenerAttached) {
      window.addEventListener("popstate", handleGlobalModalPopState);
      modalPopListenerAttached = true;
    }

    const modalStateKey = "modal_" + Math.random().toString(36).substring(2, 9);
    modalBackStack.push({
      key: modalStateKey,
      onClose: () => onCloseRef.current(),
    });

    try {
      const existingState =
        typeof window.history.state === "object" && window.history.state !== null
          ? window.history.state
          : {};
      window.history.pushState({ ...existingState, __dhuniyaModalKey: modalStateKey }, "");
    } catch {}

    return () => {
      const idx = modalBackStack.findIndex((m) => m.key === modalStateKey);
      if (idx !== -1) modalBackStack.splice(idx, 1);

      try {
        if (window.history.state && window.history.state.__dhuniyaModalKey === modalStateKey) {
          pendingProgrammaticBacks++;
          window.history.back();
        }
      } catch {}
    };
  }, [isOpen]);
}
