export type EntityId = string;
/** ISO 8601 instant with offset. Normalize to UTC at the adapter boundary. */
export type ISODateTime = string;
/** YYYY-MM-DD in Asia/Ho_Chi_Minh. */
export type DateOnly = string;
/** Local HH:mm in Asia/Ho_Chi_Minh. */
export type TimeOnly = string;
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Whole Vietnamese dong. */
export type Vnd = number;
export type Meters = number;
export type Minutes = number;

/** Half-open interval [startAt, endAt). */
export interface TimeInterval {
  startAt: ISODateTime;
  endAt: ISODateTime;
}

/** Opaque revision supplied by the adapter. */
export interface Versioned {
  readonly version: string;
}

export interface MutationInput {
  /** Reuse for retries of the same operation. */
  readonly requestId: string;
  expectedVersion?: Versioned["version"];
}
