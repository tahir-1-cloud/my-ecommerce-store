using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.DTOs.Payments
{
    public class AdminPaymentSummaryDto
    {
        public List<CurrencySummary> Currencies { get; set; } = new();

        public class CurrencySummary
        {
            public string Currency { get; set; } = string.Empty;

            public int TotalOrders { get; set; }
            public int TotalPayments { get; set; }

            public decimal TotalOrderValue { get; set; }
            public decimal TotalCollected { get; set; }
            public decimal TotalOutstanding { get; set; }
            public decimal TotalRefunded { get; set; }

            public decimal CodOrderValue { get; set; }
            public decimal CodCollected { get; set; }
            public decimal CodPending { get; set; }

            public decimal CardOrderValue { get; set; }
            public decimal CardCollected { get; set; }
            public decimal CardPending { get; set; }

            public int FailedPayments { get; set; }
        }
    }
}
    

