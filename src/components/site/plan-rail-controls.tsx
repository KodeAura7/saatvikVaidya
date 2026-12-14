"use client";

/** Previous / Next buttons that scroll the plan shelf (`#dt-plan-list`) by one card. */
export function PlanRailControls({ previous, next }: { previous: string; next: string }) {
  const scroll = (dir: 1 | -1) => {
    const list = document.getElementById("dt-plan-list");
    if (!list) return;
    const card = list.querySelector<HTMLElement>(".dtool-plan");
    const step = (card?.offsetWidth ?? list.clientWidth) + 16;
    list.scrollBy({ left: dir * step, behavior: "smooth" });
  };
  return (
    <div className="dt-rail-controls">
      <button type="button" className="dtool-btn" onClick={() => scroll(-1)}>
        {previous}
      </button>
      <button type="button" className="dtool-btn" onClick={() => scroll(1)}>
        {next}
      </button>
    </div>
  );
}
