
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import {
  ShoppingBag,
  Mail,
  Phone,
  Eye,
} from "lucide-react";
import { useRouter } from "next/navigation";
import DataGrid from "../components/common/DataGrid";

import { notify } from "@/lib/notify";
import { adminOrderService } from "@/services/adminOrderService";
import type { CustomerListResponse } from "@/types/customer";
import { ApiError } from "@/lib/apierror";
import { AdminOrder } from "@/types/orders";
import IconButton from "../components/ui/IconButton";

const getMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;





export default function CustomersPage() {

  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerListResponse[]>([]);
  const [loading, setLoading] = useState(true);


const loadCustomers = useCallback(async () => {
  setLoading(true);

  try {
    const result = await adminOrderService.getAllCustomers();

    setCustomers(result.data ?? []);
  } catch (error) {
    notify.error(getMessage(error, "Unable to load customers."));
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const columnDefs = useMemo<ColDef<CustomerListResponse>[]>(
    () => [
      {
        headerName: "Customer Name",
        field: "fullName",
        minWidth: 200,
        flex: 1.2,
        cellClass: "font-semibold text-slate-900",
      },
      {
        headerName: "Email",
        field: "email",
        minWidth: 220,
        flex: 1.3,
        cellRenderer: (params: ICellRendererParams<CustomerListResponse     >) => {
          const email = params.value;

          return (
            <div className="flex h-full items-center gap-2 text-slate-600">
              <Mail
                size={15}
                className="shrink-0 text-slate-400"
              />
              <span className="truncate">{email || "—"}</span>
            </div>
          );
        },
      },
      {
        headerName: "Phone Number",
        field: "phoneNumber",
        minWidth: 160,
        flex: 1,
        cellRenderer: (params: ICellRendererParams<CustomerListResponse>) => {
          const phone = params.value;

          return (
            <div className="flex h-full items-center gap-2 text-slate-600">
              <Phone
                size={15}
                className="shrink-0 text-slate-400"
              />
              <span>{phone || "—"}</span>
            </div>
          );
        },
      },
      {
        headerName: "Total Orders",
        field: "totalOrders",
        width: 150,
        minWidth: 140,
        maxWidth: 170,
        filter: "agNumberColumnFilter",
        cellRenderer: (params: ICellRendererParams<CustomerListResponse>) => {
          const totalOrders = params.value ?? 0;

          return (
            <div className="flex h-full items-center">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                  totalOrders > 0
                    ? "bg-indigo-50 text-indigo-700 ring-indigo-600/15"
                    : "bg-slate-100 text-slate-600 ring-slate-500/15"
                }`}
              >
                <ShoppingBag size={13} />
                {totalOrders}
              </span>
            </div>
          );
        },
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
        cellRenderer: (params: ICellRendererParams<CustomerListResponse>) => {
            const customer = params.data;

            if (!customer) return null;

            return (
            <div className="flex h-full items-center">
                <IconButton
                label={`View order ${customer.orderIds[0]}`}
                tone="primary"
                icon={<Eye size={16} strokeWidth={1.9} />}
                onClick={() => {
                    if (!customer.orderIds?.length) return;

                    router.push(`/admin/orders/${customer.orderIds[0]}`);
                }}
                />
            </div>
            );
        },
        }
    ],
    [router]
  );

  return (
    <div className="space-y-6 font-sans">
 

      {/* Customers Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              All Customers
            </h2>

            <p className="mt-0.5 text-sm text-slate-500">
              Browse and manage your registered customers.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <DataGrid<CustomerListResponse>
            rowData={customers}
            columnDefs={columnDefs}
            loading={loading}
            getRowId={({ data }) => String(data.id)}
            searchPlaceholder="Search customers..."
          />
        </div>
      </section>
    </div>
  );
}
