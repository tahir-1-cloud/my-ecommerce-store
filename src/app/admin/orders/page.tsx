"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import {
  Eye,
  RefreshCw,
} from "lucide-react";

import DataGrid from "../components/common/DataGrid";
import IconButton from "../components/ui/IconButton";
import Button from "@/app/admin/components/ui/Button";
import OrderStatusBadge, {
  getStatusLabel,
  orderStatusLabels,
  paymentStatusLabels,
} from "@/app/admin/components/ui/OrderStatusBadge";

import { notify } from "@/lib/notify";
import { adminOrderService } from "@/services/adminOrderService";
import type { AdminOrder, AdminOrderSummary } from "@/types/orders";
import { ApiError } from "@/lib/apierror";

const getMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;







function formatAmount(value: number) {
  return `$${Number(value ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function OrdersPage() {
  const router = useRouter();

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [summary, setSummary] = useState<AdminOrderSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);

    try {
      const result = await adminOrderService.getAll(1, 100);

      if (!Array.isArray(result.data)) {
        throw new Error("The orders API did not return a valid array.");
      }

      setOrders(result.data);
    } catch (error) {
      notify.error(getMessage(error, "Unable to load orders."));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const result = await adminOrderService.getSummary();
      setSummary(result.data);
    } catch (error) {
      notify.error(getMessage(error, "Unable to load order summary."));
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    void loadSummary();
  }, [loadOrders, loadSummary]);

  const columnDefs = useMemo<ColDef<AdminOrder>[]>(
    () => [
      {
        headerName: "Order ID",
        field: "orderNumber",
        minWidth: 160,
        cellClass: "font-semibold text-slate-900",
      },
      {
        headerName: "Customer",
        field: "customerName",
        minWidth: 170,
        cellClass: "font-medium text-slate-700",
        valueFormatter: (params) => params.value || "—",
      },
      {
        headerName: "Email",
        field: "customerEmail",
        minWidth: 210,
        cellClass: "text-slate-600",
        valueFormatter: (params) => params.value || "—",
      },
      {
        headerName: "Items",
        field: "itemsCount",
        width: 100,
        minWidth: 90,
        maxWidth: 110,
        flex: 0,
        filter: "agNumberColumnFilter",
        cellClass: "font-medium text-slate-700",
      },
      {
        headerName: "Total",
        field: "totalAmount",
        minWidth: 130,
        filter: "agNumberColumnFilter",
        valueFormatter: (params) => formatAmount(Number(params.value ?? 0)),
        cellClass: "font-semibold text-slate-900",
      },
      {
        headerName: "Order Status",
        field: "status",
        minWidth: 170,
        filter: "agTextColumnFilter",
        filterValueGetter: (params) =>
          getStatusLabel(params.data?.status ?? "", orderStatusLabels),
        cellRenderer: (params: ICellRendererParams<AdminOrder>) =>
          params.data ? (
            <div className="flex h-full items-center">
              <OrderStatusBadge status={params.data.status} />
            </div>
          ) : null,
      },
      {
        headerName: "Payment",
        field: "paymentStatus",
        minWidth: 130,
        filter: "agTextColumnFilter",
        filterValueGetter: (params) =>
          getStatusLabel(params.data?.paymentStatus ?? "", paymentStatusLabels),
        cellRenderer: (params: ICellRendererParams<AdminOrder>) =>
          params.data ? (
            <div className="flex h-full items-center">
              <OrderStatusBadge status={params.data.paymentStatus} payment />
            </div>
          ) : null,
      },
      {
        headerName: "Order Date",
        field: "createdAt",
        minWidth: 140,
        filter: "agDateColumnFilter",
        valueFormatter: (params) => formatDate(params.value),
        cellClass: "text-slate-600",
      },
      {
        headerName: "Actions",
        colId: "actions",
        width: 90,
        minWidth: 90,
        maxWidth: 100,
        flex: 0,
        sortable: false,
        filter: false,
        resizable: false,
        cellRenderer: (params: ICellRendererParams<AdminOrder>) => {
          const order = params.data;
          if (!order) return null;

          return (
            <div className="flex h-full items-center">
              <IconButton
                label={`View order ${order.orderNumber}`}
                tone="primary"
                icon={<Eye size={16} strokeWidth={1.9} />}
                onClick={() => router.push(`/admin/orders/${order.id}`)}
              />
            </div>
          );
        },
      },
    ],
    [router]
  );

  return (
    <div className="space-y-6 font-sans">
     
      {/* Orders table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              All Orders
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              View customer orders and update their status.
            </p>
          </div>

          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => {
              void loadOrders();
              void loadSummary();
            }}
            leftIcon={<RefreshCw size={16} strokeWidth={2} />}
          >
            Refresh
          </Button>
        </div>

        <div className="p-5 sm:p-6">
          <DataGrid<AdminOrder>
            rowData={orders}
            columnDefs={columnDefs}
            loading={loading}
            getRowId={({ data }) => String(data.id)}
            searchPlaceholder="Search orders..."
          />
        </div>
      </section>
    </div>
  );
}