"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Mail,
  Phone,
  RefreshCw,
  UserRound,
} from "lucide-react";

import Button from "@/app/admin/components/ui/Button";
import Loader from "@/app/admin/components/ui/Loader";
import { OrderContent } from "@/app/admin/components/details/OrderContent";

import { adminOrderService } from "@/services/adminOrderService";
import { notify } from "@/lib/notify";
import { ApiError } from "@/lib/apierror";

import type { AdminOrder, OrderStatus } from "@/types/orders";
import type { CustomerListResponse } from "@/types/customer";

const getMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;

export default function OrderDetailsPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const initialId = Number(params.id);

  // Saare orders cache mein rehte hain, is liye switch karna instant hai
  const [orders, setOrders] = useState<Record<number, AdminOrder>>({});
  const [customerOrderIds, setCustomerOrderIds] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState<number>(initialId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async (targetId: number) => {
    if (!Number.isInteger(targetId) || targetId <= 0) {
      setError("Invalid order ID.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const result = await adminOrderService.getById(targetId);
      const current: AdminOrder = result.data;

      setOrders((prev) => ({ ...prev, [current.id]: current }));
      setSelectedId(current.id);
      setLoading(false); // main order foran dikh jaye

      // Customer ke baaki orders background mein load hote hain
      try {
        const customersResult = await adminOrderService.getAllCustomers();

        const customer = customersResult.data?.find(
          (item: CustomerListResponse) => item.id === current.customerId
        );

        const ids: number[] = customer?.orderIds ?? [current.id];
        setCustomerOrderIds(ids);

        const others = ids.filter((id) => id !== current.id);

        const settled = await Promise.allSettled(
          others.map((id) => adminOrderService.getById(id))
        );

        setOrders((prev) => {
          const next = { ...prev };
          settled.forEach((res) => {
            if (res.status === "fulfilled" && res.value?.data) {
              next[res.value.data.id] = res.value.data;
            }
          });
          return next;
        });
      } catch {
        // Order details chalte rahein, chahe customer list fail ho
        setCustomerOrderIds([current.id]);
      }
    } catch (err) {
      setError(getMessage(err, "Unable to load order details."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(initialId);
  }, [loadAll, initialId]);

  // Page reload ke bagair order switch, URL bhi update hota hai
  const handleOrderSelect = async (id: number) => {
    if (id === selectedId) return;

    setSelectedId(id);
    window.history.replaceState(null, "", `/admin/orders/${id}`);

    if (!orders[id]) {
      try {
        const result = await adminOrderService.getById(id);
        setOrders((prev) => ({ ...prev, [id]: result.data }));
      } catch (err) {
        notify.error(getMessage(err, "Unable to load this order."));
      }
    }
  };

  // OrderContent error khud dikhata hai, is liye yahan throw hota hai
  const handleUpdateStatus = async (status: number, note: string) => {
    try {
      await adminOrderService.updateStatus(selectedId, {
        status: status as OrderStatus,
        note: note || null,
      });
    } catch (err) {
      throw new Error(getMessage(err, "Unable to update order status."));
    }

    notify.updated("Order status updated.");

    // Sirf isi order ka data chup-chaap refresh
    try {
      const result = await adminOrderService.getById(selectedId);
      setOrders((prev) => ({ ...prev, [selectedId]: result.data }));
    } catch {
      // status update ho chuka hai
    }
  };

  const order = orders[selectedId] ?? null;
  const headerOrder = order ?? Object.values(orders)[0] ?? null;
  const hasMultipleOrders = customerOrderIds.length > 1;

  return (
    <div className="space-y-5 font-sans">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.push("/admin/orders")}
          className="inline-flex items-center gap-2 text-sm font-medium !text-slate-500 transition-colors hover:!text-indigo-600"
        >
          <ArrowLeft size={17} />
          Back to Orders
        </button>

        <Button
          variant="secondary"
          onClick={() => void loadAll(selectedId)}
          disabled={loading}
          leftIcon={<RefreshCw size={16} strokeWidth={2} />}
        >
          Refresh
        </Button>
      </div>

      {loading && !headerOrder ? (
        <div className="flex min-h-80 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Loader size="md" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>

          <Button onClick={() => void loadAll(selectedId)} className="mt-4">
            Try Again
          </Button>
        </div>
      ) : headerOrder ? (
        <>
          {/* Customer header: naam sirf yahin */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 ring-4 ring-indigo-50/60">
                  <UserRound size={22} />
                </div>

                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold text-slate-900">
                    {headerOrder.customerName}
                  </h1>

                  <div className="mt-1 flex flex-col gap-1 text-sm text-slate-500 sm:flex-row sm:items-center sm:gap-4">
                    {headerOrder.customerEmail && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={14} className="shrink-0 text-slate-400" />
                        <span className="truncate">
                          {headerOrder.customerEmail}
                        </span>
                      </span>
                    )}

                    {headerOrder.customerPhone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={14} className="shrink-0 text-slate-400" />
                        {headerOrder.customerPhone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {hasMultipleOrders && (
                <span className="inline-flex items-center self-start rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15 sm:self-center">
                  {customerOrderIds.length} Orders
                </span>
              )}
            </div>

            {/* Order switcher: sirf jab 1 se zyada orders hon */}
            {hasMultipleOrders && (
              <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {customerOrderIds.map((id) => {
                    const isActive = id === selectedId;

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => void handleOrderSelect(id)}
                        aria-current={isActive ? "page" : undefined}
                        className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                          isActive
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        }`}
                      >
                        {orders[id]?.orderNumber ?? `#${id}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Order details: koi extra heading nahi, OrderContent apna header khud dikhata hai */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            {order ? (
              <OrderContent
                key={order.id}
                order={order}
                onUpdateStatus={handleUpdateStatus}
                hideCustomer
              />
            ) : (
              <div className="flex min-h-60 items-center justify-center">
                <Loader size="md" />
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}