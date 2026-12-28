import { useState } from "react";

export function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export function useLocalList(key) {
  const [list, setList] = useState(() => readList(key));
  function save(next) {
    setList(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* Private browsing can restrict storage. Keep the current selection in memory. */ }
  }
  return [list, save];
}

