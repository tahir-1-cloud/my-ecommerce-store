using Ecommerce.Application.DTOs.Checkout;
using Ecommerce.Domain.Entities;

namespace Ecommerce.Application.Interfaces
{
    public interface ICheckoutRepository
    {
        Task<CheckoutResponse> GetCheckoutPreviewAsync(
            Guid? userId,
            string mode,
            int? productVariantId,
            int quantity,
            List<GuestCartItemRequest> cartItems,
            CancellationToken cancellationToken = default);

        Task<StripePaymentIntentResponse> PrepareCardPaymentAsync(
            Guid? userId,
            CheckoutPreviewRequest request,
            CancellationToken cancellationToken = default);

        Task<Order> CreateCodOrderAsync(
            Guid userId,
            CheckoutRequest request,
            bool isGuest,
            CancellationToken cancellationToken = default);

        Task<Order> CreateCardOrderAsync(
            Guid userId,
            CheckoutRequest request,
            bool isGuest,
            CancellationToken cancellationToken = default);
    }
}