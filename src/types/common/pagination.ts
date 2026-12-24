export interface PaginationParams {
  cursor?: string;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: readonly T[];
  nextCursor: string | null;
}
