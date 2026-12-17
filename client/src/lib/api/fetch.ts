import { ApiError, toApiError } from "./error";

export type ApiFetchInit = Omit<RequestInit, "body"> & {
  body?: BodyInit | Record<string, unknown> | unknown[] | null;
  query?: Record<string, string | number | boolean | null | undefined>;
};

// Server → backend directly (API_URL is server-only; NEXT_PUBLIC_API_URL is the fallback).
// Browser → this app's route handlers under /api, which talk to the backend.
function getBaseUrl() {
  const baseUrl =
    typeof window === "undefined"
      ? (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL)?.replace(/\/+$/, "")
      : "/api";

  if (!baseUrl) {
    throw new Error("API_URL is not configured");
  }

  return baseUrl;
}

function buildUrl(path: string, query?: ApiFetchInit["query"]) {
  const url = `${getBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  if (!query) return url;

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }

  const qs = params.toString();

  return qs ? `${url}?${qs}` : url;
}

function isJsonBody(body: ApiFetchInit["body"]): body is Record<string, unknown> | unknown[] {
  return (
    body != null &&
    typeof body === "object" &&
    !(body instanceof FormData) &&
    !(body instanceof URLSearchParams) &&
    !(body instanceof Blob) &&
    !(body instanceof ArrayBuffer) &&
    !(body instanceof ReadableStream)
  );
}

export async function apiFetch<T>(
  path: string,
  init: ApiFetchInit = {},
  token?: string,
): Promise<{ body: T; headers: Headers; status: number; }> {
  const { query, body, ...rest } = init;
  const headers = new Headers(rest.headers);

  headers.set("Accept", "application/json");

  if (isJsonBody(body) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(buildUrl(path, query), {
      ...(rest.next ? {} : { cache: "no-store" as const }),
      credentials: "include",
      ...rest,
      headers,
      body: isJsonBody(body) ? JSON.stringify(body) : (body as BodyInit | null | undefined),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Unable to connect to the server.",);
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  const text = await response.text();

  return {
    body: (text ? JSON.parse(text) : undefined) as T,
    headers: response.headers,
    status: response.status,
  };
}
