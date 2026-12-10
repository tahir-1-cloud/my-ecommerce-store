"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock3,
  CreditCard,
  Eye,
  LayoutGrid,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Wallet,
} from "lucide-react";

import DashboardCard from "../components/DashboardCard";
import Button from "@/app/admin/components/ui/Button";
import IconButton from "@/app/admin/components/ui/IconButton";
import Loader from "@/app/admin/components/ui/Loader";
import Modal from "@/app/admin/components/ui/Modal";
import { Input, Select } from "@/app/admin/components/ui/Field";

import { adminPaymentService } from "@/services/adminPaymentService";
import type {
  AdminPayment,
  AdminPaymentFilter,
  AdminPaymentSummary,
  CurrencyPaymentSummary,
  PaymentMethod,
  PaymentStatus,
  AdminPaymentDetail,
} from "@/types/adminpayment";

import { notify } from "@/lib/notify";
import { ApiError } from "@/lib/apierror";

const PAGE_SIZE = 10;

const getMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
  }).format(amount ?? 0);
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function paymentMethodLabel(method: PaymentMethod) {
  return method === 1 ? "Cash on Delivery" : "Card";
}

function paymentStatusLabel(status: PaymentStatus) {
  const labels: Record<PaymentStatus, string> = {
    1: "Pending",
    2: "Paid",
    3: "Failed",
    4: "Refunded",
  };

  return labels[status] ?? "Unknown";
}



function StatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    1: "bg-amber-50 text-amber-700 ring-amber-600/20",
    2: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    3: "bg-red-50 text-red-700 ring-red-600/15",
    4: "bg-violet-50 text-violet-700 ring-violet-600/15",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[status] ?? "bg-slate-100 text-slate-600 ring-slate-500/15"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {paymentStatusLabel(status)}
    </span>
  );
}

function MethodBadge({ method }: { method: PaymentMethod }) {
  const cod = method === 1;
  const Icon = cod ? Banknote : CreditCard;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        cod
          ? "bg-amber-50 text-amber-700 ring-amber-600/20"
          : "bg-indigo-50 text-indigo-700 ring-indigo-600/15"
      }`}
    >
      <Icon size={13} strokeWidth={2} />
      {paymentMethodLabel(method)}
    </span>
  );
}

function BreakdownCard({
  title,
  icon: Icon,
  tone,
  rows,
}: {
  title: string;
  icon: React.ElementType;
  tone: string;
  rows: { label: string; value: string; className?: string }[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${tone}`}
        >
          <Icon size={19} strokeWidth={1.9} />
        </span>
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      </div>

      <dl className="space-y-2.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className={`font-semibold ${row.className ?? "text-slate-900"}`}>
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CurrencySummary({ summary }: { summary: CurrencyPaymentSummary }) {
  const money = (value: number) => formatMoney(value, summary.currency);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Payment Overview
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {summary.totalOrders} orders · {summary.totalPayments} payments
          </p>
        </div>

        <div className="flex items-center gap-2">
          {summary.failedPayments > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/15">
              <AlertCircle size={13} />
              {summary.failedPayments} failed
            </span>
          )}
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-100">
            {summary.currency}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard
          title="Total Payment Value"
          value={money(summary.totalOrderValue)}
          icon={Wallet}
          color="indigo"
        />
        <DashboardCard
          title="Collected"
          value={money(summary.totalCollected)}
          icon={CheckCircle2}
          color="emerald"
        />
        <DashboardCard
          title="Outstanding"
          value={money(summary.totalOutstanding)}
          icon={Clock3}
          color="amber"
        />
        <DashboardCard
          title="Refunded"
          value={money(summary.totalRefunded)}
          icon={RotateCcw}
          color="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <BreakdownCard
          title="Cash on Delivery"
          icon={Banknote}
          tone="bg-amber-50 text-amber-600 ring-amber-100"
          rows={[
            { label: "Order Value", value: money(summary.codOrderValue) },
            {
              label: "Collected",
              value: money(summary.codCollected),
              className: "text-emerald-700",
            },
            {
              label: "Pending Collection",
              value: money(summary.codPending),
              className: "text-amber-700",
            },
          ]}
        />

        <BreakdownCard
          title="Card Payments"
          icon={CreditCard}
          tone="bg-indigo-50 text-indigo-600 ring-indigo-100"
          rows={[
            { label: "Order Value", value: money(summary.cardOrderValue) },
            {
              label: "Collected",
              value: money(summary.cardCollected),
              className: "text-emerald-700",
            },
            {
              label: "Pending",
              value: money(summary.cardPending),
              className: "text-amber-700",
            },
          ]}
        />
      </div>
    </section>
  );
}

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold text-slate-900">
        {children}
      </div>
    </div>
  );
}

