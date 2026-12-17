
export type ApiResponse<T> = {
  data: T;
};

export type ApiPaginationMeta = {
  nextCursor: string | null;
  limit: number;
};

export type ApiListResponse<T, M = ApiPaginationMeta> = {
  data: T[];
  meta: M;
};

export type ApiJobAccepted = {
  jobId: string;
  status: "QUEUED";
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details: { path?: string; message?: string; }[];
  };
};
