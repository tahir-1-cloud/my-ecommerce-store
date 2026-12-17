
using System.Security.Claims;
using Ecommerce.Application.DTOs.Reviews;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.API.Controllers;


[ApiController]
[Route("api/ProductReviews")]
public class ProductReviewsController : ControllerBase
{
    private readonly IProductReviewRepository _reviewRepository;

    public ProductReviewsController(
        IProductReviewRepository reviewRepository)
    {
        _reviewRepository = reviewRepository;
    }

    private bool TryGetUserId(out Guid userId)
    {
        var userIdValue =
            User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub");

        return Guid.TryParse(userIdValue, out userId);
    }

    // =====================================================
    // CUSTOMER APIs
    // =====================================================

    // GET: api/customer/reviews/eligible-products
    [Authorize]
    [HttpGet("customer/reviews/eligible-products")]
    public async Task<IActionResult> GetEligibleProducts(
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var result = await _reviewRepository.GetEligibleProductsAsync(
            userId,
            cancellationToken);

        return Ok(new
        {
            status = true,
            message = "Eligible products retrieved successfully.",
            data = result
        });
    }

    // POST: api/customer/reviews
    [Authorize]
    [HttpPost("customer/reviews")]
    public async Task<IActionResult> SubmitReview(
        [FromBody] CreateProductReviewDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var productExists = await _reviewRepository.ProductExistsAsync(
            dto.ProductId,
            cancellationToken);

        if (!productExists)
        {
            return NotFound(new
            {
                status = false,
                message = "Product not found."
            });
        }

        var hasDeliveredPurchase =
            await _reviewRepository.HasDeliveredPurchaseAsync(
                userId,
                dto.ProductId,
                cancellationToken);

        if (!hasDeliveredPurchase)
        {
            return BadRequest(new
            {
                status = false,
                message = "You can only review products from delivered orders."
            });
        }

        var existingReview =
            await _reviewRepository.GetByUserAndProductAsync(
                userId,
                dto.ProductId,
                cancellationToken);

        if (existingReview != null &&
            existingReview.Status != ReviewStatus.Rejected)
        {
            return Conflict(new
            {
                status = false,
                message = "You have already submitted a review for this product."
            });
        }

        if (existingReview != null)
        {
            // Resubmit rejected review.
            existingReview.Rating = dto.Rating;
            existingReview.Title = dto.Title.Trim();
            existingReview.Comment = dto.Comment.Trim();
            existingReview.Status = ReviewStatus.Pending;

            await _reviewRepository.UpdateAsync(
                existingReview,
                cancellationToken);
        }
        else
        {
            var review = new ProductReview
            {
                ProductId = dto.ProductId,
                UserId = userId,
                Rating = dto.Rating,
                Title = dto.Title.Trim(),
                Comment = dto.Comment.Trim(),
                Status = ReviewStatus.Pending
            };

            try
            {
                await _reviewRepository.AddAsync(
                    review,
                    cancellationToken);
            }
            catch (DbUpdateException)
            {
                return Conflict(new
                {
                    status = false,
                    message = "You have already submitted a review for this product."
                });
            }
        }

        return Ok(new
        {
            status = true,
            message = "Review submitted successfully. It is pending admin approval."
        });
    }

    // GET: api/customer/reviews/my-reviews?page=1&pageSize=10
    [Authorize]
    [HttpGet("customer/reviews/my-reviews")]
    public async Task<IActionResult> GetMyReviews(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var result = await _reviewRepository.GetCustomerReviewsAsync(
            userId,
            page,
            pageSize,
            cancellationToken);

        return Ok(new
        {
            status = true,
            message = "Your reviews retrieved successfully.",
            data = result
        });
    }

    // =====================================================
    // ADMIN APIs
    // =====================================================

    // GET: api/admin/reviews?status=Pending&page=1&pageSize=10
    [HttpGet("admin/reviews")]
    public async Task<IActionResult> GetAdminReviews(
        [FromQuery] ReviewStatus? status = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        if (status.HasValue &&
            status.Value != ReviewStatus.Pending &&
            status.Value != ReviewStatus.Published &&
            status.Value != ReviewStatus.Rejected)
        {
            return BadRequest(new
            {
                status = false,
                message = "Invalid review status."
            });
        }

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var result = await _reviewRepository.GetAdminReviewsAsync(
            status,
            page,
            pageSize,
            cancellationToken);

        return Ok(new
        {
            status = true,
            message = "Reviews retrieved successfully.",
            data = result
        });
    }

    // PUT: api/admin/reviews/{id}/status
    [HttpPut("admin/reviews/{id:int}/status")]
    public async Task<IActionResult> UpdateReviewStatus(
        int id,
        [FromBody] UpdateReviewStatusDto dto,
        CancellationToken cancellationToken)
    {
        if (dto.Status != ReviewStatus.Published &&
            dto.Status != ReviewStatus.Rejected)
        {
            return BadRequest(new
            {
                status = false,
                message = "Review status must be Published or Rejected."
            });
        }

        var review = await _reviewRepository.GetByIdAsync(
            id,
            cancellationToken);

        if (review == null)
        {
            return NotFound(new
            {
                status = false,
                message = "Review not found."
            });
        }

        review.Status = dto.Status;

        await _reviewRepository.UpdateAsync(
            review,
            cancellationToken);

        return Ok(new
        {
            status = true,
            message = dto.Status == ReviewStatus.Published
                ? "Review published successfully."
                : "Review rejected successfully."
        });
    }

    // =====================================================
    // PUBLIC API
    // =====================================================

    // GET: api/products/{productId}/reviews?page=1&pageSize=10
    [AllowAnonymous]
    [HttpGet("products/{productId:int}/reviews")]
    public async Task<IActionResult> GetProductReviews(
        int productId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        var productExists = await _reviewRepository.ProductExistsAsync(
            productId,
            cancellationToken);

        if (!productExists)
        {
            return NotFound(new
            {
                status = false,
                message = "Product not found."
            });
        }

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var result = await _reviewRepository.GetPublishedReviewsAsync(
            productId,
            page,
            pageSize,
            cancellationToken);

        return Ok(new
        {
            status = true,
            message = "Product reviews retrieved successfully.",
            data = result
        });
    }
}
