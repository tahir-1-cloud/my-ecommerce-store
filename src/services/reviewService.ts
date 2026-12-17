
import { apiRequest } from "@/lib/apiclient";

import type {
  ReviewApiResponse,
  EligibleReviewProduct,
  CreateProductReviewRequest,
  UpdateReviewStatusRequest,
  ProductReviewSummary,
  ReviewList,
  ReviewStatus,
} from "@/types/review";

// GET requests
async function getData<T>(url: string): Promise<T> {
  const response = await apiRequest<ReviewApiResponse<T>>(url);

  if (!response.status) {
    throw new Error(response.message || "Request failed.");
  }

  return response.data;
}

// POST / PUT requests (backend returns status and message only)
async function sendAction(
  url: string,
  method: "POST" | "PUT",
  body: unknown
): Promise<void> {
  const response = await apiRequest<ReviewApiResponse<unknown>>(url, {
    method,
    body: JSON.stringify(body),
  });

  if (!response.status) {
    throw new Error(response.message || "Request failed.");
  }
}

export const reviewService = {
  // CUSTOMER APIs
// CUSTOMER APIs
getEligibleProducts: () =>
  getData<EligibleReviewProduct[]>(
    "ProductReviews/customer/reviews/eligible-products"
  ),

submitReview: (data: CreateProductReviewRequest) =>
  sendAction("ProductReviews/customer/reviews", "POST", data),

getMyReviews: (page = 1, pageSize = 10) =>
  getData<ReviewList>(
    `ProductReviews/customer/reviews/my-reviews?page=${page}&pageSize=${pageSize}`
  ),

// ADMIN APIs
getAdminReviews: (page = 1, pageSize = 10, status?: ReviewStatus) => {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });

  if (status !== undefined) {
    params.append("status", String(status));
  }

  return getData<ReviewList>(
    `ProductReviews/admin/reviews?${params.toString()}`
  );
},

updateReviewStatus: (id: number, data: UpdateReviewStatusRequest) =>
  sendAction(`ProductReviews/admin/reviews/${id}/status`, "PUT", data),

// PUBLIC APIs
getProductReviews: (productId: number, page = 1, pageSize = 10) =>
  getData<ProductReviewSummary>(
    `ProductReviews/products/${productId}/reviews?page=${page}&pageSize=${pageSize}`
  ),
};