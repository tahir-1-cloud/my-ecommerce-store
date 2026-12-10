
import { apiRequest } from "@/lib/apiclient";

import type {
  AdminPayment,
  AdminPaymentFilter,
  AdminPaymentSummary,
  AdminPaymentDetail,
} from "@/types/adminpayment";

export const adminPaymentService = {
  getAll: (filters: AdminPaymentFilter) => {
    const params = new URLSearchParams();

    params.set("page", String(filters.page));
    params.set("pageSize", String(filters.pageSize));

    if (filters.paymentMethod !== undefined) {
      params.set("paymentMethod", String(filters.paymentMethod));
    }

    if (filters.paymentStatus !== undefined) {
      params.set("paymentStatus", String(filters.paymentStatus));
    }

    if (filters.search?.trim()) {
      params.set("search", filters.search.trim());
    }

    if (filters.fromDate) {
      params.set("fromDate", filters.fromDate);
    }

    if (filters.toDate) {
      params.set("toDate", filters.toDate);
    }

    if (filters.sortBy) {
      params.set("sortBy", filters.sortBy);
    }

    if (filters.sortOrder) {
      params.set("sortOrder", filters.sortOrder);
    }

    return apiRequest<{
      status: boolean;
      message?: string;
      data: AdminPayment[];
      pagination: {
        page: number;
        pageSize: number;
        totalCount: number;
        totalPages: number;
      };
    }>(
      `/admin/payments/GetAllPayments?${params.toString()}`
    );
  },

  getSummary: () =>
    apiRequest<{
      status: boolean;
      message?: string;
      data: AdminPaymentSummary;
    }>("/admin/payments/summary"),

getById: (id: number) =>
  apiRequest<{
    status: boolean;
    message?: string;
    data: AdminPaymentDetail;
  }>(`/admin/payments/${id}`),

  markAsCollected: (id: number) =>
    apiRequest<{
      status: boolean;
      message?: string;
      data: boolean;
    }>(`/admin/payments/${id}/mark-collected`, {
      method: "POST",
    }),
};
