// Wording of the shared address form with PIN code lookup
// (docs/SPEC_REGISTRATION_DR_TALK.md, "PIN code lookup and manual address
// entry").

export const addressLookup = {
  fields: {
    pincode: "PIN Code",
    locality: "Locality / Area / Village",
    city: "City / Town",
    district: "District",
    state: "State",
    chooseState: "Choose a state",
    completeAddress: "Complete Address",
  },
  pinNote: "Location details are filled automatically. You can edit them if needed.",
  pinError: "Enter a 6-digit PIN code.",
  manual: "Enter Address Manually",
  manualNote: "Fill in the location details yourself. We won't change them unless you ask.",
  looking: "Looking up your PIN code…",
  notFound: "We couldn't find this location. Enter your address manually.",
  chooseLocality: "More than one area uses this PIN code. Choose one or type your own.",
  localityListLabel: "Areas for this PIN code",
  replace: {
    title: "Replace your edited location details?",
    keep: "Keep My Details",
    use: "Use Suggested Details",
    suggested: (parts: string) => `Suggested: ${parts}`,
  },
} as const;
