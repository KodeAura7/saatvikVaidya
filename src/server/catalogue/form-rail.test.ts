import { describe, expect, it } from "vitest";
import { buildRail, railFormKeys } from "./form-rail";

const forms = [
  { key: "tablet", name: "Tablet" },
  { key: "personal-care", name: "Personal Care" },
  { key: "avaleha", name: "Avaleha" },
];

describe("form rail", () => {
  it("lists one row per admin category, in admin order, with counts", () => {
    const rows = ["avaleha", "personal-care", "tablet", "tablet"].map((formKey) => ({ formKey }));
    expect(buildRail(forms, rows)).toEqual([
      { key: "tablet", name: "Tablet", count: 2, icon: null },
      { key: "personal-care", name: "Personal Care", count: 1, icon: null },
      { key: "avaleha", name: "Avaleha", count: 1, icon: null },
    ]);
  });

  it("leaves out categories not listed for the page, and empty ones", () => {
    const rows = ["tablet", "churna"].map((formKey) => ({ formKey }));
    expect(buildRail(forms, rows)).toEqual([{ key: "tablet", name: "Tablet", count: 1, icon: null }]);
  });

  it("maps a rail key to its form key", () => {
    const rail = buildRail(forms, [{ formKey: "tablet" }]);
    expect(railFormKeys(rail, forms, "tablet")).toEqual(["tablet"]);
    expect(railFormKeys(rail, forms, "nope")).toBeUndefined();
    expect(railFormKeys(rail, forms, undefined)).toBeUndefined();
  });
});
