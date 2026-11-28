"use client";

import { useSyncExternalStore } from "react";

type Position = "off" | "above" | "below";
const listeners = new Set<() => void>();
const choices = new Map<string, Position>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCustomCardChart(scan: string) {
  const key = "traderslink.scanner.card-chart." + scan;
  const value = useSyncExternalStore(subscribe, (): Position => {
    const current = choices.get(key);
    if (current) return current;
    try {
      const saved = localStorage.getItem(key);
      if (saved === "above" || saved === "below") return saved;
    } catch { /* The in-tab preference works without browser storage. */ }
    return "off";
  }, (): Position => "off");
  return [value, (next: Position) => {
    choices.set(key, next);
    try { localStorage.setItem(key, next); } catch { /* Retain the in-tab preference. */ }
    listeners.forEach(listener => listener());
  }] as const;
}

export function CustomCardChartControl({ value, onChange }: { value: Position; onChange: (value: Position) => void }) {
  return <label>Chart section <select value={value} onChange={event => onChange(event.target.value as Position)}>
    <option value="off">Off</option>
    <option value="above">Above stats</option>
    <option value="below">Below stats</option>
  </select></label>;
}
