// One place that can hold back in-app navigation while a page has unsaved
// edits. A page with edits registers a guard; code that moves to another
// address (filters, search, paging) calls guardNavigation(go) instead of
// going straight away. With no guard registered, go() runs at once.

type Guard = (proceed: () => void) => void;

let guard: Guard | null = null;

export function registerNavigationGuard(next: Guard | null) {
  guard = next;
}

export function guardNavigation(go: () => void) {
  if (guard) guard(go);
  else go();
}
