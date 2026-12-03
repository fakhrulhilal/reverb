import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { CellKind } from "./protocol";

interface CellRef {
  id: string;
  kind: CellKind;
}

/** Reads the tab a cell names, if any. Pass a function defined outside the component, so it stays the same. */
export type TabNamed<T> = (cell: T) => string | null | undefined;

export interface CellTabs {
  /** The tab names in the order they first appear. Empty when no cell names a tab. */
  names: string[];
  /** The tab a cell belongs to, or null for cells shown on every tab. */
  tabOf: (cellId: string) => string | null;
}

/**
 * A cell with a tab starts that tab, and the cells after it belong to it up to the next cell that names a tab. Cells
 * above the first tab, and the setup and types cells, belong to no tab and show on every one.
 */
export function cellTabs<T extends CellRef>(cells: readonly T[], tabNamed: TabNamed<T>): CellTabs {
  const names: string[] = [];
  const owner = new Map<string, string>();
  let current: string | null = null;
  for (const cell of cells) {
    if (cell.kind === "setup" || cell.kind === "types") continue;
    const named = tabNamed(cell);
    if (named) {
      current = named;
      if (!names.includes(current)) names.push(current);
    }
    if (current !== null) owner.set(cell.id, current);
  }
  return { names, tabOf: (id) => owner.get(id) ?? null };
}

const HASH_KEY = "tab=";

function tabFromHash(): string | null {
  const hash = window.location.hash.slice(1);
  if (!hash.startsWith(HASH_KEY)) return null;
  try {
    return decodeURIComponent(hash.slice(HASH_KEY.length));
  } catch {
    return null;
  }
}

/** The open tab, kept in the address (#tab=Name) so a reload or a shared link opens the same tab. */
export function useActiveTab(names: readonly string[]): [string | null, (name: string) => void] {
  const [chosen, setChosen] = useState<string | null>(tabFromHash);

  useEffect(() => {
    const onHashChange = () => setChosen(tabFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const open = useCallback((name: string) => {
    setChosen(name);
    history.replaceState(null, "", `#${HASH_KEY}${encodeURIComponent(name)}`);
  }, []);

  const active = chosen !== null && names.includes(chosen) ? chosen : (names[0] ?? null);
  return [active, open];
}

export type TabMarker = "error" | "busy";

export function TabBar(props: {
  names: readonly string[];
  active: string | null;
  onOpen: (name: string) => void;
  markers?: ReadonlyMap<string, TabMarker>;
}) {
  const { names, active, onOpen, markers } = props;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const target = e.key === "Home" ? 0 : e.key === "End" ? names.length - 1 : step === 0 ? -1 : (index + step + names.length) % names.length;
    if (target < 0) return;
    e.preventDefault();
    onOpen(names[target]);
    buttons.current[target]?.focus();
  };

  return (
    <nav className="tab-bar" role="tablist" aria-label="Notebook tabs">
      {names.map((name, i) => {
        const selected = name === active;
        const marker = markers?.get(name);
        return (
          <button
            key={name}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            className={`tab${selected ? " active" : ""}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onOpen(name)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {name}
            {marker && <span className={`tab-marker ${marker}`} title={marker === "error" ? "A cell in this tab failed" : "Running"} />}
          </button>
        );
      })}
    </nav>
  );
}

/** Lays cells out with the tab bar above the first cell that belongs to a tab, leaving out the cells of other tabs. */
export function useTabbedLayout<T extends CellRef>(cells: readonly T[], tabNamed: TabNamed<T>) {
  const tabs = useMemo(() => cellTabs(cells, tabNamed), [cells, tabNamed]);
  const [active, open] = useActiveTab(tabs.names);
  const visible = useMemo(() => cells.filter((c) => isVisible(tabs, active, c.id)), [cells, tabs, active]);
  const barBefore = useMemo(() => visible.find((c) => tabs.tabOf(c.id) !== null)?.id ?? null, [visible, tabs]);
  return { tabs, active, open, visible, barBefore };
}

function isVisible(tabs: CellTabs, active: string | null, cellId: string): boolean {
  const tab = tabs.tabOf(cellId);
  return tab === null || tab === active;
}
