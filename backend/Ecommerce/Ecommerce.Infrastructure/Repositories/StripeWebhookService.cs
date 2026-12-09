using Ecommerce.Application.DTOs.Checkout;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using Ecommerce.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Infrastructure.Repositories
{
    public class StripeWebhookService : IStripeWebhookService
    {
        private readonly EcommerceDbContext _context;
        private readonly ILogger<StripeWebhookService> _logger;

        public StripeWebhookService(
            EcommerceDbContext context,
            ILogger<StripeWebhookService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task HandleWebhookAsync(
            StripeWebhookEventDto webhookEvent,
            CancellationToken cancellationToken = default)
        {
            switch (webhookEvent.EventType)
            {
                case "payment_intent.succeeded":
                    await HandlePaymentSucceededAsync(
                        webhookEvent,
                        cancellationToken);
                    break;

                case "payment_intent.payment_failed":
                    _logger.LogWarning(
                        "Stripe payment attempt failed. PaymentIntent: {PaymentIntentId}",
                        webhookEvent.PaymentIntentId);
                    break;

                case "payment_intent.canceled":
                    await HandlePaymentCanceledAsync(
                        webhookEvent,
                        cancellationToken);
                    break;

                default:
                    _logger.LogInformation(
                        "Unhandled Stripe event: {EventType}",
                        webhookEvent.EventType);
                    break;
            }
        }

        private async Task HandlePaymentSucceededAsync(
            StripeWebhookEventDto webhookEvent,
            CancellationToken cancellationToken)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(
                    cancellationToken);

            var payment = await _context.Payments
                .Include(x => x.Order)
                .FirstOrDefaultAsync(
                    x => x.TransactionId == webhookEvent.PaymentIntentId,
                    cancellationToken);

            if (payment == null)
            {
                throw new InvalidOperationException(
                    $"Payment not found for PaymentIntent: {webhookEvent.PaymentIntentId}");
            }

            // Duplicate webhook: payment is already completed.
            if (payment.Status == PaymentStatus.Paid)
            {
                await transaction.CommitAsync(cancellationToken);
                return;
            }

            if (payment.Status != PaymentStatus.Pending)
            {
                throw new InvalidOperationException(
                    "Payment is not in Pending status.");
            }

            var expectedAmount = ToStripeMinorUnits(
                payment.Amount,
                payment.Currency);

            if (webhookEvent.AmountReceived != expectedAmount)
            {
                throw new InvalidOperationException(
                    "Stripe payment amount does not match the order amount.");
            }

            if (!string.Equals(
                payment.Currency,
                webhookEvent.Currency,
                StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    "Stripe payment currency does not match the order currency.");
            }

            payment.Status = PaymentStatus.Paid;
            payment.PaidAt = DateTime.UtcNow;

            payment.Order.PaymentStatus = PaymentStatus.Paid;
            payment.Order.Status = OrderStatus.Confirmed;

            payment.Order.StatusHistory.Add(new OrderStatusHistory
            {
                Status = OrderStatus.Confirmed,
                Note = "Stripe payment received successfully."
            });

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation(
                "Payment completed successfully for Order: {OrderNumber}",
                payment.Order.OrderNumber);
        }

        private async Task HandlePaymentCanceledAsync(
            StripeWebhookEventDto webhookEvent,
            CancellationToken cancellationToken)
        {
            await using var transaction =
                await _context.Database.BeginTransactionAsync(
                    cancellationToken);

            var payment = await _context.Payments
                .Include(x => x.Order)
                    .ThenInclude(x => x.Items)
                        .ThenInclude(x => x.ProductVariant)
                .FirstOrDefaultAsync(
                    x => x.TransactionId == webhookEvent.PaymentIntentId,
                    cancellationToken);

            if (payment == null)
            {
                throw new InvalidOperationException(
                    $"Payment not found for PaymentIntent: {webhookEvent.PaymentIntentId}");
            }

            // Restore stock only once.
            if (payment.Status != PaymentStatus.Pending)
            {
                await transaction.CommitAsync(cancellationToken);
                return;
            }

            foreach (var item in payment.Order.Items)
            {
                item.ProductVariant.StockQuantity += item.Quantity;
            }

            payment.Status = PaymentStatus.Failed;
            payment.Order.PaymentStatus = PaymentStatus.Failed;
            payment.Order.Status = OrderStatus.Cancelled;

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation(
                "Payment canceled and stock restored for Order: {OrderNumber}",
                payment.Order.OrderNumber);
        }

        private static long ToStripeMinorUnits(
            decimal amount,
            string currency)
        {
            var normalizedCurrency = currency.ToLowerInvariant();

            // Zero-decimal currencies supported by Stripe.
            var zeroDecimalCurrencies = new HashSet<string>
            {
                "bif", "clp", "djf", "gnf", "jpy",
                "kmf", "krw", "mga", "pyg", "rwf",
                "ugx", "vnd", "vuv", "xaf", "xof", "xpf"
            };

            // Three-decimal currencies supported by Stripe.
            var threeDecimalCurrencies = new HashSet<string>
            {
                "bhd", "jod", "kwd", "omr", "tnd"
            };

            var multiplier = zeroDecimalCurrencies.Contains(normalizedCurrency)
                ? 1m
                : threeDecimalCurrencies.Contains(normalizedCurrency)
                    ? 1000m
                    : 100m;

            var minorAmount = amount * multiplier;

            if (minorAmount != decimal.Truncate(minorAmount))
            {
                throw new InvalidOperationException(
                    "Payment amount has an invalid decimal precision for its currency.");
            }

            return decimal.ToInt64(minorAmount);
        }
    }
}
