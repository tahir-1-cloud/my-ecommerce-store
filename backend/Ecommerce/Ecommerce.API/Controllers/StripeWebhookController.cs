
using Ecommerce.Application.DTOs.Checkout;
using Ecommerce.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Stripe;

namespace Ecommerce.API.Controllers
{
    [ApiController]
    [Route("api/StripeWebhook")]
    public class StripeWebhookController : ControllerBase
    {
        private readonly IStripeWebhookService _stripeWebhookService;
        private readonly IConfiguration _configuration;
        private readonly ILogger<StripeWebhookController> _logger;

        public StripeWebhookController(
            IStripeWebhookService stripeWebhookService,
            IConfiguration configuration,
            ILogger<StripeWebhookController> logger)
        {
            _stripeWebhookService = stripeWebhookService;
            _configuration = configuration;
            _logger = logger;
        }

        [HttpPost]
        public async Task<IActionResult> HandleWebhook(
            CancellationToken cancellationToken)
        {
            var webhookSecret =
                _configuration["Stripe:WebhookSecret"];

            if (string.IsNullOrWhiteSpace(webhookSecret))
            {
                _logger.LogError(
                    "Stripe webhook secret is not configured.");

                return StatusCode(500);
            }

            var json = await new StreamReader(Request.Body)
                .ReadToEndAsync(cancellationToken);

            var signature = Request.Headers["Stripe-Signature"].ToString();

            Event stripeEvent;

            try
            {
                stripeEvent = EventUtility.ConstructEvent(
                         json,
                         signature,
                         webhookSecret,
                         throwOnApiVersionMismatch: false
                     );
            }
            catch (StripeException ex)
            {
                _logger.LogWarning(
                    ex,
                    "Invalid Stripe webhook signature.");

                return BadRequest();
            }

            if (stripeEvent.Data.Object is not PaymentIntent paymentIntent)
            {
                _logger.LogInformation(
                    "Ignoring Stripe event: {EventType}",
                    stripeEvent.Type);

                return Ok();
            }

            var webhookEvent = new StripeWebhookEventDto
            {
                EventId = stripeEvent.Id,
                EventType = stripeEvent.Type,
                PaymentIntentId = paymentIntent.Id,
                AmountReceived = paymentIntent.AmountReceived,
                Currency = paymentIntent.Currency
            };

            try
            {
                await _stripeWebhookService.HandleWebhookAsync(
                    webhookEvent,
                    cancellationToken);

                return Ok();
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Error processing Stripe webhook. EventId: {EventId}",
                    stripeEvent.Id);

                // Stripe can retry when it receives a server error.
                return StatusCode(500);
            }
        }
    }
}
