import { describe, expect, it } from "vitest";
import { upstreamRoute } from "../lib/api/proxy";

const route = (method: string, path: string, query = "") => upstreamRoute(method, path.split("/").filter(Boolean), new URLSearchParams(query));

describe("what the /api proxy lets through for public profiles (slice 5)", () => {
  it("lets the follows through, for POST and DELETE only, with a checked username", () => {
    expect(route("POST", "v1/follows/negar")).toEqual({ path: "/v1/follows/negar", auth: true });
    expect(route("DELETE", "v1/follows/kian_k.2")).toEqual({ path: "/v1/follows/kian_k.2", auth: true });
    for (const method of ["GET", "PUT", "PATCH"]) expect(route(method, "v1/follows/negar"), method).toBeUndefined();
    for (const path of ["v1/follows", "v1/follows/negar/x", "v1/follows/..", "v1/follows/9lives"]) expect(route("POST", path), path).toBeUndefined();
  });

  it("lets what a person shows through, for GET only, with the kind and the cursor checked", () => {
    expect(route("GET", "v1/users/negar/activity", "kind=reactions&cursor=a&x=1")).toEqual({ path: "/v1/users/negar/activity?kind=reactions&cursor=a", auth: true });
    expect(route("GET", "v1/users/negar/activity", "kind=daily")?.path).toBe("/v1/users/negar/activity?kind=daily");
    expect(route("GET", "v1/users/negar/activity", "kind=other")?.path).toBe("/v1/users/negar/activity");
    expect(route("GET", "v1/users/negar/activity", "cursor=" + "x".repeat(401))?.path).toBe("/v1/users/negar/activity");
    for (const method of ["POST", "PUT", "DELETE"]) expect(route(method, "v1/users/negar/activity"), method).toBeUndefined();
    expect(route("GET", "v1/users/../activity")).toBeUndefined();
  });

  it("lets the suggestions, the page choice and the taste through, each with its one method and no query", () => {
    expect(route("GET", "v1/people/suggestions", "x=1")).toEqual({ path: "/v1/people/suggestions", auth: true });
    expect(route("PUT", "v1/me/visibility", "x=1")).toEqual({ path: "/v1/me/visibility", auth: true });
    expect(route("PUT", "v1/me/taste")).toEqual({ path: "/v1/me/taste", auth: true });
    for (const [method, path] of [["POST", "v1/people/suggestions"], ["GET", "v1/me/visibility"], ["POST", "v1/me/visibility"], ["GET", "v1/me/taste"], ["DELETE", "v1/me/taste"], ["GET", "v1/people"]] as const) {
      expect(route(method, path), `${method} ${path}`).toBeUndefined();
    }
  });

  it("passes the feed's suggest flag only as 1", () => {
    expect(route("GET", "v1/feed", "suggest=1&cursor=x")?.path).toBe("/v1/feed?cursor=x&suggest=1");
    expect(route("GET", "v1/feed", "suggest=0")?.path).toBe("/v1/feed");
  });
});
