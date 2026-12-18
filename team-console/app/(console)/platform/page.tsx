"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Plus, RefreshCw, Store } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import type { TenantDTO } from "@/lib/types";

export default function PlatformPage() {
  const { user } = useAuth();
  const isPlatform = user?.platformAdmin === true;
  const [tenants, setTenants] = useState<TenantDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const [businessOpen, setBusinessOpen] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [branchFor, setBranchFor] = useState<TenantDTO | null>(null);
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api.tenants();
      setTenants(result.tenants);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the businesses.");
      setTenants([]);
    }
  }, []);

  useEffect(() => {
    if (!isPlatform) return;
    let cancelled = false;
    api
      .tenants()
      .then((result) => {
        if (cancelled) return;
        setTenants(result.tenants);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the businesses.");
        setTenants([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isPlatform, tick]);

  const createBusiness = async () => {
    if (businessName.trim().length < 2) {
      toast.error("Enter the business name.");
      return;
    }
    setSaving(true);
    try {
      await api.createTenant(businessName.trim());
      toast.success(`${businessName.trim()} is on the platform`);
      setBusinessOpen(false);
      setBusinessName("");
      setTick((value) => value + 1);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not create the business.");
    } finally {
      setSaving(false);
    }
  };

  const createBranch = async () => {
    if (!branchFor) return;
    if (branchName.trim().length < 2) {
      toast.error("Enter the outlet name.");
      return;
    }
    setSaving(true);
    try {
      await api.createBranch({
        tenantId: branchFor.id,
        name: branchName.trim(),
        address: branchAddress.trim() || undefined,
      });
      toast.success(`${branchName.trim()} added to ${branchFor.name}`);
      setBranchFor(null);
      setBranchName("");
      setBranchAddress("");
      setTick((value) => value + 1);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not add the outlet.");
    } finally {
      setSaving(false);
    }
  };

  if (!isPlatform) {
    return (
      <Alert>
        <AlertDescription>This page is for platform administrators.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Platform</h1>
          <p className="text-sm text-muted-foreground">
            Every business on the platform and its outlets.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setBusinessOpen(true)}>
            <Plus data-icon="inline-start" />
            New business
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {tenants === null ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : tenants.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No businesses yet</EmptyTitle>
            <EmptyDescription>Add the first café business to the platform.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {tenants.map((tenant) => (
            <Card key={tenant.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-muted">
                      <Store className="size-4.5 text-muted-foreground" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{tenant.name}</CardTitle>
                      <CardDescription>{tenant.slug}</CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary">Joined {shortDate(tenant.createdAt)}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  <Badge variant="outline">
                    {tenant.branches} {tenant.branches === 1 ? "outlet" : "outlets"}
                  </Badge>
                  <Badge variant="outline">{tenant.staff} team</Badge>
                </div>
                <Button size="sm" variant="outline" onClick={() => setBranchFor(tenant)}>
                  <Plus data-icon="inline-start" />
                  Add outlet
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={businessOpen} onOpenChange={setBusinessOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New business</DialogTitle>
            <DialogDescription>
              Each business gets its own menu, outlets, offers and team.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="tenant-name">Business name</FieldLabel>
              <Input
                id="tenant-name"
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                placeholder="Harbor Coffee"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBusinessOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void createBusiness()} disabled={saving}>
              {saving ? "Creating…" : "Create business"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={branchFor !== null} onOpenChange={(open) => !open && setBranchFor(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add an outlet</DialogTitle>
            <DialogDescription>{branchFor?.name} · one address, its own tables and team.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="branch-name">Outlet name</FieldLabel>
              <Input
                id="branch-name"
                value={branchName}
                onChange={(event) => setBranchName(event.target.value)}
                placeholder="Harbor 2"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="branch-address">Address (optional)</FieldLabel>
              <Input
                id="branch-address"
                value={branchAddress}
                onChange={(event) => setBranchAddress(event.target.value)}
                placeholder="Pier 9 · Open until 10 pm"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBranchFor(null)}>
              Cancel
            </Button>
            <Button onClick={() => void createBranch()} disabled={saving}>
              {saving ? "Adding…" : "Add outlet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
