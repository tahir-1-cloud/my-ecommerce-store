using Ecommerce.Application.DTOs.Payments;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Enum;
using Ecommerce.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Infrastructure.Repositories
{
    public class AdminPaymentRepository : IAdminPaymentRepository
    {
        private readonly EcommerceDbContext _context;

        public AdminPaymentRepository(EcommerceDbContext context)
        {
            _context = context;
        }

        // GET ALL PAYMENTS
        public async Task<(List<AdminPaymentListDto> Items, int TotalCount)> GetAllAsync(
            AdminPaymentFilterDto filter,
            CancellationToken cancellationToken = default)
        {
            var query =
                from payment in _context.Payments.AsNoTracking()
                join order in _context.Orders.AsNoTracking()
                    on payment.OrderId equals order.Id
                join user in _context.Users.AsNoTracking()
                    on order.UserId equals user.Id
                select new
                {
                    Payment = payment,
                    Order = order,
                    User = user
                };

            // Payment method filter
            if (filter.PaymentMethod.HasValue)
            {
                query = query.Where(x =>
                    x.Payment.Method == filter.PaymentMethod.Value);
            }

            // Payment status filter
            if (filter.PaymentStatus.HasValue)
            {
                query = query.Where(x =>
                    x.Payment.Status == filter.PaymentStatus.Value);
            }

            // Search filter
            if (!string.IsNullOrWhiteSpace(filter.Search))
            {
                var search = filter.Search.Trim();

                query = query.Where(x =>
                    x.Order.OrderNumber.Contains(search) ||

                    ((x.User.FirstName ?? "") + " " +
                     (x.User.LastName ?? "")).Contains(search) ||

                    (x.User.Email != null &&
                     x.User.Email.Contains(search)) ||

                    (x.Payment.TransactionId != null &&
                     x.Payment.TransactionId.Contains(search)));
            }

            // Date filters (inclusive dates)
            if (filter.FromDate.HasValue)
            {
                var fromDate = filter.FromDate.Value.Date;

                query = query.Where(x =>
                    x.Payment.CreatedAt >= fromDate);
            }

            if (filter.ToDate.HasValue)
            {
                var toDateExclusive =
                    filter.ToDate.Value.Date.AddDays(1);

                query = query.Where(x =>
                    x.Payment.CreatedAt < toDateExclusive);
            }

            var totalCount = await query.CountAsync(cancellationToken);

            // Sorting
            var descending = !string.Equals(
                filter.SortOrder,
                "asc",
                StringComparison.OrdinalIgnoreCase);

            var sortBy = filter.SortBy?.Trim().ToLowerInvariant();

            query = sortBy switch
            {
                "amount" => descending
                    ? query.OrderByDescending(x => x.Payment.Amount)
                    : query.OrderBy(x => x.Payment.Amount),

                "ordernumber" => descending
                    ? query.OrderByDescending(x => x.Order.OrderNumber)
                    : query.OrderBy(x => x.Order.OrderNumber),

                "status" => descending
                    ? query.OrderByDescending(x => x.Payment.Status)
                    : query.OrderBy(x => x.Payment.Status),

                "method" => descending
                    ? query.OrderByDescending(x => x.Payment.Method)
                    : query.OrderBy(x => x.Payment.Method),

                "customer" => descending
                    ? query.OrderByDescending(x =>
                        x.User.FirstName + " " + x.User.LastName)
                    : query.OrderBy(x =>
                        x.User.FirstName + " " + x.User.LastName),

                _ => descending
                    ? query.OrderByDescending(x => x.Payment.CreatedAt)
                    : query.OrderBy(x => x.Payment.CreatedAt)
            };

            var items = await query
                .Skip((filter.Page - 1) * filter.PageSize)
                .Take(filter.PageSize)
                .Select(x => new AdminPaymentListDto
                {
                    Id = x.Payment.Id,

                    OrderId = x.Order.Id,
                    OrderNumber = x.Order.OrderNumber,

                    CustomerName =
                        ((x.User.FirstName ?? "") + " " +
                         (x.User.LastName ?? "")).Trim(),

                    CustomerEmail = x.User.Email,

                    Provider = x.Payment.Provider,
                    Method = x.Payment.Method,

                    Amount = x.Payment.Amount,
                    Currency = x.Payment.Currency,

                    Status = x.Payment.Status,

                    TransactionId = x.Payment.TransactionId,

                    CreatedAt = x.Payment.CreatedAt,
                    PaidAt = x.Payment.PaidAt
                })
                .ToListAsync(cancellationToken);

            return (items, totalCount);
        }

        // PAYMENT SUMMARY
        public async Task<AdminPaymentSummaryDto> GetSummaryAsync(
            CancellationToken cancellationToken = default)
        {
            var result = await _context.Payments
                .AsNoTracking()
                .GroupBy(x => x.Currency)
                .Select(group => new AdminPaymentSummaryDto.CurrencySummary
                {
                    Currency = group.Key,

                    TotalOrders = group
                        .Select(x => x.OrderId)
                        .Distinct()
                        .Count(),

                    TotalPayments = group.Count(),

                    // Current checkout creates one Payment record per Order.
                    TotalOrderValue = group.Sum(x => x.Amount),

                    TotalCollected = group
                        .Where(x => x.Status == PaymentStatus.Paid)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    TotalOutstanding = group
                        .Where(x => x.Status == PaymentStatus.Pending)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    TotalRefunded = group
                        .Where(x => x.Status == PaymentStatus.Refunded)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    // COD
                    CodOrderValue = group
                        .Where(x => x.Method == PaymentMethod.CashOnDelivery)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    CodCollected = group
                        .Where(x =>
                            x.Method == PaymentMethod.CashOnDelivery &&
                            x.Status == PaymentStatus.Paid)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    CodPending = group
                        .Where(x =>
                            x.Method == PaymentMethod.CashOnDelivery &&
                            x.Status == PaymentStatus.Pending)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    // Card
                    CardOrderValue = group
                        .Where(x => x.Method == PaymentMethod.Card)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    CardCollected = group
                        .Where(x =>
                            x.Method == PaymentMethod.Card &&
                            x.Status == PaymentStatus.Paid)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    CardPending = group
                        .Where(x =>
                            x.Method == PaymentMethod.Card &&
                            x.Status == PaymentStatus.Pending)
                        .Sum(x => (decimal?)x.Amount) ?? 0m,

                    FailedPayments = group.Count(x =>
                        x.Status == PaymentStatus.Failed)
                })
                .ToListAsync(cancellationToken);

            return new AdminPaymentSummaryDto
            {
                Currencies = result
            };
        }

        // PAYMENT DETAIL
        public async Task<AdminPaymentDetailDto?> GetByIdAsync(
            int id,
            CancellationToken cancellationToken = default)
        {
            var result = await (
                from payment in _context.Payments.AsNoTracking()
                join order in _context.Orders.AsNoTracking()
                    on payment.OrderId equals order.Id
                join user in _context.Users.AsNoTracking()
                    on order.UserId equals user.Id
                where payment.Id == id
                select new AdminPaymentDetailDto
                {
                    Id = payment.Id,

                    OrderId = order.Id,
                    OrderNumber = order.OrderNumber,

                    CustomerName =
                        ((user.FirstName ?? "") + " " +
                         (user.LastName ?? "")).Trim(),

                    CustomerEmail = user.Email,
                    CustomerPhone = user.PhoneNumber,

                    Provider = payment.Provider,
                    Method = payment.Method,

                    Amount = payment.Amount,
                    Currency = payment.Currency,

                    Status = payment.Status,
                    TransactionId = payment.TransactionId,

                    OrderStatus = order.Status,
                    OrderPaymentStatus = order.PaymentStatus,

                    Subtotal = order.Subtotal,
                    ShippingAmount = order.ShippingAmount,
                    DiscountAmount = order.DiscountAmount,
                    TaxAmount = order.TaxAmount,
                    OrderTotal = order.TotalAmount,

                    CreatedAt = payment.CreatedAt,
                    PaidAt = payment.PaidAt
                })
                .FirstOrDefaultAsync(cancellationToken);

            return result;
        }

        // MARK COD PAYMENT AS COLLECTED
        public async Task<bool?> MarkCodPaymentCollectedAsync(
            int id,
            CancellationToken cancellationToken = default)
        {
            var payment = await _context.Payments
                .Include(x => x.Order)
                .FirstOrDefaultAsync(
                    x => x.Id == id,
                    cancellationToken);

            if (payment == null)
                return null;

            // Only COD payments can be manually collected.
            if (payment.Method != PaymentMethod.CashOnDelivery)
                return false;

            // Already collected.
            if (payment.Status == PaymentStatus.Paid)
                return true;

            // Only pending payments can be collected.
            if (payment.Status != PaymentStatus.Pending)
                return false;

            payment.Status = PaymentStatus.Paid;
            payment.PaidAt = DateTime.UtcNow;

            // Update order payment status only when no other
            // pending payment exists for this order.
            var hasOtherPendingPayment = await _context.Payments
                .AnyAsync(x =>
                    x.OrderId == payment.OrderId &&
                    x.Id != payment.Id &&
                    x.Status == PaymentStatus.Pending,
                    cancellationToken);

            if (!hasOtherPendingPayment)
            {
                payment.Order.PaymentStatus = PaymentStatus.Paid;
            }

            await _context.SaveChangesAsync(cancellationToken);

            return true;
        }
    }
}