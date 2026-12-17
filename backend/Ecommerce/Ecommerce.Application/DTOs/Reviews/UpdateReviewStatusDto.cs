using Ecommerce.Domain.Enum;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.DTOs.Reviews
{
    public class UpdateReviewStatusDto
    {
        public ReviewStatus Status { get; set; }
    }
}
