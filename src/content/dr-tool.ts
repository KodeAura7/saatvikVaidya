// Strings for /dr-tool (UI only for now; plans, preview and login come later).

import type { LineIconId } from "@/components/site/line-icon";

export const drTool = {
  metaTitle: "Dr. Tool",
  metaDescription: "Practice software for Ayurveda clinics: appointments, prescriptions, billing and more, on an annual plan.",
  hero: {
    kicker: "Practice software / Annual membership",
    title: "Dr. Tool",
    body: "Explore OPD, therapy and hospital workflows. This release is a training workspace with fictional records, not a live patient-record system.",
    open: "Open practice desk",
    walkthrough: "Watch free walkthrough",
    login: "Member / demo login",
    startLabel: "Clinic plans from",
    startPrice: "₹3,000",
    startUnit: "per clinic / year",
  },
  plans: {
    kicker: "Annual plans",
    title: "Choose your practice size",
    help: "Compare three plans. Scroll or use the buttons to see more.",
    previous: "Previous plan",
    next: "Next plan",
    listLabel: "Dr. Tool plans",
    perYear: "/ year",
    standard: "Standard annual rate",
    off: (n: number) => `${n}% OFF`,
    choose: "Choose plan",
    foot: "Introductory comparison against planned standard annual rates, not a previous selling price. Confirm final taxes, team seats, renewal terms and availability before paying.",
    items: [
      {
        key: "clinic",
        icon: "clinic",
        name: "Clinic Desk",
        seats: "1–2 doctors",
        was: "₹10,000",
        price: "₹3,000",
        off: 70,
        who: "For an outpatient clinic",
        features: ["OPD queue & appointment desk", "Prescription review & pharmacy handoff", "Clinic billing & consult flow"],
      },
      {
        key: "therapy",
        icon: "calendar",
        name: "Therapy Centre",
        seats: "2–3 doctors · up to 6 therapists",
        was: "₹10,000",
        price: "₹5,000",
        off: 50,
        who: "For a day-care or Panchakarma centre",
        solid: true,
        features: ["Clinic Desk workflows", "Therapy room scheduling", "Start, pause & close session logs"],
      },
      {
        key: "hospital",
        icon: "bed",
        name: "Hospital Suite",
        seats: "5–10 doctors · up to 20 therapists",
        was: "₹1,00,000",
        price: "₹10,000",
        off: 90,
        who: "For a hospital with wards",
        features: ["Therapy Centre workflows", "IPD ward and bed assignment", "Pharmacy dispensing handoff"],
      },
    ] satisfies {
      key: string;
      icon: LineIconId;
      name: string;
      seats: string;
      who: string;
      was: string;
      price: string;
      off: number;
      solid?: boolean;
      features: string[];
    }[],
  },
  show: {
    kicker: "Dr. Tool in practice",
    title: "A shift at the clinic",
    body: "Try the sample desk for 30 seconds. Your live clinic records are never part of this preview.",
    rule: "Preview · Sign in · Choose your plan",
    boardKicker: "No sign-in required",
    boardTitle: "Try the clinic desk",
    boardBody: "Call a sample OPD patient, start a therapy timer or try a pharmacy handoff. Your 30 seconds start when you open the desk.",
    start: "Start 30-second preview",
  },
  library: {
    kicker: "Practice modules",
    title: "Explore the desks",
    items: [
      { key: "opd", icon: "clinic", title: "OPD front desk", sub: "Appointment queue" },
      { key: "therapy", icon: "clock", title: "Therapy room", sub: "Therapist time log" },
      { key: "ipd", icon: "bed", title: "IPD ward", sub: "Bed assignment" },
      { key: "pharmacy", icon: "pill", title: "Pharmacy", sub: "Dispensing handoff" },
      { key: "rx", icon: "doc", title: "Prescriptions", sub: "Prescription handoff" },
      { key: "video", icon: "video", title: "Video consults", sub: "Virtual waiting room" },
      { key: "billing", icon: "receipt", title: "Billing", sub: "Clinic billing desk" },
    ] satisfies { key: string; icon: LineIconId; title: string; sub: string }[],
  },
} as const;
