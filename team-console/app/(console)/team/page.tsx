"use client";

import { useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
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
import { shortDate } from "@/lib/format";
import type { StaffMemberDTO } from "@/lib/types";

const EMPTY_FORM = { name: "", email: "", password: "", role: "staff", cafeId: "all" };
const ALL_OUTLETS = "all";

export default function TeamPage() {
  const { user } = useAuth();
  const { cafes } = useCafe();
  const isAdmin = user?.role === "admin";
  const [members, setMembers] = useState<StaffMemberDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    api
      .team()
      .then((result) => {
        if (cancelled) return;
        setMembers(result.members);
        setError(null);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the team.");
        setMembers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, tick]);

  const create = async () => {
    const local: Record<string, string> = {};
    if (form.name.trim().length < 2) local.name = "Enter their name";
    if (!form.email.includes("@")) local.email = "Enter a valid email";
    if (form.password.length < 8) local.password = "Use at least 8 characters";
    setIssues(local);
    if (Object.keys(local).length > 0) return;

    setSaving(true);
    try {
      await api.createTeamMember({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        cafeId: form.cafeId === ALL_OUTLETS ? null : form.cafeId,
      });
      toast.success(`${form.name.trim()} can now sign in`);
      setOpen(false);
      setForm(EMPTY_FORM);
      setTick((value) => value + 1);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setIssues(Object.fromEntries((caught.issues ?? []).map((issue) => [issue.path, issue.message])));
        toast.error(caught.message);
      } else {
        toast.error("Could not add that team member.");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member: StaffMemberDTO, active: boolean) => {
    setBusyId(member.id);
    try {
      await api.updateTeamMember(member.id, { active });
      toast.success(`${member.name} ${active ? "reactivated" : "deactivated"}`);
      setTick((value) => value + 1);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Could not update that account.");
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <Alert>
        <AlertDescription>Team management is for administrators.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="text-sm text-muted-foreground">
            Waiters, baristas and admins who can sign in to this console.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setTick((value) => value + 1)}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus data-icon="inline-start" />
            Add member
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
          {members === null ? (
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Outlet</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      {member.name}
                      {member.id === user?.id ? (
                        <Badge variant="outline" className="ml-2">
                          you
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{member.email}</TableCell>
                    <TableCell>
                      <Badge variant={member.role === "admin" ? "default" : "secondary"} className="capitalize">
                        {member.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.cafeName ?? "All outlets"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{shortDate(member.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Switch
                        aria-label={`${member.name} active`}
                        checked={member.active}
                        disabled={busyId === member.id || member.id === user?.id}
                        onCheckedChange={(checked) => void toggleActive(member, checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a team member</DialogTitle>
            <DialogDescription>
              They can sign in to this console right away with the password you set.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="member-name">Name</FieldLabel>
              <Input
                id="member-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Rina Waiter"
              />
              {issues.name ? <p className="text-xs text-destructive">{issues.name}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="member-email">Email</FieldLabel>
              <Input
                id="member-email"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="rina@roastco.app"
              />
              {issues.email ? <p className="text-xs text-destructive">{issues.email}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="member-password">Temporary password</FieldLabel>
              <Input
                id="member-password"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="At least 8 characters"
              />
              {issues.password ? <p className="text-xs text-destructive">{issues.password}</p> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="member-role">Role</FieldLabel>
              <Select
                value={form.role}
                onValueChange={(value) => setForm({ ...form, role: value as string })}
                items={[
                  { value: "staff", label: "Staff (kitchen, floor, POS)" },
                  { value: "admin", label: "Admin (everything + menu & team)" },
                ]}
              >
                <SelectTrigger id="member-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="staff">Staff (kitchen, floor, POS)</SelectItem>
                    <SelectItem value="admin">Admin (everything + menu &amp; team)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="member-outlet">Outlet</FieldLabel>
              <Select
                value={form.cafeId}
                onValueChange={(value) => setForm({ ...form, cafeId: value as string })}
                items={[
                  { value: ALL_OUTLETS, label: "All outlets" },
                  ...cafes.map((cafe) => ({ value: cafe.id, label: cafe.name })),
                ]}
              >
                <SelectTrigger id="member-outlet" className="w-full">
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
              {saving ? "Adding…" : "Add member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
