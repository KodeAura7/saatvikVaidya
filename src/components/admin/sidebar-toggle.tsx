"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

const KEY = "admin-sidebar-collapsed";

/** Hides or shows the admin sidebar (desktop only); remembered in this browser. */
export function SidebarToggle() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved choice after mount to match server HTML
    setCollapsed(localStorage.getItem(KEY) === "1");
  }, []);

  useEffect(() => {
    const area = document.querySelector("[data-admin-area]");
    if (collapsed) area?.setAttribute("data-sidebar", "collapsed");
    else area?.removeAttribute("data-sidebar");
  }, [collapsed]);

  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Show sidebar" : "Hide sidebar";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={collapsed}
      onClick={() => {
        const next = !collapsed;
        setCollapsed(next);
        localStorage.setItem(KEY, next ? "1" : "0");
      }}
      className="hidden size-10 place-items-center rounded-md text-ink/80 hover:bg-surface-alt hover:text-brand lg:grid"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
