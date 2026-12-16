"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type EditTab = { id: string; label: string; content: ReactNode };

/**
 * The product edit page as tabs. Every panel stays mounted (just hidden), so
 * unsaved edits in one tab survive a trip to another.
 */
export function EditTabs({ tabs }: { tabs: EditTab[] }) {
  return (
    <Tabs defaultValue={tabs[0]?.id} className="mt-6">
      <TabsList>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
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
