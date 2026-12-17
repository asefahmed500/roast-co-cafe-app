"use client";

import { useCallback, useEffect, useState } from "react";
import { Armchair, Download, ExternalLink, Pencil, Plus, QrCode, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api, ApiError, CUSTOMER_URL } from "@/lib/api";
import { useCafe } from "@/lib/cafe";
import type { TableDTO } from "@/lib/types";

export default function TablesPage() {
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
  const [tables, setTables] = useState<TableDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TableDTO | null>(null);
  const [label, setLabel] = useState("");
  const [seats, setSeats] = useState("2");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<TableDTO | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TableDTO | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!cafeId) return;
    try {
      const result = await api.tables(cafeId);
      setTables(result.tables);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load tables.");
      setTables([]);
    }
  }, [cafeId]);

  useEffect(() => {
    if (!cafeId) return;
    let cancelled = false;
    api
      .tables(cafeId)
      .then((result) => {
        if (cancelled) return;
        setTables(result.tables);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load tables.");
        setTables([]);
      });
    return () => {
      cancelled = true;
    };
  }, [cafeId, tick]);

  // The QR endpoint is authenticated, so it is fetched as a blob.
  useEffect(() => {
    if (!qrTarget) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    api
      .tableQr(qrTarget.id)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setQrUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load the QR code.");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [qrTarget]);

  const openCreate = () => {
    setEditing(null);
    setLabel("");
    setSeats("2");
    setFormOpen(true);
  };

  const openEdit = (table: TableDTO) => {
    setEditing(table);
    setLabel(table.label);
    setSeats(String(table.seats));
    setFormOpen(true);
  };

  const openQr = (table: TableDTO) => {
    setQrUrl(null);
    setQrTarget(table);
  };

  const closeQr = (open: boolean) => {
    if (open) return;
    setQrTarget(null);
    setQrUrl(null);
  };

  const save = async () => {
    if (!cafeId) return;
    const seatCount = Number(seats);
    if (!label.trim() || !Number.isFinite(seatCount) || seatCount < 1) {
      toast.error("Enter a table name and at least one seat.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.updateTable(editing.id, { label: label.trim(), seats: seatCount });
        toast.success(`${label.trim()} updated`);
      } else {
        await api.createTable({ cafeId, label: label.trim(), seats: seatCount });
        toast.success(`${label.trim()} added`);
      }
      setFormOpen(false);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not save the table.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (table: TableDTO, active: boolean) => {
    setBusyId(table.id);
    try {
      await api.updateTable(table.id, { active });
      toast.success(`${table.label} ${active ? "activated" : "deactivated"}`);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the table.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (table: TableDTO) => {
    setBusyId(table.id);
    try {
      await api.deleteTable(table.id);
      toast.success(`${table.label} deleted`);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not delete the table.");
    } finally {
      setBusyId(null);
    }
  };

  const menuLink = qrTarget ? `${CUSTOMER_URL}/scan?t=${encodeURIComponent(qrTarget.qrToken)}` : "";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tables &amp; QR</h1>
          <p className="text-sm text-muted-foreground">
            {selectedCafe ? `${selectedCafe.name} · scan-to-order tables` : "Scan-to-order tables"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((value) => value + 1)}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus data-icon="inline-start" />
            Add table
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {tables === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : tables.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <Armchair className="size-8 text-muted-foreground" />
            <p className="font-medium">No tables yet</p>
            <p className="text-sm text-muted-foreground">Add your first table to print its QR menu.</p>
            <Button className="mt-2" onClick={openCreate}>
              <Plus data-icon="inline-start" />
              Add table
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <Card key={table.id} data-testid={`table-${table.label}`}>
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{table.label}</p>
                    <p className="text-xs text-muted-foreground">{table.seats} seats</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {table.openOrders > 0 ? <Badge variant="secondary">{table.openOrders} open</Badge> : null}
                    <Switch
                      aria-label={`${table.label} active`}
                      checked={table.active}
                      disabled={busyId === table.id}
                      onCheckedChange={(checked) => void toggleActive(table, checked)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="h-8" onClick={() => openQr(table)}>
                    <QrCode data-icon="inline-start" />
                    QR menu
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${table.label}`} onClick={() => openEdit(table)}>
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Delete ${table.label}`}
                    disabled={busyId === table.id}
                    onClick={() => setDeleteTarget(table)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.label}` : "Add table"}</DialogTitle>
            <DialogDescription>
              Each table gets its own QR menu at {selectedCafe?.name ?? "this café"}.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="table-label">Table name</FieldLabel>
              <Input
                id="table-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Table 5"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="table-seats">Seats</FieldLabel>
              <Input
                id="table-seats"
                type="number"
                min={1}
                max={30}
                value={seats}
                onChange={(event) => setSeats(event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Create table"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={qrTarget !== null} onOpenChange={closeQr}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{qrTarget?.label} QR menu</DialogTitle>
            <DialogDescription>Print this and put it on the table.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrUrl}
                alt={`QR code for ${qrTarget?.label ?? "table"}`}
                className="size-56 rounded-lg border bg-white p-2"
              />
            ) : (
              <Skeleton className="size-56" />
            )}
            <p className="w-full break-all rounded-md bg-muted px-3 py-2 text-center text-xs text-muted-foreground">
              {menuLink}
            </p>
          </div>
          <DialogFooter className="sm:justify-center">
            {qrUrl ? (
              <a
                href={qrUrl}
                download={`${qrTarget?.label ?? "table"}-qr.svg`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Download data-icon="inline-start" />
                Download QR
              </a>
            ) : null}
            <a href={menuLink} target="_blank" rel="noreferrer" className={buttonVariants()}>
              <ExternalLink data-icon="inline-start" />
              Open menu
            </a>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.label ?? "table"}?`}
        description="The QR code stops working. Tables with open orders cannot be deleted."
        confirmLabel="Delete table"
        destructive
        onConfirm={() => {
          if (deleteTarget) void remove(deleteTarget);
        }}
      />
    </div>
  );
}
