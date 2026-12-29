import { describe, expect, it } from "vitest";

import { preview } from "./preview";
import { emailTypes } from "./templates";

const app = preview("secret");
const get = (path: string, password = "secret") =>
  app.request(path, { headers: { Authorization: `Basic ${btoa(`congrem:${password}`)}` } });

describe("preview", () => {
  it("asks for the password on every page", async () => {
    for (const path of ["/", "/sign-in-code"]) {
      expect((await app.request(path)).status).toBe(401);
      expect((await get(path, "wrong")).status).toBe(401);
    }
  });

  it("lists every email", async () => {
    const res = await get("/");
    const page = await res.text();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    for (const type of emailTypes) expect(page).toContain(`src="/preview/${type}"`);
  });

  it.each(emailTypes)("shows %s with its sample data", async (type) => {
    const res = await get(`/${type}`);
    const page = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(page).not.toContain("undefined");
    // images sent with an email do not load in a browser
    expect(page).not.toContain("cid:");
  });

  it("answers 404 for an unknown email", async () => {
    expect((await get("/nope")).status).toBe(404);
  });
});
