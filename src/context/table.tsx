import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ScannedTableDTO } from "../../shared/types";
import { getJson, setJson } from "@/lib/storage";

const TABLE_KEY = "roastco.table";

type TableContextValue = {
  table: ScannedTableDTO | null;
  setTable: (table: ScannedTableDTO | null) => void;
};

const TableContext = createContext<TableContextValue | null>(null);

export function TableProvider({ children }: { children: React.ReactNode }) {
  const [table, setTableState] = useState<ScannedTableDTO | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getJson<ScannedTableDTO>(TABLE_KEY).then((stored) => {
      if (!cancelled && stored) setTableState(stored);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setTable = useCallback((next: ScannedTableDTO | null) => {
    setTableState(next);
    void setJson(TABLE_KEY, next);
  }, []);

  const value = useMemo<TableContextValue>(() => ({ table, setTable }), [table, setTable]);
  return <TableContext.Provider value={value}>{children}</TableContext.Provider>;
}

export function useTable(): TableContextValue {
  const context = useContext(TableContext);
  if (!context) throw new Error("useTable must be used inside TableProvider");
  return context;
}
