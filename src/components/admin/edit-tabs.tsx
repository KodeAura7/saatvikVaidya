"use client";

import { useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type EditTab = {
  id: string;
  label: string;
  content: ReactNode;
  /** Buttons shown at the right of the tab bar while this tab is open. */
  actions?: ReactNode;
};

/**
 * The product edit page as tabs. The tab bar stays in view while the page
 * scrolls, with the open tab's Save / Cancel at its right. Every panel stays
 * mounted (just hidden), so unsaved edits in one tab survive a trip to another.
 */
export function EditTabs({ tabs }: { tabs: EditTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const actions = tabs.find((tab) => tab.id === active)?.actions;
  return (
    <Tabs value={active} onValueChange={setActive} className="mt-4">
      {/* Sticks under the admin header (64 px; plus the nav strip below 1024 px). */}
      <div className="sticky top-32 z-30 -mx-3 flex items-end justify-between gap-3 border-b border-line bg-surface-alt px-3 sm:-mx-5 sm:px-5 lg:top-16 lg:-mx-6 lg:px-6">
        <TabsList className="min-w-0 border-b-0">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {actions && <div className="flex shrink-0 items-center gap-2 py-1.5">{actions}</div>}
      </div>
      {tabs.map((tab) => (
        <TabsContent
          key={tab.id}
          value={tab.id}
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
