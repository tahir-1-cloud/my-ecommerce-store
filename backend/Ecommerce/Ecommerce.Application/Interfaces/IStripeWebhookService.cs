using Ecommerce.Application.DTOs.Checkout;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.Interfaces
{
    public interface IStripeWebhookService
    {
        Task HandleWebhookAsync(
            StripeWebhookEventDto webhookEvent,
            CancellationToken cancellationToken = default);
    }
}
