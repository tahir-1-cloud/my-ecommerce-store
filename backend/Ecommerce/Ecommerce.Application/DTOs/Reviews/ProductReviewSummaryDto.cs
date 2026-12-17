using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.DTOs.Reviews
{
    public class ProductReviewSummaryDto
    {
        public int TotalReviews { get; set; }
        public decimal AverageRating { get; set; }

        public List<ProductReviewDto> Reviews { get; set; } = new();
    }
}
