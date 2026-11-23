"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";

import Button from "@/app/admin/components/ui/Button";
import Loader from "@/app/admin/components/ui/Loader";
import { OrderContent } from "@/app/admin/components/details/OrderContent";
import { adminOrderService } from "@/services/adminOrderService";
import { notify } from "@/lib/notify";
import { ApiError } from "@/lib/apierror";

import type { AdminOrder, OrderStatus } from "@/types/orders";

const getMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;

export default function OrderDetailsPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const orderId = Number(params.id);

  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!Number.isInteger(orderId) || orderId <= 0) {
        setError("Invalid order ID.");
        setLoading(false);
        return;
      }

      try {
        if (!silent) setLoading(true);
        setError(null);

        const result = await adminOrderService.getById(orderId);
        setOrder(result.data);
      } catch (err) {
        setError(getMessage(err, "Unable to load order details."));
      } finally {
        setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    void fetchOrder();
  }, [fetchOrder]);

  // OrderContent error khud dikhata hai, is liye yahan throw hota hai
  const handleUpdateStatus = async (status: number, note: string) => {
    try {
      await adminOrderService.updateStatus(orderId, {
        status: status as OrderStatus,
        note: note || null,
      });
    } catch (err) {
      throw new Error(getMessage(err, "Unable to update order status."));
    }

    notify.updated("Order status updated.");

    // Page par loader nahi, data chup-chaap refresh
    await fetchOrder(true);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Toolbar (page title header mein already hai) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => router.push("/admin/orders")}
            className="mb-2 inline-flex items-center gap-2 text-sm font-medium !text-slate-500 transition-colors hover:!text-indigo-600"
          >
            <ArrowLeft size={17} />
            Back to Orders
          </button>

          <p className="text-sm text-slate-500">
            Review order information and manage its status.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => void fetchOrder()}
          disabled={loading}
          leftIcon={<RefreshCw size={16} strokeWidth={2} />}
        >
          Refresh Order
        </Button>
      </div>

      {/* Content */}
      {loading ? (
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

          <Button onClick={() => void fetchOrder()} className="mt-4">
            Try Again
          </Button>
        </div>
      ) : order ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <OrderContent order={order} onUpdateStatus={handleUpdateStatus} />
        </div>
      ) : null}
    </div>
  );
}