"use client";

import { createContext, useContext, type ReactNode } from "react";

// Who is looking at a thread's replies and what they may attach, so each
// reply's menu can hide "Block" on the member's own reply and the reply form
// can offer photos and videos only to roles with the media right. The server
// checks both again on every request; this only decides what is shown.

type Viewer = { viewerId?: string; canAttach: boolean };
const ViewerContext = createContext<Viewer>({ canAttach: false });

export function ViewerProvider({
  viewerId,
  canAttach,
  children,
}: Viewer & { children: ReactNode }) {
  return <ViewerContext.Provider value={{ viewerId, canAttach }}>{children}</ViewerContext.Provider>;
}

export const useViewer = (): Viewer => useContext(ViewerContext);
