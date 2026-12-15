import { describe, expect, it } from "vitest";
import { pageTitle } from "../lib/base/page-titles";

describe("pageTitle", () => {
  it("names each signed-in page by its path", () => {
    expect(pageTitle("/platform/acme")).toBe("home");
    expect(pageTitle("/platform/acme/")).toBe("home");
    expect(pageTitle("/platform/acme/projects")).toBe("projects");
    expect(pageTitle("/platform/acme/admin/users")).toBe("users");
  });

  it("names a page's sub-paths after the page", () => {
    expect(pageTitle("/platform/acme/projects/42")).toBe("projects");
    expect(pageTitle("/platform/acme/settings/audit")).toBe("settings");
    expect(pageTitle("/platform/acme/notifications/12")).toBe("notifications");
    expect(pageTitle("/platform/acme/admin/analytics/users")).toBe("analytics");
  });

  it("leaves an unknown page unnamed", () => {
    expect(pageTitle("/platform/acme/nowhere")).toBeNull();
  });
});
