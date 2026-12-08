import { useSyncExternalStore } from 'react';

/* The advertising option cards, package cards and quote form are separate page blocks that share one selection. */
let state = { picked: new Set(['web']), pkg: null };
const subs = new Set();
const set = (next) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};

export const toggle = (id) => {
  const picked = new Set(state.picked);
  picked.has(id) ? picked.delete(id) : picked.add(id);
  set({ picked });
};
export const setPkg = (pkg) => set({ pkg });
export const useAdSelection = () => useSyncExternalStore(subscribe, () => state, () => state);
