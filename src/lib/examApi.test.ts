import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, getApiUrl } from "./examApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("exam API URL", () => {
  it("uses the relative API path when no API origin is configured", () => {
    expect(getApiUrl("/api/batches", "")).toBe("/api/batches");
  });

  it("joins the API origin and path without duplicate slashes", () => {
    expect(getApiUrl("/api/batches", "https://api.example.com/")).toBe("https://api.example.com/api/batches");
  });

  it("includes the admin session cookie on cross-origin API requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ authenticated: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/api/admin/session");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/session",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("reports an API URL that returns the Static Site HTML instead of JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response("<!doctype html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      }),
    ));

    await expect(apiRequest("/api/batches")).rejects.toThrow("Check VITE_API_BASE_URL");
  });
});
