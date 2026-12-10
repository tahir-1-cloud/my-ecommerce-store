using Ecommerce.Domain.Enum;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.DTOs.Payments
{
    public class AdminPaymentDetailDto
    {
        public int Id { get; set; }

        public int OrderId { get; set; }
        public string OrderNumber { get; set; } = string.Empty;

        public string CustomerName { get; set; } = string.Empty;
        public string? CustomerEmail { get; set; }
        public string? CustomerPhone { get; set; }

        public string Provider { get; set; } = string.Empty;
        public PaymentMethod Method { get; set; }

        public decimal Amount { get; set; }
        public string Currency { get; set; } = string.Empty;

        public PaymentStatus Status { get; set; }
        public string? TransactionId { get; set; }

        public OrderStatus OrderStatus { get; set; }
        public PaymentStatus OrderPaymentStatus { get; set; }

        public decimal Subtotal { get; set; }
        public decimal ShippingAmount { get; set; }
        public decimal DiscountAmount { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal OrderTotal { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? PaidAt { get; set; }
    }
}
