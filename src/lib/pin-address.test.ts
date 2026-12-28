import { describe, expect, it } from "vitest";
import {
  applySuggestion,
  composeAddress,
  createLookupGuard,
  hasEditedDetails,
  isSixDigitPin,
  outcomeFor,
  parsePostalResponse,
  replaceWithSuggestion,
  stateCodeFromName,
  suggestionFor,
  type LocationValues,
  type PinPlace,
} from "./pin-address";

const blank: LocationValues = { locality: "", city: "", district: "", state: "" };

const pune: PinPlace = { locality: "Shivajinagar", city: "Pune City", district: "Pune", state: "MH" };
const deccan: PinPlace = { locality: "Deccan Gymkhana", city: "Pune City", district: "Pune", state: "MH" };

describe("PIN format", () => {
  it("starts a lookup only for exactly six digits", () => {
    expect(isSixDigitPin("411001")).toBe(true);
    for (const bad of ["", "4110", "41100", "4110012", "41100a", " 411001", "411 001", "４１１００１"]) {
      expect(isSixDigitPin(bad), JSON.stringify(bad)).toBe(false);
    }
  });
});

describe("India Post answer", () => {
  const office = (over: Record<string, unknown> = {}) => ({
    Name: "Shivajinagar",
    District: "Pune",
    State: "Maharashtra",
    Block: "Pune City",
    Division: "Pune City East",
    ...over,
  });

  it("reads localities, district, city and state", () => {
    const places = parsePostalResponse([
      { Message: "Number of pincode(s) found:2", Status: "Success", PostOffice: [office(), office({ Name: "Deccan Gymkhana" })] },
    ]);
    expect(places).toEqual([pune, deccan]);
  });

  it("falls back from block to division to district, and skips 'NA'", () => {
    expect(parsePostalResponse([{ PostOffice: [office({ Block: "NA" })] }])[0]?.city).toBe("Pune City East");
    expect(parsePostalResponse([{ PostOffice: [office({ Block: "NA", Division: "" })] }])[0]?.city).toBe("Pune");
  });

  it("drops repeated localities and entries without a name or district", () => {
    const places = parsePostalResponse([
      { PostOffice: [office(), office({ Name: "shivajinagar" }), office({ Name: "" }), office({ District: "NA" }), "x", null] },
    ]);
    expect(places).toHaveLength(1);
  });

  it("returns nothing for 'no records', a null list or any other shape", () => {
    expect(parsePostalResponse([{ Message: "No records found", Status: "404", PostOffice: null }])).toEqual([]);
    for (const odd of [null, undefined, {}, [], [null], ["x"], [{ PostOffice: "x" }], "<html>", 5]) {
      expect(parsePostalResponse(odd)).toEqual([]);
    }
  });

  it("maps the provider's state names, including old and '&' spellings", () => {
    expect(stateCodeFromName("Maharashtra")).toBe("MH");
    expect(stateCodeFromName("Jammu & Kashmir")).toBe("JK");
    expect(stateCodeFromName("Orissa")).toBe("OD");
    expect(stateCodeFromName("Andaman & Nicobar Islands")).toBe("AN");
    expect(stateCodeFromName("Dadra & Nagar Haveli")).toBe("DH");
    expect(stateCodeFromName("Atlantis")).toBe("");
    expect(stateCodeFromName("")).toBe("");
  });
});

