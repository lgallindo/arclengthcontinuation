/**
 * Thin HTTP client for Ramal central.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
export interface RamalRequestOptions {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
}

export class RamalRequestError extends Error {
  status: number;
  response?: string;

  constructor(status: number, response?: string) {
    super(
      response
        ? `Ramal request failed: ${status} - ${response}`
        : `Ramal request failed: ${status}`,
    );
    this.name = "RamalRequestError";
    this.status = status;
    this.response = response;
  }
}

export function getDefaultRamalBaseUrl(): string {
  return process.env.RAMAL_BASE_URL?.trim() || "http://127.0.0.1:8787";
}

export function getDefaultRamalStatusBaseUrl(): string {
  const explicit = process.env.RAMAL_STATUS_BASE_URL?.trim();
  if (explicit) {
    return explicit;
  }
  const base = getDefaultRamalBaseUrl();
  if (base.includes(":8787")) {
    return base.replace(":8787", ":8877");
  }
  return base;
}

export async function ramalRequest<T = unknown>(
  baseUrl: string,
  path: string,
  options: RamalRequestOptions = {},
): Promise<T> {
  const { method = "GET", body } = options;
  const url = new URL(path, ensureTrailingSlash(baseUrl));
  const response = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new RamalRequestError(response.status, await response.text());
  }

  return (await response.json()) as T;
}

function ensureTrailingSlash(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}
