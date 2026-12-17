using Ecommerce.Domain.Enum;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.DTOs.Reviews
{
    public class ProductReviewDto
    {
        public int Id { get; set; }
        public int ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;

        public string CustomerName { get; set; } = string.Empty;

        public int Rating { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Comment { get; set; } = string.Empty;

        public ReviewStatus Status { get; set; }

        public DateTime CreatedAt { get; set; }

        public bool IsVerifiedPurchase { get; set; } = true;
    }
}