describe("suggestions fill untouched fields only", () => {
  it("one match offers every field", () => {
    expect(suggestionFor([pune])).toEqual({
      values: { locality: "Shivajinagar", city: "Pune City", district: "Pune", state: "MH" },
      localities: ["Shivajinagar"],
    });
  });

  it("several localities offer the shared parts and leave the locality to the user", () => {
    const suggestion = suggestionFor([pune, deccan]);
    expect(suggestion.values).toEqual({ city: "Pune City", district: "Pune", state: "MH" });
    expect(suggestion.localities).toEqual(["Shivajinagar", "Deccan Gymkhana"]);
  });

  it("an unknown provider state is not suggested", () => {
    expect(suggestionFor([{ ...pune, state: "" }]).values.state).toBeUndefined();
  });

  it("fills empty untouched fields", () => {
    expect(applySuggestion(blank, {}, suggestionFor([pune]))).toEqual({
      locality: "Shivajinagar",
      city: "Pune City",
      district: "Pune",
      state: "MH",
    });
  });

  it("never overwrites a field the user edited (a corrected city survives)", () => {
    const current = { ...blank, city: "Pune" };
    const next = applySuggestion(current, { city: true }, suggestionFor([pune]));
    expect(next.city).toBe("Pune");
    expect(next.district).toBe("Pune");
    expect(next.locality).toBe("Shivajinagar");
  });

  it("keeps an unlisted village the user typed", () => {
    const current = { ...blank, locality: "Kharadi Gaon" };
    const next = applySuggestion(current, { locality: true }, suggestionFor([pune]));
    expect(next.locality).toBe("Kharadi Gaon");
  });

  it("keeps a state the user chose even when the PIN says otherwise", () => {
    const next = applySuggestion({ ...blank, state: "GJ" }, { state: true }, suggestionFor([pune]));
    expect(next.state).toBe("GJ");
  });

  it("replaces everything only when asked ('Use Suggested Details')", () => {
    const current = { locality: "Kharadi Gaon", city: "Pune", district: "Pune", state: "GJ" };
    expect(replaceWithSuggestion(current, suggestionFor([pune]))).toEqual({
      locality: "Shivajinagar",
      city: "Pune City",
      district: "Pune",
      state: "MH",
    });
    // A field the suggestion leaves out stays as it is.
    expect(replaceWithSuggestion(current, suggestionFor([pune, deccan])).locality).toBe("Kharadi Gaon");
  });
});

describe("PIN changes after edits", () => {
  const edited = { locality: "Kharadi Gaon", city: "Pune", district: "Pune", state: "MH" };

  it("asks only when a suggestion would change details the user edited or saved", () => {
    const suggestion = suggestionFor([{ ...pune, locality: "Hadapsar", city: "Hadapsar", district: "Pune" }]);
    expect(hasEditedDetails(edited, { locality: true, city: true }, suggestion)).toBe(true);
    expect(outcomeFor(edited, { locality: true, city: true }, suggestion)).toEqual({ action: "ask" });
  });

  it("applies without asking when nothing the user edited would change", () => {
    expect(outcomeFor(blank, {}, suggestionFor([pune]))).toEqual({ action: "apply" });
    // Suggested values the user did not touch are simply replaced.
    expect(outcomeFor({ ...edited, city: "Old" }, {}, suggestionFor([pune]))).toEqual({ action: "apply" });
    // An edit equal to the suggestion needs no question.
    expect(outcomeFor({ ...blank, city: "Pune City" }, { city: true }, suggestionFor([pune]))).toEqual({
      action: "apply",
    });
  });

  it("does nothing for an empty suggestion", () => {
    expect(outcomeFor(edited, { city: true }, suggestionFor([]))).toEqual({ action: "none" });
  });
});

describe("late answers", () => {
  it("ignores an answer for a previous PIN", () => {
    const guard = createLookupGuard();
    const first = guard.begin("411001");
    const second = guard.begin("110001");
    expect(first.signal.aborted).toBe(true);
    expect(guard.isCurrent(first.id, "411001")).toBe(false);
    expect(guard.isCurrent(second.id, "110001")).toBe(true);
  });

  it("ignores an answer after the PIN was cleared or the user chose manual entry", () => {
    const guard = createLookupGuard();
    const lookup = guard.begin("411001");
    guard.cancel();
    expect(lookup.signal.aborted).toBe(true);
    expect(guard.isCurrent(lookup.id, "411001")).toBe(false);
  });

  it("an answer for the same PIN with another id is also stale", () => {
    const guard = createLookupGuard();
    const first = guard.begin("411001");
    const again = guard.begin("411001");
    expect(guard.isCurrent(first.id, "411001")).toBe(false);
    expect(guard.isCurrent(again.id, "411001")).toBe(true);
  });
});

describe("printed address", () => {
  it("adds locality, city, district and state after the complete address", () => {
    expect(
      composeAddress({ address: "Flat 4, MG Road", locality: "Shivajinagar", city: "Pune", district: "Pune", state: "MH" }),
    ).toBe("Flat 4, MG Road, Shivajinagar, Pune, Maharashtra");
  });

  it("does not repeat what an older free-text address already says", () => {
    expect(composeAddress({ address: "Flat 4, MG Road, Pune", city: "Pune", district: "Pune", state: "MH" })).toBe(
      "Flat 4, MG Road, Pune, Maharashtra",
    );
  });

  it("copes with missing parts and cuts to the limit", () => {
    expect(composeAddress({ address: "Plot 9", city: null, state: "" })).toBe("Plot 9");
    expect(composeAddress({ address: "", city: "Pune" })).toBe("Pune");
    expect(composeAddress({ address: "x".repeat(400), city: "Pune" }, 300)).toHaveLength(300);
  });
});
