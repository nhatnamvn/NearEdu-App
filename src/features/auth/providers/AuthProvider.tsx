import { onMutation } from "@/features/notifications/events";
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { createServices, type Services } from "@/services";
import type { ActiveMode } from "@/shared/navigation/types";
import { useActiveMode } from "@/shared/providers/ActiveModeProvider";
import type { OtpChallenge } from "@/types/domain";
import type { ServiceError, ServiceResponse } from "@/types/common";
import type { AuthStatus } from "../utils/destination";

type Registration = { challenge: OtpChallenge; maskedPhone: string; initialMode: ActiveMode };
type AuthState = {
  status: AuthStatus;
  tutorActive: boolean;
  registration?: Registration;
  setRegistration: (registration?: Registration) => void;
  establish: (call: () => ServiceResponse<ActiveMode>) => Promise<ServiceError | undefined>;
  applyMode: (mode: ActiveMode, activated?: boolean) => boolean;
  signOut: () => Promise<ServiceError | undefined>;
  startupError?: string;
  retry: () => void;
};

const ServiceContext = createContext<Services | null>(null);
const AuthContext = createContext<AuthState | null>(null);

export function useServices() {
  const services = useContext(ServiceContext);
  if (!services) throw new Error("Services are unavailable");
  return services;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider is missing");
  return auth;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const { mode, switchMode } = useActiveMode();
  const modeRef = useRef(mode);
  const factory = useRef<Promise<Services> | null>(null);
  const [services, setServices] = useState<Services | null>(null);
  const [status, setStatus] = useState<AuthStatus>("booting");
  const [tutorActive, setTutorActive] = useState(false);
  const [registration, setRegistration] = useState<Registration>();
  const [startupError, setStartupError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => {
    let live = true;
    async function start() {
      try {
        factory.current ??= createServices({ onMutation, getActiveMode: () => modeRef.current }).catch(error => {
          factory.current = null;
          throw error;
        });
        const api = await factory.current;
        if (!live) return;
        setServices(api);
        const account = await api.auth.getCurrentAccount();
        if (!live) return;
        if (!account.ok) {
          if (account.error.code === "UNAUTHORIZED") setStatus("signedOut");
          else setStartupError(account.error.message);
          return;
        }
        const profile = await api.profile.getTutorProfile();
        if (!live) return;
        if (!profile.ok) { setStartupError(profile.error.message); return; }
        setTutorActive(!!profile.data?.activatedAt);
        if (account.data.activeMode === "tutor" && profile.data?.activatedAt) {
          switchMode("tutor");
        }
        setStatus("signedIn");
      } catch {
        if (live) {
          setStartupError("Chưa kết nối được dịch vụ NearEdu. Vui lòng kiểm tra cấu hình ứng dụng.");
        }
      }
    }
    void start();
    return () => { live = false; };
  }, [attempt]);

  async function establish(call: () => ServiceResponse<ActiveMode>) {
    if (!services || pending.current) return;
    pending.current = true;
    setStatus("authenticating");
    try {
      const result = await call();
      if (!result.ok) {
        setStatus("signedOut");
        return result.error;
      }
      const profile = await services.profile.getTutorProfile();
      setRegistration(undefined);
      modeRef.current = result.data;
      switchMode(result.data);
      if (!profile.ok) {
        setStartupError(profile.error.message);
        setStatus("booting");
        return;
      }
      setTutorActive(!!profile.data?.activatedAt);
      setStatus("signedIn");
    } catch {
      setStatus("signedOut");
      throw new Error("Không thể hoàn tất xác thực.");
    } finally { pending.current = false; }
  }

  function applyMode(next: ActiveMode, activated?: boolean) {
    if (pending.current || status !== "signedIn") return false;
    if (activated !== undefined) setTutorActive(activated);
    modeRef.current = next;
    switchMode(next);
    return true;
  }

  async function signOut() {
    if (!services || pending.current) return;
    pending.current = true;
    try {
      const result = await services.auth.logout();
      if (!result.ok && result.error.code !== "UNAUTHORIZED") return result.error;
      setRegistration(undefined);
      setTutorActive(false);
      setStatus("signedOut");
      modeRef.current = "learner";
      switchMode("learner");
    } finally { pending.current = false; }
  }

  return (
    <ServiceContext.Provider value={services}>
      <AuthContext.Provider value={{ status, tutorActive, registration, setRegistration, establish, signOut, applyMode,
        startupError, retry: () => { setStartupError(undefined); setAttempt(value => value + 1); } }}>
        {children}
      </AuthContext.Provider>
    </ServiceContext.Provider>
  );
}
