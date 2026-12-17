
export type ReviewStatus = 1 | 2 | 3;

// 1 = Pending
// 2 = Published
// 3 = Rejected

export interface ReviewApiResponse<T = unknown> {
  status: boolean;
  message: string;
  data: T;
}

// Eligible products for customer review
export interface EligibleReviewProduct {
  productId: number;
  productName: string;
}

// Submit review request
export interface CreateProductReviewRequest {
  productId: number;
  rating: number;
  title: string;
  comment: string;
}

// Update review status request (Admin)
export interface UpdateReviewStatusRequest {
  status: ReviewStatus;
}

// Common review response
export interface ProductReview {
  id: number;
  productId: number;
  productName: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
  isVerifiedPurchase: boolean;
}

// Paginated reviews (Customer + Admin)
export interface ReviewList {
  totalCount: number;
  page: number;
  pageSize: number;
  items: ProductReview[];
}

// Public product reviews summary
export interface ProductReviewSummary {
  totalReviews: number;
  averageRating: number;
  reviews: ProductReview[];
}

// Submit / Update status API response
export interface ReviewActionResponse {
  status: boolean;
  message: string;
}
