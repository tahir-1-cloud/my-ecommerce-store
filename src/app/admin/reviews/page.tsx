
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  Clock3,
  MessageSquareOff,
  RefreshCw,
  Star,
  XCircle,
} from "lucide-react";

import DashboardCard from "../components/DashboardCard";
import Button from "@/app/admin/components/ui/Button";
import Loader from "@/app/admin/components/ui/Loader";
import Modal from "@/app/admin/components/ui/Modal";

import { reviewService } from "@/services/reviewService";
import { notify } from "@/lib/notify";

import type {
  ProductReview,
  ReviewList,
  ReviewStatus,
} from "@/types/review";

const PAGE_SIZE = 10;

type FilterStatus = ReviewStatus | "all";

const getStatusLabel = (status: ReviewStatus) => {
  switch (status) {
    case 1:
      return "Pending";
    case 2:
      return "Published";
    case 3:
      return "Rejected";
    default:
      return "Unknown";
  }
};

const getStatusClasses = (status: ReviewStatus) => {
  switch (status) {
    case 1:
      return "bg-amber-50 text-amber-700 ring-amber-600/20";
    case 2:
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/15";
    case 3:
      return "bg-red-50 text-red-700 ring-red-600/15";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-500/15";
  }
};

const formatDate = (date: string) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function StatusBadge({ status }: { status: ReviewStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStatusClasses(
        status
      )}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {getStatusLabel(status)}
    </span>
  );
}

// Rating stars
function Stars({ rating }: { rating: number }) {
  const safeRating = Math.max(0, Math.min(5, rating));

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5" aria-label={`${safeRating} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            size={17}
            strokeWidth={1.8}
            className={
              index < safeRating
                ? "fill-amber-400 text-amber-400"
                : "fill-slate-100 text-slate-300"
            }
          />
        ))}
      </div>

      <span className="text-xs font-semibold text-slate-700">
        {safeRating}/5
      </span>
    </div>
  );
}

function VerifiedBadge() {
  return (
    <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
      <BadgeCheck size={14} strokeWidth={2} />
      Verified purchase
    </span>
  );
}

