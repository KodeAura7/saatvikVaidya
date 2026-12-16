import { describe, expect, it } from "vitest";
import { buildRail, railFormKeys } from "./form-rail";

const forms = [
  { key: "vati-gutika", name: "Vati & Gutika" },
  { key: "churna", name: "Churna" },
  { key: "tablet", name: "Tablet" },
];

describe("form rail", () => {
  it("counts the v10 groups over listed forms and adds a row for a form no group covers", () => {
    const rows = ["vati-gutika", "vati-gutika", "churna", "tablet"].map((formKey) => ({ formKey }));
    expect(buildRail(forms, rows)).toEqual([
      { key: "tabs", name: "Tablets & capsules", count: 2 },
      { key: "powder", name: "Powders", count: 1 },
      { key: "tablet", name: "Tablet", count: 1 },
    ]);
  });

  it("leaves out forms the admin did not list for the page, and empty rows", () => {
    const rows = ["churna", "tablet", "oil-not-listed"].map((formKey) => ({ formKey }));
    const rail = buildRail([forms[1]], rows);
    expect(rail).toEqual([{ key: "powder", name: "Powders", count: 1 }]);
  });

  it("maps a rail key to the listed form keys", () => {
    const rail = buildRail(forms, [{ formKey: "tablet" }, { formKey: "vati-gutika" }]);
    expect(railFormKeys(rail, forms, "tabs")).toEqual(["vati-gutika"]);
    expect(railFormKeys(rail, forms, "tablet")).toEqual(["tablet"]);
    expect(railFormKeys(rail, forms, "nope")).toBeUndefined();
    expect(railFormKeys(rail, forms, undefined)).toBeUndefined();
  });
});
