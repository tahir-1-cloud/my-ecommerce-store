using Ecommerce.Application.DTOs.Checkout;
using Ecommerce.Application.Interfaces;
using Stripe;

namespace Ecommerce.Infrastructure.Repositories
{
    public class StripePaymentService : IStripePaymentService
    {
        private readonly IStripeClient _stripeClient;

        public StripePaymentService(IStripeClient stripeClient)
        {
            _stripeClient = stripeClient;
        }

        public async Task<StripePaymentIntentResponse> CreatePaymentIntentAsync(
            decimal amount,
            string currency,
            string checkoutAttemptId,
            CancellationToken cancellationToken = default)
        {
            if (amount <= 0)
                throw new ArgumentException(
                    "Payment amount must be greater than zero.");

            if (string.IsNullOrWhiteSpace(checkoutAttemptId))
                throw new ArgumentException(
                    "Checkout attempt ID is required.");

            var amountInCents = amount * 100m;

            if (amountInCents != decimal.Truncate(amountInCents))
                throw new ArgumentException(
                    "Payment amount cannot have more than two decimal places.");

            var options = new PaymentIntentCreateOptions
            {
                Amount = decimal.ToInt64(amountInCents),
                Currency = currency.Trim().ToLowerInvariant(),

                AutomaticPaymentMethods = new PaymentIntentAutomaticPaymentMethodsOptions
                {
                    Enabled = true
                },

                Metadata = new Dictionary<string, string>
                {
                    { "CheckoutAttemptId", checkoutAttemptId }
                }
            };

            var requestOptions = new RequestOptions
            {
                IdempotencyKey = $"checkout-attempt-{checkoutAttemptId}"
            };

            var service = new PaymentIntentService(_stripeClient);

            var intent = await service.CreateAsync(
                options,
                requestOptions,
                cancellationToken);

            if (string.IsNullOrWhiteSpace(intent.ClientSecret))
                throw new InvalidOperationException(
                    "Stripe did not return a PaymentIntent client secret.");

            return new StripePaymentIntentResponse
            {
                PaymentIntentId = intent.Id,
                ClientSecret = intent.ClientSecret
            };
        }

        public async Task ValidatePaymentIntentAsync(
            string paymentIntentId,
            decimal expectedAmount,
            string currency,
            string checkoutAttemptId,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(paymentIntentId))
                throw new InvalidOperationException(
                    "Stripe PaymentIntent ID is required.");

            var service = new PaymentIntentService(_stripeClient);

            var intent = await service.GetAsync(
                paymentIntentId,
                cancellationToken: cancellationToken);

            var expectedAmountInCents =
                decimal.ToInt64(expectedAmount * 100m);

            if (intent.Amount != expectedAmountInCents)
                throw new InvalidOperationException(
                    "Payment amount has changed. Please refresh checkout.");

            if (!string.Equals(
                intent.Currency,
                currency,
                StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "Payment currency does not match.");
            }

            if (!intent.Metadata.TryGetValue(
                "CheckoutAttemptId",
                out var storedAttemptId) ||
                storedAttemptId != checkoutAttemptId)
            {
                throw new InvalidOperationException(
                    "Invalid checkout payment session.");
            }

            // PaymentIntent must not already be paid or processing.
            if (intent.Status != "requires_payment_method")
            {
                throw new InvalidOperationException(
                    "This payment session is no longer available. Please prepare a new payment.");
            }
        }

        public async Task UpdatePaymentIntentMetadataAsync(
            string paymentIntentId,
            string orderNumber,
            CancellationToken cancellationToken = default)
        {
            var service = new PaymentIntentService(_stripeClient);

            var options = new PaymentIntentUpdateOptions
            {
                Metadata = new Dictionary<string, string>
                {
                    { "OrderNumber", orderNumber }
                }
            };

            await service.UpdateAsync(
                paymentIntentId,
                options,
                cancellationToken: cancellationToken);
        }
    }
}