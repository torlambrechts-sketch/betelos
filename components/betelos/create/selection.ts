"use client";
import { useSyncExternalStore } from "react";

// The row or card last selected on the page (Overview, Columns), so New starts on the level below it (F23, AC103).
// Rows and Cards select through the side window's link (?open=), which the New button reads itself.
let current: string | null = null;
const subs = new Set<() => void>();
export function setNewContext(key: string | null) { current = key; subs.forEach((f) => f()); }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useNewContext = () => useSyncExternalStore(sub, () => current, () => null);
