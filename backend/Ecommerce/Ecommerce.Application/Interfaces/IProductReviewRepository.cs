using Ecommerce.Application.DTOs.Reviews;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.Interfaces
{
    public interface IProductReviewRepository
    {
        Task<bool> ProductExistsAsync(int productId,CancellationToken cancellationToken = default);

        Task<bool> HasDeliveredPurchaseAsync(
            Guid userId,
            int productId,
            CancellationToken cancellationToken = default);

        Task<ProductReview?> GetByUserAndProductAsync(
            Guid userId,
            int productId,
            CancellationToken cancellationToken = default);

        Task<ProductReview?> GetByIdAsync(
            int id,
            CancellationToken cancellationToken = default);

        Task AddAsync(
            ProductReview review,
            CancellationToken cancellationToken = default);

        Task UpdateAsync(
            ProductReview review,
            CancellationToken cancellationToken = default);

        Task<List<EligibleReviewProductDto>> GetEligibleProductsAsync(
            Guid userId,
            CancellationToken cancellationToken = default);

        Task<ReviewListDto> GetCustomerReviewsAsync(
            Guid userId,
            int page,
            int pageSize,
            CancellationToken cancellationToken = default);

        Task<ReviewListDto> GetAdminReviewsAsync(
            ReviewStatus? status,
            int page,
            int pageSize,
            CancellationToken cancellationToken = default);

        Task<ProductReviewSummaryDto> GetPublishedReviewsAsync(
            int productId,
            int page,
            int pageSize,
            CancellationToken cancellationToken = default);
    }
}
