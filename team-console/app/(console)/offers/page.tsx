"use client";

import { useCallback, useEffect, useState } from "react";
import { Percent, Plus, RefreshCw, Tag } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCafe } from "@/lib/cafe";
import type { PromoDTO } from "@/lib/types";

const ALL_OUTLETS = "all";

export default function OffersPage() {
  const { user } = useAuth();
  const { cafes } = useCafe();
  const isAdmin = user?.role === "admin";
  const [promos, setPromos] = useState<PromoDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", percent: "10", cafeId: ALL_OUTLETS });
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const result = await api.promos();
      setPromos(result.promos);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the offers.");
      setPromos([]);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    api
      .promos()
      .then((result) => {
        if (cancelled) return;
        setPromos(result.promos);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the offers.");
        setPromos([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, tick]);

  const outletName = (cafeId?: string | null) =>
    cafeId ? (cafes.find((cafe) => cafe.id === cafeId)?.name ?? cafeId) : "All outlets";

  const create = async () => {
    const percent = Number(form.percent);
    const local: Record<string, string> = {};
    if (form.code.trim().length < 2) local.code = "Enter a code";
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) local.percent = "1–100%";
    setIssues(local);
    if (Object.keys(local).length > 0) return;

    setSaving(true);
    try {
      await api.createPromo({
        code: form.code.trim(),
        percent,
        cafeId: form.cafeId === ALL_OUTLETS ? null : form.cafeId,
      });
      toast.success(`${form.code.trim().toUpperCase()} is live`);
      setOpen(false);
      setForm({ code: "", percent: "10", cafeId: ALL_OUTLETS });
      setTick((value) => value + 1);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setIssues(Object.fromEntries((caught.issues ?? []).map((issue) => [issue.path, issue.message])));
        toast.error(caught.message);
      } else {
        toast.error("Could not create that offer.");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (promo: PromoDTO, active: boolean) => {
    setBusyCode(promo.code);
    try {
      await api.updatePromo(promo.code, { active });
      toast.success(`${promo.code} ${active ? "restored" : "paused"}`);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the offer.");
    } finally {
      setBusyCode(null);
    }
  };

  if (!isAdmin) {
    return (
      <Alert>
        <AlertDescription>Offers are managed by administrators.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Offers</h1>
          <p className="text-sm text-muted-foreground">Promo codes, optionally limited to one outlet.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((value) => value + 1)}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus data-icon="inline-start" />
            New offer
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {promos === null ? (
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Outlet</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {promos.map((promo) => (
                  <TableRow key={promo.code}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-1.5">
                        <Tag className="size-3.5 text-muted-foreground" />
                        {promo.code}
                      </span>
                    </TableCell>
                    <TableCell>{promo.percent}%</TableCell>
                    <TableCell>{outletName(promo.cafeId)}</TableCell>
                    <TableCell>
                      {promo.active ? <Badge>Live</Badge> : <Badge variant="outline">Paused</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8"
                        disabled={busyCode === promo.code}
                        onClick={() => void toggleActive(promo, !promo.active)}
                      >
                        {promo.active ? "Pause" : "Restore"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {promos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      No offers yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New offer</DialogTitle>
            <DialogDescription>
              Customers enter this code in the bag. Limit it to one outlet if the price differs there.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="promo-code">Code</FieldLabel>
              <Input
                id="promo-code"
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                placeholder="WINTER20"
              />
              {issues.code ? <p className="text-xs text-destructive">{issues.code}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="promo-percent">Discount (%)</FieldLabel>
              <Input
                id="promo-percent"
                type="number"
                min={1}
                max={100}
                value={form.percent}
                onChange={(event) => setForm({ ...form, percent: event.target.value })}
              />
              {issues.percent ? <p className="text-xs text-destructive">{issues.percent}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="promo-outlet">Outlet</FieldLabel>
              <Select
                value={form.cafeId}
                onValueChange={(value) => setForm({ ...form, cafeId: value as string })}
                items={[
                  { value: ALL_OUTLETS, label: "All outlets" },
                  ...cafes.map((cafe) => ({ value: cafe.id, label: cafe.name })),
                ]}
              >
                <SelectTrigger id="promo-outlet" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL_OUTLETS}>All outlets</SelectItem>
                    {cafes.map((cafe) => (
                      <SelectItem key={cafe.id} value={cafe.id}>
                        {cafe.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void create()} disabled={saving}>
              {saving ? (
                "Creating…"
              ) : (
                <>
                  <Percent data-icon="inline-start" />
                  Create offer
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
