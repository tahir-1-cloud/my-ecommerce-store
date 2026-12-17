using Ecommerce.Domain.Common;
using Ecommerce.Domain.Enum;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Domain.Entities
{
    public class ProductReview:BaseEntity
    {
        public int ProductId { get; set; }

        public Guid UserId { get; set; }

        public int Rating { get; set; }

        public string Title { get; set; } = string.Empty;

        public string Comment { get; set; } = string.Empty;

        public ReviewStatus Status { get; set; } = ReviewStatus.Pending;

        public Product Product { get; set; } = null!;
    }
}
