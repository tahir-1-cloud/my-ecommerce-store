using Ecommerce.Application.DTOs.Checkout;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.Interfaces
{
    public interface IStripePaymentService
    {
        Task<StripePaymentIntentResponse> CreatePaymentIntentAsync(
             decimal amount,
             string currency,
             string checkoutAttemptId,
             CancellationToken cancellationToken = default);

        Task ValidatePaymentIntentAsync(
            string paymentIntentId,
            decimal expectedAmount,
            string currency,
            string checkoutAttemptId,
            CancellationToken cancellationToken = default);

        Task UpdatePaymentIntentMetadataAsync(
            string paymentIntentId,
            string orderNumber,
            CancellationToken cancellationToken = default);
    }
}
