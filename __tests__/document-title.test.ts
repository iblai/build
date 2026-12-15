import { describe, expect, it } from "vitest";
import { titleHold } from "../lib/use-document-title";

describe("titleHold", () => {
  it("takes the title and hands back the one it replaced (SESSION-04)", () => {
    const doc = { title: "Home · Base" };
    const hold = titleHold(doc, "This platform didn’t open · Base");
    hold.apply();
    expect(doc.title).toBe("This platform didn’t open · Base");
    hold.release();
    expect(doc.title).toBe("Home · Base");
  });

  it("keeps its title when the route writes its own, and hands that one back (PROJ-12)", () => {
    const doc = { title: "Projects · Base" };
    const hold = titleHold(doc, "Hello · Base");
    hold.apply();
    doc.title = "Project · Base";
    hold.apply();
    expect(doc.title).toBe("Hello · Base");
    hold.release();
    expect(doc.title).toBe("Project · Base");
  });

  it("leaves a title written after it, when released", () => {
    const doc = { title: "Project · Base" };
    const hold = titleHold(doc, "Hello · Base");
    hold.apply();
    doc.title = "Projects · Base";
    hold.release();
    expect(doc.title).toBe("Projects · Base");
  });

  it("writes nothing while the route's title is away, so the page never gets a second one (PROJ-12)", () => {
    const doc = { title: "" };
    let present = false;
    const hold = titleHold(doc, "Hello · Base", () => present);
    hold.apply();
    expect(doc.title).toBe("");
    present = true;
    doc.title = "Project · Base";
    hold.apply();
    expect(doc.title).toBe("Hello · Base");
    hold.release();
    expect(doc.title).toBe("Project · Base");
  });

  it("never hands back an empty title", () => {
    const doc = { title: "Project · Base" };
    const hold = titleHold(doc, "Hello · Base");
    hold.apply();
    doc.title = "";
    hold.apply();
    hold.release();
    expect(doc.title).toBe("Project · Base");
  });
});