const methodTabs: { value: string; label: string; icon: React.ElementType }[] = [
  { value: "", label: "All", icon: LayoutGrid },
  { value: "1", label: "Cash on Delivery", icon: Banknote },
  { value: "2", label: "Card", icon: CreditCard },
];

export default function PaymentsPage() {
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [summary, setSummary] = useState<AdminPaymentSummary>({
    currencies: [],
  });

  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [selectedPayment, setSelectedPayment] =
    useState<AdminPaymentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [collectTarget, setCollectTarget] = useState<AdminPayment | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const response = await adminPaymentService.getSummary();

      if (response?.status) {
        setSummary(response.data);
      }
    } catch (error) {
      notify.error(getMessage(error, "Unable to load payment summary."));
    }
  }, []);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    const filters: AdminPaymentFilter = {
      page,
      pageSize: PAGE_SIZE,
      search: search.trim() || undefined,
      paymentMethod: method ? (Number(method) as PaymentMethod) : undefined,
      paymentStatus: status ? (Number(status) as PaymentStatus) : undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      sortBy: "CreatedAt",
      sortOrder: "desc",
    };

    try {
      const response = await adminPaymentService.getAll(filters);

      if (!response?.status) {
        throw new Error(response?.message || "Unable to load payments.");
      }

      setPayments(response.data ?? []);
      setTotalCount(response.pagination?.totalCount ?? 0);
      setTotalPages(Math.max(response.pagination?.totalPages ?? 1, 1));
    } catch (error) {
      setError(getMessage(error, "Unable to load payments."));
    } finally {
      setLoading(false);
    }
  }, [page, search, method, status, fromDate, toDate]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const applyFilters = () => {
    setPage(1);
    void loadPayments();
  };

  const resetFilters = () => {
    setSearch("");
    setMethod("");
    setStatus("");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const hasFilters = !!(search || method || status || fromDate || toDate);

  const handleMarkCollected = async (payment: AdminPayment) => {
    if (payment.method !== 1 || payment.status !== 1 || actionId !== null) {
      return;
    }

    setActionId(payment.id);

    try {
      const response = await adminPaymentService.markAsCollected(payment.id);

      if (!response?.status) {
        throw new Error(response?.message || "Unable to update payment.");
      }

      notify.success("COD payment marked as collected.");
      setCollectTarget(null);

      await Promise.all([loadPayments(), loadSummary()]);
    } catch (error) {
      notify.error(getMessage(error, "Unable to mark payment as collected."));
    } finally {
      setActionId(null);
    }
  };

  const handleViewDetails = async (id: number) => {
    setDetailLoading(true);
    setSelectedPayment(null);

    try {
      const response = await adminPaymentService.getById(id);

      if (!response?.status) {
        throw new Error(response?.message || "Unable to load payment details.");
      }

      setSelectedPayment(response.data);
    } catch (error) {
      notify.error(getMessage(error, "Unable to load payment details."));
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetails = () => {
    if (detailLoading) return;
    setSelectedPayment(null);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Toolbar (title header mein already hai) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-slate-500">
          Manage COD and card payments, collections and refunds.
        </p>

        <Button
          variant="secondary"
          disabled={loading}
          onClick={() => {
            void Promise.all([loadPayments(), loadSummary()]);
          }}
          leftIcon={
            <RefreshCw
              size={16}
              strokeWidth={2}
              className={loading ? "animate-spin" : ""}
            />
          }
        >
          Refresh
        </Button>
      </div>

      {/* Summary */}
      {summary.currencies.map((item) => (
        <CurrencySummary key={item.currency} summary={item} />
      ))}

      {/* Transactions */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Payment Transactions
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              <span className="font-semibold text-slate-900">{totalCount}</span>{" "}
              payment {totalCount === 1 ? "record" : "records"}
            </p>
          </div>

          {/* Method toggle */}
          <div
            role="tablist"
            aria-label="Payment method"
            className="inline-flex w-full gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto"
          >
            {methodTabs.map((tab) => {
              const active = method === tab.value;
              const Icon = tab.icon;

              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMethod(tab.value);
                    setPage(1);
                  }}
                  className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg !border px-3.5 py-2 text-sm font-semibold transition-colors duration-150 sm:flex-none ${
                    active
                      ? "!border-[#4338ca] !bg-[#4f46e5] !text-white shadow-sm shadow-indigo-600/30"
                      : "!border-transparent !bg-transparent !text-slate-600 hover:!bg-white hover:!text-slate-900"
                  }`}
                >
                  <Icon size={15} strokeWidth={2} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters */}
        <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div
              className="md:col-span-2"
              onKeyDown={(event) => {
                if (event.key === "Enter") applyFilters();
              }}
            >
              <Input
                label="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Order, customer or transaction..."
              />
            </div>

            <Select
              label="Status"
              placeholder="All statuses"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              options={[
                { label: "Pending", value: "1" },
                { label: "Paid", value: "2" },
                { label: "Failed", value: "3" },
                { label: "Refunded", value: "4" },
              ]}
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="From"
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="To"
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              onClick={resetFilters}
              disabled={!hasFilters}
            >
              Clear Filters
            </Button>
            <Button onClick={applyFilters}>Apply Filters</Button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-5 mt-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 sm:mx-6"
          >
            <AlertCircle size={18} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => void loadPayments()}
              className="!bg-transparent font-semibold !text-red-700 underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Table */}
                {/* Table */}
        <div className="p-5 sm:p-6">
          <div className="rounded-xl border border-slate-200">
            <div className="payments-scroll overflow-x-auto rounded-xl">
              <table className="w-full min-w-[1000px] text-left text-sm">
              <thead>
                <tr className="bg-[#252268] text-xs font-semibold uppercase tracking-wide text-white">
                  <th className="px-4 py-3.5">Order / Customer</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Created</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16">
                      <Loader size="md" />
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center">
                      <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-200">
                        <ReceiptText size={22} strokeWidth={1.8} />
                      </span>
                      <p className="text-sm font-semibold text-slate-700">
                        No payment records found
                      </p>
                      <p className="mt-0.5 text-sm text-slate-500">
                        Try changing or clearing your filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="transition-colors hover:bg-indigo-50/40"
                    >
                      <td className="px-4 py-4">
                        <p className="font-semibold text-indigo-700">
                          {payment.orderNumber}
                        </p>
                        <p className="mt-0.5 font-medium text-slate-800">
                          {payment.customerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {payment.customerEmail}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <MethodBadge method={payment.method} />
                      </td>

                      <td className="px-4 py-4 font-medium text-slate-700">
                        {payment.provider}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-900">
                        {formatMoney(payment.amount, payment.currency)}
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={payment.status} />
                      </td>

                      <td className="max-w-[170px] truncate px-4 py-4 text-xs text-slate-500">
                        {payment.transactionId || "—"}
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                        {formatDate(payment.createdAt)}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <IconButton
                            label={`View payment for ${payment.orderNumber}`}
                            tone="primary"
                            icon={<Eye size={16} strokeWidth={1.9} />}
                            onClick={() => void handleViewDetails(payment.id)}
                          />

                          {payment.method === 1 && payment.status === 1 && (
                            <Button
                              size="sm"
                              disabled={actionId !== null}
                              onClick={() => setCollectTarget(payment)}
                              leftIcon={
                                <CheckCircle2 size={15} strokeWidth={2} />
                              }
                            >
                              Mark Collected
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

          {/* Pagination */}
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Page{" "}
              <span className="font-semibold text-slate-900">{page}</span> of{" "}
              <span className="font-semibold text-slate-900">{totalPages}</span>
              {" · "}
              {totalCount} records
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Mark collected confirm */}
      {collectTarget && (
        <Modal
          title="Confirm cash collection"
          description={`Order ${collectTarget.orderNumber}`}
          icon={<Banknote size={19} strokeWidth={1.9} />}
          size="md"
          onClose={() => setCollectTarget(null)}
          closeDisabled={actionId !== null}
        >
          <div className="space-y-4 p-6">
            <p className="text-sm leading-6 text-slate-600">
              Confirm that cash has actually been received for this order. This
              will mark the payment as paid.
            </p>

            <dl className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Customer</dt>
                <dd className="font-semibold text-slate-900">
                  {collectTarget.customerName}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-bold text-indigo-700">
                  {formatMoney(collectTarget.amount, collectTarget.currency)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => setCollectTarget(null)}
              disabled={actionId !== null}
            >
              Cancel
            </Button>
            <Button
              loading={actionId === collectTarget.id}
              onClick={() => void handleMarkCollected(collectTarget)}
            >
              Yes, mark collected
            </Button>
          </div>
        </Modal>
      )}

      {/* Details */}
      {(detailLoading || selectedPayment) && (
        <Modal
          title="Payment Details"
          description={selectedPayment?.orderNumber}
          icon={<ReceiptText size={19} strokeWidth={1.9} />}
          size="lg"
          onClose={closeDetails}
          closeDisabled={detailLoading}
        >
          <div className="max-h-[70vh] overflow-y-auto p-5 sm:p-6">
            {detailLoading || !selectedPayment ? (
              <div className="flex min-h-64 items-center justify-center">
                <Loader size="md" />
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <MethodBadge method={selectedPayment.method} />
                  <StatusBadge status={selectedPayment.status} />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <DetailItem label="Customer name">
                    {selectedPayment.customerName}
                  </DetailItem>
                  <DetailItem label="Email">
                    {selectedPayment.customerEmail}
                  </DetailItem>
                  <DetailItem label="Phone">
                    {selectedPayment.customerPhone || "—"}
                  </DetailItem>
                  <DetailItem label="Order status">
                    {selectedPayment.orderStatus}
                  </DetailItem>
                  <DetailItem label="Provider">
                    {selectedPayment.provider}
                  </DetailItem>
                  <DetailItem label="Transaction ID">
                    {selectedPayment.transactionId || "—"}
                  </DetailItem>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Order amount breakdown
                  </h3>

                  <dl className="space-y-2.5 rounded-xl border border-slate-200 p-4 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <dt>Subtotal</dt>
                      <dd className="font-medium text-slate-900">
                        {formatMoney(
                          selectedPayment.subtotal,
                          selectedPayment.currency
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Shipping</dt>
                      <dd className="font-medium text-slate-900">
                        {formatMoney(
                          selectedPayment.shippingAmount,
                          selectedPayment.currency
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Discount</dt>
                      <dd className="font-medium text-emerald-700">
                        {formatMoney(
                          selectedPayment.discountAmount,
                          selectedPayment.currency
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Tax</dt>
                      <dd className="font-medium text-slate-900">
                        {formatMoney(
                          selectedPayment.taxAmount,
                          selectedPayment.currency
                        )}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-3.5 py-3 ring-1 ring-inset ring-indigo-100">
                      <dt className="font-semibold text-slate-900">
                        Order total
                      </dt>
                      <dd className="text-lg font-bold text-indigo-700">
                        {formatMoney(
                          selectedPayment.orderTotal,
                          selectedPayment.currency
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <DetailItem label="Created at">
                    {formatDate(selectedPayment.createdAt)}
                  </DetailItem>
                  <DetailItem label="Paid at">
                    {formatDate(selectedPayment.paidAt)}
                  </DetailItem>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-6 py-4">
            <Button
              variant="secondary"
              onClick={closeDetails}
              disabled={detailLoading}
            >
              Close
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}