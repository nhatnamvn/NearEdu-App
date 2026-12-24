import type { ServiceError } from "./errors";

export type AsyncStatus = "idle" | "loading" | "success" | "error";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ServiceError };

export type ServiceResponse<T> = Promise<ServiceResult<T>>;
