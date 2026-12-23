export type ServiceErrorCode =
  | "NETWORK_ERROR"
  | "OFFLINE"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "SLOT_CONFLICT"
  | "DUPLICATE_BOOKING"
  | "PRICE_CHANGED"
  | "INVALID_STATE"
  | "REPUTATION_BLOCKED"
  | "ALREADY_REVIEWED"
  | "OUT_OF_RANGE"
  | "TOO_EARLY"
  | "UNKNOWN_ERROR";

export interface ServiceError {
  code: ServiceErrorCode;
  message: string;
  fieldErrors?: Readonly<Record<string, readonly string[]>>;
  retryable: boolean;
}
