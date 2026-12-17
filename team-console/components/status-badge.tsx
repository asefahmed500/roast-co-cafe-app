import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

const VARIANT: Record<OrderStatus, "default" | "secondary" | "outline" | "destructive"> = {
  received: "secondary",
  brewing: "default",
  ready: "outline",
  picked_up: "outline",
  cancelled: "destructive",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}
