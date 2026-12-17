import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ScannedTableDTO } from "../../shared/types";
import { readPreference, TABLE_KEY, writePreference } from "@/lib/storage";

type TableContextValue = {
  table: ScannedTableDTO | null;
  setTable: (table: ScannedTableDTO) => void;
  clearTable: () => void;
};

const TableContext = createContext<TableContextValue | null>(null);

/** Remembers the table a customer scanned so checkout can attach the order to it. */
export function TableProvider({ children }: { children: React.ReactNode }) {
  const [table, setTableState] = useState<ScannedTableDTO | null>(null);

  useEffect(() => {
    void readPreference(TABLE_KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as ScannedTableDTO;
        if (parsed?.id && parsed?.label) setTableState(parsed);
      } catch {
        // Ignore a corrupted preference and let the customer rescan.
      }
    });
  }, []);

  const setTable = useCallback((next: ScannedTableDTO) => {
    setTableState(next);
    void writePreference(TABLE_KEY, JSON.stringify(next));
  }, []);

  const clearTable = useCallback(() => {
    setTableState(null);
    void writePreference(TABLE_KEY, null);
  }, []);

  const value = useMemo<TableContextValue>(
    () => ({ table, setTable, clearTable }),
    [table, setTable, clearTable],
  );

  return <TableContext.Provider value={value}>{children}</TableContext.Provider>;
}

export function useTable(): TableContextValue {
  const context = useContext(TableContext);
  if (!context) throw new Error("useTable must be used inside TableProvider");
  return context;
}
