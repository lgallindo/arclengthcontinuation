/**
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getDefaultRamalBaseUrl,
  getDefaultRamalStatusBaseUrl,
  RamalRequestError,
  ramalRequest,
} from "./ramalClient.js";

describe("ramalClient", () => {
  const originalFetch = global.fetch;
  const originalBase = process.env.RAMAL_BASE_URL;
  const originalStatusBase = process.env.RAMAL_STATUS_BASE_URL;

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalBase === undefined) {
      delete process.env.RAMAL_BASE_URL;
    } else {
      process.env.RAMAL_BASE_URL = originalBase;
    }
    if (originalStatusBase === undefined) {
      delete process.env.RAMAL_STATUS_BASE_URL;
    } else {
      process.env.RAMAL_STATUS_BASE_URL = originalStatusBase;
    }
    vi.restoreAllMocks();
  });

  it("defaults the central base URL to loopback", () => {
    delete process.env.RAMAL_BASE_URL;
    expect(getDefaultRamalBaseUrl()).toBe("http://127.0.0.1:8787");
  });

  it("derives docs/status base URL from the central port", () => {
    process.env.RAMAL_BASE_URL = "http://127.0.0.1:8787";
    delete process.env.RAMAL_STATUS_BASE_URL;
    expect(getDefaultRamalStatusBaseUrl()).toBe("http://127.0.0.1:8877");
  });

  it("honors explicit status base URL override", () => {
    process.env.RAMAL_STATUS_BASE_URL = "http://127.0.0.1:9999";
    expect(getDefaultRamalStatusBaseUrl()).toBe("http://127.0.0.1:9999");
  });

  it("posts JSON to the Ramal API", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response);

    const out = await ramalRequest("http://127.0.0.1:8787", "/v0/despachos", {
      method: "POST",
      body: { hello: "world" },
    });

    expect(out).toEqual({ ok: true });
    expect(global.fetch).toHaveBeenCalledWith(
      new URL("/v0/despachos", "http://127.0.0.1:8787/"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ hello: "world" }),
      }),
    );
  });

  it("throws a typed error on non-2xx responses", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => "service unavailable",
    } as Response);

    await expect(
      ramalRequest("http://127.0.0.1:8787", "/health"),
    ).rejects.toBeInstanceOf(RamalRequestError);
  });
});
