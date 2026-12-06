'use client';

import { useSyncExternalStore } from 'react';

/**
 * Sprawdzian: which words were already asked, kept in localStorage so the "Sprawdzone: N z M"
 * count and the next round's pick survive a reload. Per browser, not per account — word ids are
 * unique across students, so a shared browser only sees its own student's words counted.
 */
const STORAGE_KEY = 'angleo-quiz-asked';
const EMPTY: ReadonlySet<number> = new Set();

let asked: ReadonlySet<number> | undefined;
const listeners = new Set<() => void>();

function read(): ReadonlySet<number> {
  if (asked) return asked;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    asked = new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'number') : []);
  } catch {
    asked = new Set();
  }
  return asked;
}

export function setAskedWords(next: ReadonlySet<number>) {
  asked = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
    // Private mode etc. — still counted until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAskedWords(): ReadonlySet<number> {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
