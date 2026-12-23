import { createContext, useContext, useMemo, useState, type PropsWithChildren } from "react";
import type { ActiveMode } from "../navigation/types";

interface ModeContext {
  mode: ActiveMode;
  switchMode: (mode: ActiveMode) => void;
}

const ActiveModeContext = createContext<ModeContext | null>(null);

// Presentation state only. Account permissions must be checked separately.
export function ActiveModeProvider({ children }: PropsWithChildren) {
  const [mode, switchMode] = useState<ActiveMode>("learner");
  const value = useMemo(() => ({ mode, switchMode }), [mode]);
  return <ActiveModeContext.Provider value={value}>{children}</ActiveModeContext.Provider>;
}

export function useActiveMode() {
  const value = useContext(ActiveModeContext);
  if (!value) throw new Error("useActiveMode requires ActiveModeProvider");
  return value;
}
