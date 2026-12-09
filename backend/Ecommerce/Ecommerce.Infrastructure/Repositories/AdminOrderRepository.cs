
using Ecommerce.Application.DTOs.Customer;
using Ecommerce.Application.DTOs.Orders;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using Ecommerce.Infrastructure.Data;
using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Infrastructure.Repositories
{
    public class AdminOrderRepository : IAdminOrderRepository
    {
        private readonly EcommerceDbContext _context;

        public AdminOrderRepository(EcommerceDbContext context)
        {
            _context = context;
        }

        // Get all orders
        public async Task<(List<AdminOrderDto> Items, int TotalCount)> GetAllAsync(
            int page,
            int pageSize,
            OrderStatus? status,
            string? search,
            CancellationToken cancellationToken = default)
        {
            var query =
                from order in _context.Orders.AsNoTracking()
                join user in _context.Users.AsNoTracking()
                    on order.UserId equals user.Id
                select new { order, user };

            if (status.HasValue)
            {
                query = query.Where(x => x.order.Status == status.Value);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                search = search.Trim();

                query = query.Where(x =>
                    x.order.OrderNumber.Contains(search) ||
                    x.user.FirstName.Contains(search) ||
                    x.user.LastName.Contains(search) ||
                    (x.user.Email != null &&
                     x.user.Email.Contains(search)));
            }

            var totalCount = await query.CountAsync(cancellationToken);

            var items = await query
                .OrderByDescending(x => x.order.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(x => new AdminOrderDto
                {
                    Id = x.order.Id,
                    OrderNumber = x.order.OrderNumber,

                    CustomerName =
                        x.user.FirstName + " " + x.user.LastName,

                    CustomerEmail = x.user.Email ?? string.Empty,
                    CustomerPhone = x.user.PhoneNumber ?? string.Empty,

                    Status = x.order.Status.ToString(),
                    PaymentStatus = x.order.PaymentStatus.ToString(),
                    PaymentMethod = x.order.PaymentMethod.ToString(),

                    Subtotal = x.order.Subtotal,
                    ShippingAmount = x.order.ShippingAmount,
                    DiscountAmount = x.order.DiscountAmount,
                    TaxAmount = x.order.TaxAmount,
                    TotalAmount = x.order.TotalAmount,

                    CreatedAt = x.order.CreatedAt,

                    ItemsCount = x.order.Items.Count
                })
                .ToListAsync(cancellationToken);

            return (items, totalCount);
        }

        // Get order details
        public async Task<AdminOrderDto?> GetByIdAsync(int id,CancellationToken cancellationToken = default)
        {
            var order = await _context.Orders
                .AsNoTracking()
                .Include(x => x.Items)
                .Include(x => x.Addresses)
                .Include(x => x.Payments)
                .Include(x => x.StatusHistory)
                .FirstOrDefaultAsync(
                    x => x.Id == id,
                    cancellationToken);

            if (order == null)
                return null;

            var user = await _context.Users
                .AsNoTracking()
                .Where(x => x.Id == order.UserId)
                .Select(x => new
                {
                    x.FirstName,
                    x.LastName,
                    x.Email,
                    x.PhoneNumber
                })
                .FirstOrDefaultAsync(cancellationToken);

            if (user == null)
                return null;

            var result = order.Adapt<AdminOrderDto>();

            result.CustomerId = order.UserId;
            // Customer information
            result.CustomerName = $"{user.FirstName} {user.LastName}".Trim();
            result.CustomerEmail = user.Email ?? string.Empty;
            result.CustomerPhone = user.PhoneNumber ?? string.Empty;

            // Enum conversions
            result.Status = order.Status.ToString();
            result.PaymentStatus = order.PaymentStatus.ToString();
            result.PaymentMethod = order.PaymentMethod.ToString();


            result.ItemsCount = order.Items.Sum(x => x.Quantity);

            // Nested mappings
            result.Items = order.Items
                .Adapt<List<AdminOrderDto.OrderProductDto>>();

            result.Addresses = order.Addresses
                .Adapt<List<AdminOrderDto.OrderAddressDto>>();

            result.Payments = order.Payments
                .Adapt<List<AdminOrderDto.OrderPaymentDto>>();

            result.StatusHistory = order.StatusHistory
                .OrderByDescending(x => x.CreatedAt)
                .Adapt<List<AdminOrderDto.OrderHistoryDto>>();


            foreach (var address in result.Addresses)
            {
                address.Type = order.Addresses
                    .First(x => x.FullName == address.FullName &&
                                x.PhoneNumber == address.PhoneNumber)
                    .Type.ToString();
            }

            foreach (var payment in result.Payments)
            {
                payment.Method = order.Payments
                    .First(x => x.TransactionId == payment.TransactionId)
                    .Method.ToString();

                payment.Status = order.Payments
                    .First(x => x.TransactionId == payment.TransactionId)
                    .Status.ToString();
            }

            foreach (var history in result.StatusHistory)
            {
                history.Status = order.StatusHistory
                    .First(x => x.Note == history.Note &&
                                x.CreatedAt == history.CreatedAt)
                    .Status.ToString();
            }

            return result;

        }

        // Update order status

        public async Task<bool> UpdateStatusAsync(
            int id,
            UpdateAdminOrderStatusDto request,
            CancellationToken cancellationToken = default)
        {
            if (!Enum.IsDefined(typeof(OrderStatus), request.Status))
                return false;

            var order = await _context.Orders
                .Include(x => x.Payments)
                .FirstOrDefaultAsync(
                    x => x.Id == id,
                    cancellationToken);

            if (order == null)
                return false;

            if (order.Status == request.Status)
                return true;

            var now = DateTime.UtcNow;

            order.Status = request.Status;

            // COD payment is marked Paid only when the order is delivered.
            if (order.PaymentMethod == PaymentMethod.CashOnDelivery &&
                request.Status == OrderStatus.Delivered)
            {
                order.PaymentStatus = PaymentStatus.Paid;

                var codPayment = order.Payments
                    .FirstOrDefault(x =>
                        x.Method == PaymentMethod.CashOnDelivery);

                if (codPayment != null)
                {
                    codPayment.Status = PaymentStatus.Paid;
                    codPayment.PaidAt = now;
                }
            }

            _context.OrderStatusHistory.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                Status = request.Status,
                Note = request.Note,
                CreatedAt = now
            });

            await _context.SaveChangesAsync(cancellationToken);

            return true;
        }


        // Dashboard summary
        public async Task<AdminOrderSummaryDto> GetSummaryAsync(
            CancellationToken cancellationToken = default)
        {
            var orders = _context.Orders.AsNoTracking();

            return new AdminOrderSummaryDto
            {
                TotalOrders = await orders.CountAsync(cancellationToken),

                PendingOrders = await orders.CountAsync(
                    x => x.Status == OrderStatus.Pending,
                    cancellationToken),

                ProcessingOrders = await orders.CountAsync(
                    x => x.Status == OrderStatus.Processing,
                    cancellationToken),

                ShippedOrders = await orders.CountAsync(
                    x => x.Status == OrderStatus.Shipped,
                    cancellationToken),

                DeliveredOrders = await orders.CountAsync(
                    x => x.Status == OrderStatus.Delivered,
                    cancellationToken),

                CancelledOrders = await orders.CountAsync(
                    x => x.Status == OrderStatus.Cancelled,
                    cancellationToken),

                TotalRevenue = await orders
                    .Where(x => x.PaymentStatus == PaymentStatus.Paid)
                    .SumAsync(
                        x => (decimal?)x.TotalAmount,
                        cancellationToken) ?? 0
            };
        }


     public async Task<List<CustomerListDto>> GetAllCustomers(
     string? search,
     CancellationToken cancellationToken = default)
        {
            var query = _context.Users
                .AsNoTracking()
                .Where(user => _context.UserRoles.Any(userRole =>
                    userRole.UserId == user.Id &&
                    _context.Roles.Any(role =>
                        role.Id == userRole.RoleId &&
                        role.Name == "Customer")));

            if (!string.IsNullOrWhiteSpace(search))
            {
                search = search.Trim();

                query = query.Where(user =>
                    user.FirstName.Contains(search) ||
                    user.LastName.Contains(search) ||
                    (user.Email != null && user.Email.Contains(search)) ||
                    _context.OrderAddresses.Any(address =>
                        address.Order.UserId == user.Id &&
                        address.PhoneNumber.Contains(search)));
            }

            return await query
                .OrderBy(user => user.FirstName)
                .ThenBy(user => user.LastName)
                .Select(user => new CustomerListDto
                {
                    Id = user.Id,
                    FirstName = user.FirstName,
                    LastName = user.LastName,
                    FullName = user.FirstName + " " + user.LastName,
                    Email = user.Email ?? string.Empty,

                    PhoneNumber = _context.OrderAddresses
                        .Where(address =>
                            address.Order.UserId == user.Id &&
                            address.Type == AddressType.Shipping)
                        .OrderByDescending(address => address.Order.CreatedAt)
                        .Select(address => address.PhoneNumber)
                        .FirstOrDefault()
                        ?? _context.OrderAddresses
                            .Where(address =>
                                address.Order.UserId == user.Id &&
                                address.Type == AddressType.Billing)
                            .OrderByDescending(address => address.Order.CreatedAt)
                            .Select(address => address.PhoneNumber)
                            .FirstOrDefault()
                        ?? string.Empty,

                    TotalOrders = _context.Orders.Count(order =>
                        order.UserId == user.Id),

                    OrderIds = _context.Orders
                            .Where(order => order.UserId == user.Id)
                            .OrderByDescending(order => order.CreatedAt)
                            .Select(order => order.Id)
                            .ToList()
                })
                .ToListAsync(cancellationToken);
        }

    }
}
