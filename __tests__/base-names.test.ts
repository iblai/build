import { describe, expect, it } from "vitest";
import {
  NAME_MAX,
  SLUG,
  nameFrom,
  previewSubdomain,
  projectKey,
  slugFrom,
  subdomainProblem,
  uniqueName,
  versionKey,
} from "../lib/base/names";

describe("names Base derives", () => {
  it("names a project after its description's first line, cut on a word", () => {
    expect(nameFrom("a CRM for my bakery.\nWith orders")).toBe("A CRM for my bakery");
    expect(nameFrom("   ")).toBe("Untitled app");
    const long = "a booking site for a small yoga studio with classes teachers prices and a newsletter signup form";
    expect(nameFrom(long)).toBe("A booking site for a small yoga studio with classes teachers…");
    expect(nameFrom(`${long.slice(0, 58)}xyz rest`)).toBe("A booking site for a small yoga studio with classes…");
    expect(nameFrom("x".repeat(80))).toBe(`${"X"}${"x".repeat(59)}…`);
    expect(nameFrom("😀".repeat(70)).endsWith("…")).toBe(true);
  });

  it("numbers a name the owner already uses, and keeps it within the platform's length", () => {
    expect(uniqueName("CRM", [])).toBe("CRM");
    expect(uniqueName("CRM", ["crm", "CRM 2"])).toBe("CRM 3");
    expect(Array.from(uniqueName("x".repeat(400), [])).length).toBeLessThanOrEqual(NAME_MAX);
  });

  it("slugs a name to what hosting accepts", () => {
    expect(slugFrom("Café Orders — v2!")).toBe("cafe-orders-v2");
    expect(slugFrom("日本語")).toBe("app");
    const long = slugFrom("a".repeat(30) + " " + "b".repeat(40));
    expect(long.length).toBeLessThanOrEqual(55);
    expect(SLUG.test(long)).toBe(true);
    // Cut at a whole word, and a single word too long for one is cut where it must be.
    expect(long).toBe("a".repeat(30));
    expect(slugFrom("E2E QA Q1 tip calculator: one page where you enter the bill,…")).toBe("e2e-qa-q1-tip-calculator-one-page-where-you-enter-the");
    expect(slugFrom("x".repeat(70))).toBe("x".repeat(55));
    expect(`${long}-preview`).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/);
  });

  it("generates a preview subdomain that is one DNS label", () => {
    const sub = previewSubdomain("cafe-orders", () => 0.5);
    expect(sub).toBe("cafe-orders-preview-ssssss");
    expect(subdomainProblem(previewSubdomain("a".repeat(55)))).toBeNull();
  });

  it("names what is wrong with a published address", () => {
    expect(subdomainProblem("")).toBe("empty");
    expect(subdomainProblem("Bad_Name")).toBe("format");
    expect(subdomainProblem("-x")).toBe("format");
    expect(subdomainProblem("admin")).toBe("reserved");
    expect(subdomainProblem("my-crm")).toBeNull();
  });

  it("keys a project and its versions in the owner's metadata", () => {
    expect(projectKey(7)).toBe("base:project:7");
    expect(versionKey(7, 3)).toBe("base:version:7:3");
  });
});
