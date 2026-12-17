
using Ecommerce.Application.DTOs.Reviews;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using Ecommerce.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Infrastructure.Repositories;

public class ProductReviewRepository : IProductReviewRepository
{
    private readonly EcommerceDbContext _context;

    public ProductReviewRepository(EcommerceDbContext context)
    {
        _context = context;
    }

    public async Task<bool> ProductExistsAsync(
        int productId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Products
            .AnyAsync(x => x.Id == productId, cancellationToken);
    }

    public async Task<bool> HasDeliveredPurchaseAsync(
        Guid userId,
        int productId,
        CancellationToken cancellationToken = default)
    {
        return await _context.OrderItems
            .AnyAsync(
                x =>
                    x.ProductVariant.ProductId == productId &&
                    x.Order.UserId == userId &&
                    x.Order.Status == OrderStatus.Delivered,
                cancellationToken);
    }

    public async Task<ProductReview?> GetByUserAndProductAsync(
        Guid userId,
        int productId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ProductReviews
            .FirstOrDefaultAsync(
                x => x.UserId == userId && x.ProductId == productId,
                cancellationToken);
    }

    public async Task<ProductReview?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        return await _context.ProductReviews
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
    }

    public async Task AddAsync(
        ProductReview review,
        CancellationToken cancellationToken = default)
    {
        await _context.ProductReviews.AddAsync(review, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(
        ProductReview review,
        CancellationToken cancellationToken = default)
    {
        _context.ProductReviews.Update(review);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<EligibleReviewProductDto>> GetEligibleProductsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        return await _context.OrderItems
            .AsNoTracking()
            .Where(x =>
                x.Order.UserId == userId &&
                x.Order.Status == OrderStatus.Delivered &&
                !_context.ProductReviews.Any(r =>
                    r.UserId == userId &&
                    r.ProductId == x.ProductVariant.ProductId))
            .Select(x => new EligibleReviewProductDto
            {
                ProductId = x.ProductVariant.ProductId,
                ProductName = x.ProductVariant.Product.Name
            })
            .Distinct()
            .OrderBy(x => x.ProductName)
            .ToListAsync(cancellationToken);
    }

    public async Task<ReviewListDto> GetCustomerReviewsAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query =
            from review in _context.ProductReviews.AsNoTracking()
            join product in _context.Products.AsNoTracking()
                on review.ProductId equals product.Id
            join user in _context.Users.AsNoTracking()
                on review.UserId equals user.Id
            where review.UserId == userId
            orderby review.CreatedAt descending
            select new ProductReviewDto
            {
                Id = review.Id,
                ProductId = review.ProductId,
                ProductName = product.Name,
                CustomerName = (user.FirstName + " " + user.LastName).Trim(),
                Rating = review.Rating,
                Title = review.Title,
                Comment = review.Comment,
                Status = review.Status,
                CreatedAt = review.CreatedAt,
                IsVerifiedPurchase = true
            };

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new ReviewListDto
        {
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            Items = items
        };
    }

    public async Task<ReviewListDto> GetAdminReviewsAsync(
        ReviewStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query =
            from review in _context.ProductReviews.AsNoTracking()
            join product in _context.Products.AsNoTracking()
                on review.ProductId equals product.Id
            join user in _context.Users.AsNoTracking()
                on review.UserId equals user.Id
            select new ProductReviewDto
            {
                Id = review.Id,
                ProductId = review.ProductId,
                ProductName = product.Name,
                CustomerName = (user.FirstName + " " + user.LastName).Trim(),
                Rating = review.Rating,
                Title = review.Title,
                Comment = review.Comment,
                Status = review.Status,
                CreatedAt = review.CreatedAt,
                IsVerifiedPurchase = true
            };

        if (status.HasValue)
        {
            query = query.Where(x => x.Status == status.Value);
        }

        query = query.OrderByDescending(x => x.CreatedAt);

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new ReviewListDto
        {
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            Items = items
        };
    }

    public async Task<ProductReviewSummaryDto> GetPublishedReviewsAsync(
        int productId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query =
            from review in _context.ProductReviews.AsNoTracking()
            join product in _context.Products.AsNoTracking()
                on review.ProductId equals product.Id
            join user in _context.Users.AsNoTracking()
                on review.UserId equals user.Id
            where review.ProductId == productId &&
                  review.Status == ReviewStatus.Published
            select new ProductReviewDto
            {
                Id = review.Id,
                ProductId = review.ProductId,
                ProductName = product.Name,
                CustomerName = (user.FirstName + " " + user.LastName).Trim(),
                Rating = review.Rating,
                Title = review.Title,
                Comment = review.Comment,
                Status = review.Status,
                CreatedAt = review.CreatedAt,
                IsVerifiedPurchase = true
            };

        var totalReviews = await query.CountAsync(cancellationToken);

        var averageRating = totalReviews == 0
            ? 0
            : await query.AverageAsync(
                x => (double)x.Rating,
                cancellationToken);

        var reviews = await query
            .OrderByDescending(x => x.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new ProductReviewSummaryDto
        {
            TotalReviews = totalReviews,
            AverageRating = Math.Round((decimal)averageRating, 1),
            Reviews = reviews
        };
    }
}