function ReviewActions({
  review,
  actionId,
  onAction,
}: {
  review: ProductReview;
  actionId: number | null;
  onAction: (review: ProductReview, status: ReviewStatus) => void;
}) {
  if (review.status !== 1) {
    return <p className="text-right text-xs text-slate-400">—</p>;
  }

  const busy = actionId !== null;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        size="sm"
        disabled={busy}
        onClick={() => onAction(review, 2)}
        leftIcon={<CheckCircle2 size={15} strokeWidth={2} />}
      >
        Publish
      </Button>

      <Button
        size="sm"
        variant="danger"
        disabled={busy}
        onClick={() => onAction(review, 3)}
        leftIcon={<XCircle size={15} strokeWidth={2} />}
      >
        Reject
      </Button>
    </div>
  );
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterStatus>(1);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [counts, setCounts] = useState({
    pending: 0,
    published: 0,
    rejected: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [actionId, setActionId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [confirm, setConfirm] = useState<{
    review: ProductReview;
    status: ReviewStatus;
  } | null>(null);

  // Prevent older API responses from replacing newer filter results.
  const requestIdRef = useRef(0);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const loadCounts = useCallback(async () => {
    try {
      const [pending, published, rejected] = await Promise.all([
        reviewService.getAdminReviews(1, 1, 1),
        reviewService.getAdminReviews(1, 1, 2),
        reviewService.getAdminReviews(1, 1, 3),
      ]);

      setCounts({
        pending: pending.totalCount,
        published: published.totalCount,
        rejected: rejected.totalCount,
      });
    } catch {
      // Counts are supplementary; listing can still work.
    }
  }, []);

  const loadReviews = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    try {
      setIsRefreshing(true);
      setError("");

      const status = activeFilter === "all" ? undefined : activeFilter;

      const response: ReviewList = await reviewService.getAdminReviews(
        currentPage,
        PAGE_SIZE,
        status
      );

      // Ignore outdated response.
      if (requestId !== requestIdRef.current) return;

      setReviews(response.items ?? []);
      setTotalCount(response.totalCount ?? 0);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      setError(
        err instanceof Error ? err.message : "Unable to load reviews."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [activeFilter, currentPage]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  const handleFilterChange = (filter: FilterStatus) => {
    if (filter === activeFilter && currentPage === 1) return;

    setActiveFilter(filter);
    setCurrentPage(1);
  };

  const handleReviewAction = async (
    review: ProductReview,
    status: ReviewStatus
  ) => {
    try {
      setActionId(review.id);

      await reviewService.updateReviewStatus(review.id, { status });

      if (status === 2) {
        notify.created("Review published successfully.");
      } else {
        notify.deleted("Review rejected successfully.");
      }

      setConfirm(null);

      await Promise.all([loadReviews(), loadCounts()]);
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Unable to update review status."
      );
    } finally {
      setActionId(null);
    }
  };

  const tabs: { label: string; value: FilterStatus }[] = [
    { label: "Pending", value: 1},
    { label: "Published", value: 2 },
    { label: "Rejected", value: 3 },
    {
      label: "All",
      value: "all"
    //   count: counts.pending + counts.published + counts.rejected,
    },
  ];

  const publishing = confirm?.status === 2;

  return (
    <div className="space-y-6 font-sans">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-slate-500">
          Manage customer reviews and control which appear on your store.
        </p>

        <Button
          variant="secondary"
          disabled={isRefreshing}
          onClick={() => {
            void Promise.all([loadReviews(), loadCounts()]);
          }}
          leftIcon={
            <RefreshCw
              size={16}
              strokeWidth={2}
              className={isRefreshing ? "animate-spin" : ""}
            />
          }
        >
          Refresh
        </Button>
      </div>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <DashboardCard
          title="Pending Reviews"
          value={counts.pending}
          icon={Clock3}
          color="amber"
        />

        <DashboardCard
          title="Published Reviews"
          value={counts.published}
          icon={CheckCircle2}
          color="emerald"
        />

        <DashboardCard
          title="Rejected Reviews"
          value={counts.rejected}
          icon={XCircle}
          color="violet"
        />
      </section>

      {/* Reviews */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Customer Reviews
            </h2>

            <p className="mt-0.5 text-sm text-slate-500">
              <span className="font-semibold text-slate-900">{totalCount}</span>{" "}
              review{totalCount !== 1 ? "s" : ""} found
            </p>
          </div>

          {/* Status tabs */}
          <div
            role="tablist"
            aria-label="Review status"
            className="inline-flex w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:w-auto"
          >
            {tabs.map((tab) => {
              const active = activeFilter === tab.value;

              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterChange(tab.value)}
                  className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap !border rounded-lg px-3.5 py-2 text-sm font-semibold transition-all duration-200 sm:flex-none ${
                    active
                      ? "!border-[#4338ca] !bg-[#4f46e5] !text-white shadow-sm shadow-indigo-600/30"
                      : "!border-transparent !bg-transparent !text-slate-600 hover:!bg-white hover:!text-slate-900"
                  }`}
                >
                  {tab.label}

             
                </button>
              );
            })}
          </div>
        </div>

        {/* Smooth loading indicator */}
        {isRefreshing && !isLoading && (
          <div className="h-0.5 w-full overflow-hidden bg-indigo-50">
            <div className="h-full w-1/3 animate-[loading_1.2s_ease-in-out_infinite] rounded-full bg-indigo-600" />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-5 mt-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 sm:mx-6"
          >
            <span className="flex-1">{error}</span>

            <button
              type="button"
              onClick={() => void loadReviews()}
              className="!bg-transparent font-semibold !text-red-700 underline"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-72 items-center justify-center">
            <Loader size="md" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-200">
              <MessageSquareOff size={22} strokeWidth={1.8} />
            </span>

            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              No reviews found
            </h3>

            <p className="mt-0.5 max-w-sm text-sm text-slate-500">
              {activeFilter === 1
                ? "There are no pending reviews waiting for approval."
                : "No reviews are available in this category."}
            </p>
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            {/* Desktop table */}
            <div className="hidden rounded-xl border border-slate-200 md:block">
              <div className="reviews-scroll overflow-x-auto rounded-xl">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead>
                    <tr className="bg-[#252268] text-xs font-semibold uppercase tracking-wide text-white">
                      <th className="px-4 py-3.5">Product / Customer</th>
                      <th className="px-4 py-3.5">Rating</th>
                      <th className="px-4 py-3.5">Review</th>
                      <th className="px-4 py-3.5">Date</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {reviews.map((review) => (
                      <tr
                        key={review.id}
                        className="align-top transition-colors hover:bg-indigo-50/40"
                      >
                        <td className="px-4 py-4">
                          <p className="max-w-52 font-semibold text-slate-900">
                            {review.productName}
                          </p>

                          <p className="mt-0.5 text-sm text-slate-500">
                            By {review.customerName}
                          </p>

                          {review.isVerifiedPurchase && <VerifiedBadge />}
                        </td>

                        <td className="px-4 py-4">
                          <Stars rating={review.rating} />
                        </td>

                        <td className="max-w-xs px-4 py-4">
                          <p className="font-semibold text-slate-900">
                            {review.title}
                          </p>

                          <p className="mt-1 line-clamp-3 text-sm leading-5 text-slate-500">
                            {review.comment}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                          {formatDate(review.createdAt)}
                        </td>

                        <td className="px-4 py-4">
                          <StatusBadge status={review.status} />
                        </td>

                        <td className="px-4 py-4">
                          <ReviewActions
                            review={review}
                            actionId={actionId}
                            onAction={(r, s) =>
                              setConfirm({ review: r, status: s })
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="space-y-4 md:hidden">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900">
                        {review.productName}
                      </h3>

                      <p className="mt-0.5 text-sm text-slate-500">
                        By {review.customerName}
                      </p>

                      {review.isVerifiedPurchase && <VerifiedBadge />}
                    </div>

                    <StatusBadge status={review.status} />
                  </div>

                  <div className="mt-3">
                    <Stars rating={review.rating} />
                  </div>

                  <h4 className="mt-3 text-sm font-semibold text-slate-900">
                    {review.title}
                  </h4>

                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                    {review.comment}
                  </p>

                  <p className="mt-3 text-xs text-slate-400">
                    Submitted {formatDate(review.createdAt)}
                  </p>

                  {review.status === 1 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <ReviewActions
                        review={review}
                        actionId={actionId}
                        onAction={(r, s) =>
                          setConfirm({ review: r, status: s })
                        }
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Pagination */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-900">
                  {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, totalCount)}
                </span>{" "}
                of {totalCount} reviews
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1 || isRefreshing}
                  onClick={() => setCurrentPage((page) => page - 1)}
                >
                  Previous
                </Button>

                <span className="px-1 text-sm font-medium text-slate-600">
                  {currentPage} / {Math.max(totalPages, 1)}
                </span>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={
                    currentPage >= totalPages ||
                    totalPages === 0 ||
                    isRefreshing
                  }
                  onClick={() => setCurrentPage((page) => page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      {confirm && (
        <Modal
          title={publishing ? "Publish review?" : "Reject review?"}
          description={confirm.review.productName}
          icon={
            publishing ? (
              <CheckCircle2 size={19} strokeWidth={1.9} />
            ) : (
              <XCircle size={19} strokeWidth={1.9} />
            )
          }
          size="md"
          onClose={() => setConfirm(null)}
          closeDisabled={actionId !== null}
        >
          <div className="space-y-4 p-6">
            <p className="text-sm leading-6 text-slate-600">
              {publishing
                ? "This review will become visible to customers on your store."
                : "This review will not be shown on your store."}
            </p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">
                  {confirm.review.customerName}
                </p>

                <Stars rating={confirm.review.rating} />
              </div>

              <p className="text-sm font-semibold text-slate-800">
                {confirm.review.title}
              </p>

              <p className="mt-1 line-clamp-4 text-sm leading-6 text-slate-600">
                {confirm.review.comment}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => setConfirm(null)}
              disabled={actionId !== null}
            >
              Cancel
            </Button>

            <Button
              variant={publishing ? "primary" : "danger"}
              loading={actionId === confirm.review.id}
              onClick={() =>
                void handleReviewAction(confirm.review, confirm.status)
              }
            >
              {publishing ? "Yes, publish" : "Yes, reject"}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
