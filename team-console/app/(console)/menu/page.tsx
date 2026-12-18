"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, Pencil, Plus, RefreshCw, Search, Undo2 } from "lucide-react";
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
  SelectItem,
  SelectTrigger,
  SelectValue, SelectGroup,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCafe } from "@/lib/cafe";
import { taka } from "@/lib/format";
import type { AdminMenuItemDTO } from "@/lib/types";

const CATEGORIES = ["Hot", "Cold", "Bakery", "Tea"] as const;

type FormState = {
  name: string;
  description: string;
  price: string;
  category: string;
  minutes: string;
  active: boolean;
};

const EMPTY_FORM: FormState = { name: "", description: "", price: "", category: "Hot", minutes: "5", active: true };

export default function MenuPage() {
  const { user } = useAuth();
  const { selectedCafe } = useCafe();
  const cafeId = selectedCafe?.id;
  const isAdmin = user?.role === "admin";
  const [items, setItems] = useState<AdminMenuItemDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMenuItemDTO | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const result = await api.adminMenu(cafeId);
      setItems(result.items);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the menu.");
      setItems([]);
    }
  }, [isAdmin, cafeId]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    api
      .adminMenu(cafeId)
      .then((result) => {
        if (cancelled) return;
        setItems(result.items);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the menu.");
        setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, tick, cafeId]);

  const visible = useMemo(() => {
    if (!items) return null;
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(needle),
    );
  }, [items, query]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setIssues({});
    setDialogOpen(true);
  };

  const openEdit = (item: AdminMenuItemDTO) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category: item.category,
      minutes: String(item.minutes),
      active: item.active,
    });
    setIssues({});
    setDialogOpen(true);
  };

  const save = async () => {
    const price = Number(form.price);
    const minutes = Number(form.minutes);
    const localIssues: Record<string, string> = {};
    if (form.name.trim().length < 2) localIssues.name = "Enter an item name";
    if (form.description.trim().length < 2) localIssues.description = "Enter a short description";
    if (!Number.isFinite(price) || price <= 0) localIssues.price = "Enter a valid price";
    if (!Number.isFinite(minutes) || minutes < 1) localIssues.minutes = "Enter prep minutes";
    setIssues(localIssues);
    if (Object.keys(localIssues).length > 0) return;

    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      category: form.category,
      minutes,
      active: form.active,
    };
    try {
      if (editing) {
        await api.updateMenuItem(editing.id, payload);
        toast.success(`${payload.name} updated`);
      } else {
        await api.createMenuItem(payload);
        toast.success(`${payload.name} added to the menu`);
      }
      setDialogOpen(false);
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setIssues(Object.fromEntries((caught.issues ?? []).map((issue) => [issue.path, issue.message])));
        toast.error(caught.message);
      } else {
        toast.error("Could not save the item.");
      }
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (item: AdminMenuItemDTO, active: boolean) => {
    setBusyId(item.id);
    try {
      if (active) await api.updateMenuItem(item.id, { active: true });
      else await api.archiveMenuItem(item.id);
      toast.success(`${item.name} ${active ? "restored" : "archived"}`);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update the item.");
    } finally {
      setBusyId(null);
    }
  };

  /** "86": available at the selected outlet only, or everywhere when none is picked. */
  const setAvailable = async (item: AdminMenuItemDTO, available: boolean) => {
    if (!cafeId) {
      toast.error("Pick a café in the header to change its availability.");
      return;
    }
    setBusyId(item.id);
    try {
      await api.setAvailability(item.id, cafeId, available);
      toast.success(`${item.name} ${available ? "is back" : "is 86'd"} at ${selectedCafe?.name ?? "this outlet"}`);
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update availability.");
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <Alert>
        <AlertDescription>Menu management is for administrators. Ask an admin to make changes.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Menu</h1>
          <p className="text-sm text-muted-foreground">Items, prices and availability for every café.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((value) => value + 1)}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus data-icon="inline-start" />
            New item
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="relative w-full max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the menu…"
          aria-label="Search the menu"
          className="h-9 pl-8"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {visible === null ? (
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>At {selectedCafe?.name ?? "every outlet"}</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium">{item.name}</p>
                      <p className="max-w-[280px] truncate text-xs text-muted-foreground">{item.description}</p>
                    </TableCell>
                    <TableCell>{item.category}</TableCell>
                    <TableCell className="text-right">{taka(item.price)}</TableCell>
                    <TableCell>
                      {item.active ? <Badge>Live</Badge> : <Badge variant="outline">Archived</Badge>}
                    </TableCell>
                    <TableCell>
                      <Switch
                        aria-label={`${item.name} available at ${selectedCafe?.name ?? "this outlet"}`}
                        checked={item.available}
                        disabled={busyId === item.id || !cafeId}
                        onCheckedChange={(checked) => void setAvailable(item, checked)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`${item.active ? "Archive" : "Restore"} ${item.name}`}
                          disabled={busyId === item.id}
                          onClick={() => void setActive(item, !item.active)}
                        >
                          {item.active ? <Archive /> : <Undo2 />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {visible.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      Nothing matches that search.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : "New menu item"}</DialogTitle>
            <DialogDescription>
              {editing ? "Changes apply to every café." : "Add a drink, pastry or tea to the menu."}
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="item-name">Name</FieldLabel>
              <Input
                id="item-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Flat white"
              />
              {issues.name ? <p className="text-xs text-destructive">{issues.name}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="item-description">Description</FieldLabel>
              <Textarea
                id="item-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Espresso, micro-foam milk"
                rows={2}
              />
              {issues.description ? <p className="text-xs text-destructive">{issues.description}</p> : null}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="item-price">Price (৳)</FieldLabel>
                <Input
                  id="item-price"
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  placeholder="250"
                />
                {issues.price ? <p className="text-xs text-destructive">{issues.price}</p> : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="item-minutes">Prep minutes</FieldLabel>
                <Input
                  id="item-minutes"
                  type="number"
                  min={1}
                  value={form.minutes}
                  onChange={(event) => setForm({ ...form, minutes: event.target.value })}
                />
                {issues.minutes ? <p className="text-xs text-destructive">{issues.minutes}</p> : null}
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="item-category">Category</FieldLabel>
              <Select
                value={form.category}
                onValueChange={(value) => setForm({ ...form, category: value as string })}
                items={CATEGORIES.map((category) => ({ value: category, label: category }))}
              >
                <SelectTrigger id="item-category" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
<SelectGroup>
                  {CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectGroup>
</SelectContent>
              </Select>
            </Field>
            <Field orientation="horizontal" className="justify-between rounded-lg border px-3 py-2">
              <div>
                <FieldLabel htmlFor="item-active">Available to order</FieldLabel>
                <p className="text-xs text-muted-foreground">Archived items stay in past orders.</p>
              </div>
              <Switch
                id="item-active"
                checked={form.active}
                onCheckedChange={(checked) => setForm({ ...form, active: checked })}
              />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
