export type PaymentMethod = 1 | 2;
// 1 = CashOnDelivery
// 2 = Card

export type PaymentStatus = 1 | 2 | 3 | 4;
// 1 = Pending
// 2 = Paid
// 3 = Failed
// 4 = Refunded

export interface AdminPayment {
  id: number;
  orderId: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  provider: string;
  method: PaymentMethod;
  amount: number;
  currency: string;
  status: PaymentStatus;
  transactionId: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminPaymentFilter {
  page: number;
  pageSize: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  search?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
  pagination?: PaginationMeta;
}

export interface CurrencyPaymentSummary {
  currency: string;
  totalOrders: number;
  totalPayments: number;
  totalOrderValue: number;
  totalCollected: number;
  totalOutstanding: number;
  totalRefunded: number;

  codOrderValue: number;
  codCollected: number;
  codPending: number;

  cardOrderValue: number;
  cardCollected: number;
  cardPending: number;

  failedPayments: number;
}

export interface AdminPaymentSummary {
  currencies: CurrencyPaymentSummary[];
}

export interface AdminPaymentDetail extends AdminPayment {
  customerPhone: string;
  orderStatus: number;
  orderPaymentStatus: PaymentStatus;

  subtotal: number;
  shippingAmount: number;
  discountAmount: number;
  taxAmount: number;
  orderTotal: number;
}