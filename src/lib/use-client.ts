import { useEffect, useState, useSyncExternalStore } from "react";
import { getCurrent, getMode, initializeContext, onModeChange, subscribe, type OrgContext } from "./fdc3";

export function useSelectedClient(): OrgContext | null {
  const [ctx, setCtx] = useState<OrgContext | null>(null);
  useEffect(() => {
    const unsubscribe = subscribe(setCtx);
    void initializeContext();
    setCtx(getCurrent());
    return unsubscribe;
  }, []);
  return ctx;
}

export function useFdc3Mode() {
  useEffect(() => { void initializeContext(); }, []);
  return useSyncExternalStore(onModeChange, getMode, () => "none" as const);
}
