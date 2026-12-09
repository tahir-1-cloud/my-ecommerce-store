
using Ecommerce.Application.DTOs.Checkout;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Entities;
using Ecommerce.Domain.Enum;
using Ecommerce.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.Data;

public class CheckoutRepository : ICheckoutRepository
{
    private readonly EcommerceDbContext _context;
    private readonly IStripePaymentService _stripePaymentService;

    public CheckoutRepository(EcommerceDbContext context, IStripePaymentService stripePaymentService)
    {
        _context = context;
        _stripePaymentService = stripePaymentService;
    }


    public async Task<CheckoutResponse> GetCheckoutPreviewAsync(
        Guid? userId,
        string mode,
        int? productVariantId,
        int quantity,
        List<GuestCartItemRequest> cartItems,
        CancellationToken cancellationToken = default)
    {
        var items = await GetCheckoutItemsAsync(
            userId,
            mode,
            productVariantId,
            quantity,
            false,
            cancellationToken,
            cartItems);

        var response = new CheckoutResponse();

        foreach (var item in items)
        {
            var variant = item.Variant;

            if (item.Quantity <= 0)
                throw new InvalidOperationException(
                    "Quantity must be greater than zero.");

            if (!variant.IsActive || !variant.Product.IsActive)
                throw new InvalidOperationException(
                    $"Product {variant.Product.Name} is not available.");

            if (variant.StockQuantity < item.Quantity)
                throw new InvalidOperationException(
                    $"Insufficient stock for {variant.Product.Name}.");

            var unitPrice = variant.Price;
            var totalPrice = unitPrice * item.Quantity;

            response.Items.Add(new CheckoutItemResponse
            {
                ProductId = variant.ProductId,
                ProductVariantId = variant.Id,
                ProductName = variant.Product.Name,
                SKU = variant.SKU,
                ImageUrl = variant.Product.Images
                    .OrderByDescending(x => x.IsPrimary)
                    .ThenBy(x => x.SortOrder)
                    .Select(x => x.ImageUrl)
                    .FirstOrDefault(),
                UnitPrice = unitPrice,
                Quantity = item.Quantity,
                TotalPrice = totalPrice,
                AvailableStock = variant.StockQuantity
            });
        }

        response.Subtotal = response.Items.Sum(x => x.TotalPrice);
        response.ShippingAmount = 0;
        response.DiscountAmount = 0;
        response.TaxAmount = 0;

        response.TotalAmount =
            response.Subtotal +
            response.ShippingAmount +
            response.TaxAmount -
            response.DiscountAmount;

        return response;
    }


    public async Task<Order> CreateCodOrderAsync(
        Guid userId,
        CheckoutRequest request,
        bool isGuest,
        CancellationToken cancellationToken = default)
    {
        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

        try
        {
            var items = await GetCheckoutItemsAsync(
                userId,
                request.Mode,
                request.ProductVariantId,
                request.Quantity,
                true,
                cancellationToken,
                request.GuestCartItems);

            if (items.Count == 0)
                throw new InvalidOperationException(
                    "No items available for checkout.");

            var orderItems = new List<OrderItem>();

            foreach (var item in items)
            {
                var variant = item.Variant;

                if (item.Quantity <= 0)
                    throw new InvalidOperationException(
                        "Invalid product quantity.");

                if (!variant.IsActive || !variant.Product.IsActive)
                    throw new InvalidOperationException(
                        $"{variant.Product.Name} is no longer available.");

                if (variant.StockQuantity < item.Quantity)
                    throw new InvalidOperationException(
                        $"Insufficient stock for {variant.Product.Name}.");

                var unitPrice = variant.Price;
                var totalPrice = unitPrice * item.Quantity;

                orderItems.Add(new OrderItem
                {
                    ProductVariantId = variant.Id,
                    ProductName = variant.Product.Name,
                    SKU = variant.SKU,
                    UnitPrice = unitPrice,
                    Quantity = item.Quantity,
                    TotalPrice = totalPrice
                });

                variant.StockQuantity -= item.Quantity;
            }

            var subtotal = orderItems.Sum(x => x.TotalPrice);

            var shippingAmount = 0m;
            var discountAmount = 0m;
            var taxAmount = 0m;

            var totalAmount =
                subtotal + shippingAmount + taxAmount - discountAmount;

            var shipping = request.ShippingAddress;
            var billing = request.BillingAddress ?? shipping;

            var order = new Order
            {
                UserId = userId,

                OrderNumber = $"ORD-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid():N}"[..18].ToUpper(),
                CreatedAt = DateTime.UtcNow, 
                Status = OrderStatus.Pending,
                PaymentStatus = PaymentStatus.Pending,
                PaymentMethod = PaymentMethod.CashOnDelivery,

                Subtotal = subtotal,
                ShippingAmount = shippingAmount,
                DiscountAmount = discountAmount,
                TaxAmount = taxAmount,
                TotalAmount = totalAmount,

                Items = orderItems,

                Addresses = new List<OrderAddress>
                {
                    new OrderAddress
                    {
                        Type = AddressType.Shipping,
                        FullName = shipping.FullName,
                        PhoneNumber = shipping.PhoneNumber,
                        AddressLine1 = shipping.AddressLine1,
                        AddressLine2 = shipping.AddressLine2,
                        City = shipping.City,
                        State = shipping.State,
                        PostalCode = shipping.PostalCode,
                        Country = shipping.Country
                    },
                    new OrderAddress
                    {
                        Type = AddressType.Billing,
                        FullName = billing.FullName,
                        PhoneNumber = billing.PhoneNumber,
                        AddressLine1 = billing.AddressLine1,
                        AddressLine2 = billing.AddressLine2,
                        City = billing.City,
                        State = billing.State,
                        PostalCode = billing.PostalCode,
                        Country = billing.Country
                    }
                },

                Payments = new List<Payment>
                {
                    new Payment
                    {
                        Provider = "CashOnDelivery",
                        Method = PaymentMethod.CashOnDelivery,
                        Amount = totalAmount,
                        Currency = "USD",
                        Status = PaymentStatus.Pending
                    }
                },

                StatusHistory = new List<OrderStatusHistory>
                {
                    new OrderStatusHistory
                    {
                        Status = OrderStatus.Pending,
                        Note = "Order placed.",
                        CreatedAt = DateTime.UtcNow
                    }
                }
            };

            _context.Orders.Add(order);

            if (request.SaveAddress)
            {
                var existingAddress = await _context.CustomerAddresses
                    .FirstOrDefaultAsync(x =>
                        x.UserId == userId &&
                        x.Type == AddressType.Shipping &&
                        x.FullName == shipping.FullName &&
                        x.PhoneNumber == shipping.PhoneNumber &&
                        x.AddressLine1 == shipping.AddressLine1 &&
                        x.AddressLine2 == shipping.AddressLine2 &&
                        x.City == shipping.City &&
                        x.State == shipping.State &&
                        x.PostalCode == shipping.PostalCode &&
                        x.Country == shipping.Country,
                        cancellationToken);

                if (existingAddress == null)
                {
                    var hasDefaultShippingAddress =
                        await _context.CustomerAddresses.AnyAsync(x =>
                            x.UserId == userId &&
                            x.Type == AddressType.Shipping &&
                            x.IsDefault,
                            cancellationToken);

                    _context.CustomerAddresses.Add(new CustomerAddress
                    {
                        UserId = userId,
                        Type = AddressType.Shipping,
                        FullName = shipping.FullName,
                        PhoneNumber = shipping.PhoneNumber,
                        AddressLine1 = shipping.AddressLine1,
                        AddressLine2 = shipping.AddressLine2,
                        City = shipping.City,
                        State = shipping.State,
                        PostalCode = shipping.PostalCode,
                        Country = shipping.Country,
                        IsDefault = !hasDefaultShippingAddress
                    });
                }
            }

            // Only clear database cart for logged-in Cart checkout.
            if (!isGuest &&
                request.Mode.Equals(
                    "Cart",
                    StringComparison.OrdinalIgnoreCase))
            {
                var cart = await _context.Carts
                    .Include(x => x.Items)
                    .FirstOrDefaultAsync(
                        x => x.UserId == userId,
                        cancellationToken);

                if (cart != null)
                {
                    _context.CartItems.RemoveRange(
                        cart.Items.ToList());
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return order;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }



    public async Task<Order> CreateCardOrderAsync(
        Guid userId,
        CheckoutRequest request,
        bool isGuest,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.PaymentIntentId))
            throw new InvalidOperationException(
                "Stripe PaymentIntent ID is required.");

        if (string.IsNullOrWhiteSpace(request.CheckoutAttemptId))
            throw new InvalidOperationException(
                "Checkout attempt ID is required.");

        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable,
                cancellationToken);

        try
        {
            // Get latest product and variant data from database.
            var items = await GetCheckoutItemsAsync(
                userId,
                request.Mode,
                request.ProductVariantId,
                request.Quantity,
                true,
                cancellationToken,
                request.GuestCartItems);

            if (items.Count == 0)
                throw new InvalidOperationException(
                    "No items available for checkout.");

            var orderItems = new List<OrderItem>();

            foreach (var item in items)
            {
                var variant = item.Variant;

                if (item.Quantity <= 0)
                    throw new InvalidOperationException(
                        "Invalid product quantity.");

                if (!variant.IsActive || !variant.Product.IsActive)
                    throw new InvalidOperationException(
                        $"{variant.Product.Name} is no longer available.");

                if (variant.StockQuantity < item.Quantity)
                    throw new InvalidOperationException(
                        $"Insufficient stock for {variant.Product.Name}.");

                var unitPrice = variant.Price;
                var totalPrice = unitPrice * item.Quantity;

                orderItems.Add(new OrderItem
                {
                    ProductVariantId = variant.Id,
                    ProductName = variant.Product.Name,
                    SKU = variant.SKU,
                    UnitPrice = unitPrice,
                    Quantity = item.Quantity,
                    TotalPrice = totalPrice
                });
            }

            var subtotal = orderItems.Sum(x => x.TotalPrice);
            var shippingAmount = 0m;
            var discountAmount = 0m;
            var taxAmount = 0m;

            var totalAmount =
                subtotal + shippingAmount + taxAmount - discountAmount;

            if (totalAmount <= 0)
                throw new InvalidOperationException(
                    "Invalid checkout amount.");

            // Validate the existing PaymentIntent before creating an order.
            await _stripePaymentService.ValidatePaymentIntentAsync(
                request.PaymentIntentId,
                totalAmount,
                "USD",
                request.CheckoutAttemptId,
                cancellationToken);

            var shipping = request.ShippingAddress;
            var billing = request.BillingAddress ?? shipping;

            var orderNumber =
                $"ORD-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid():N}"[..18]
                .ToUpperInvariant();

            // Reserve stock only when the user places the order.
            foreach (var item in items)
            {
                item.Variant.StockQuantity -= item.Quantity;
            }

            var order = new Order
            {
                UserId = userId,
                OrderNumber = orderNumber,
                CreatedAt = DateTime.UtcNow,
                Status = OrderStatus.Pending,
                PaymentStatus = PaymentStatus.Pending,
                PaymentMethod = PaymentMethod.Card,

                Subtotal = subtotal,
                ShippingAmount = shippingAmount,
                DiscountAmount = discountAmount,
                TaxAmount = taxAmount,
                TotalAmount = totalAmount,

                Items = orderItems,

                Addresses = new List<OrderAddress>
            {
                new OrderAddress
                {
                    Type = AddressType.Shipping,
                    FullName = shipping.FullName,
                    PhoneNumber = shipping.PhoneNumber,
                    AddressLine1 = shipping.AddressLine1,
                    AddressLine2 = shipping.AddressLine2,
                    City = shipping.City,
                    State = shipping.State,
                    PostalCode = shipping.PostalCode,
                    Country = shipping.Country
                },
                new OrderAddress
                {
                    Type = AddressType.Billing,
                    FullName = billing.FullName,
                    PhoneNumber = billing.PhoneNumber,
                    AddressLine1 = billing.AddressLine1,
                    AddressLine2 = billing.AddressLine2,
                    City = billing.City,
                    State = billing.State,
                    PostalCode = billing.PostalCode,
                    Country = billing.Country
                }
            },

                Payments = new List<Payment>
            {
                new Payment
                {
                    Provider = "Stripe",
                    Method = PaymentMethod.Card,
                    Amount = totalAmount,
                    Currency = "USD",
                    Status = PaymentStatus.Pending,

                    // Attach the already-created PaymentIntent.
                    TransactionId = request.PaymentIntentId
                }
            },

                StatusHistory = new List<OrderStatusHistory>
            {
                new OrderStatusHistory
                {
                    Status = OrderStatus.Pending,
                    Note = "Card payment order created. Awaiting payment.",
                    CreatedAt = DateTime.UtcNow
                }
            }
            };

            _context.Orders.Add(order);

            // Save shipping address if requested.
            if (request.SaveAddress)
            {
                var existingAddress =
                    await _context.CustomerAddresses.FirstOrDefaultAsync(x =>
                        x.UserId == userId &&
                        x.Type == AddressType.Shipping &&
                        x.FullName == shipping.FullName &&
                        x.PhoneNumber == shipping.PhoneNumber &&
                        x.AddressLine1 == shipping.AddressLine1 &&
                        x.AddressLine2 == shipping.AddressLine2 &&
                        x.City == shipping.City &&
                        x.State == shipping.State &&
                        x.PostalCode == shipping.PostalCode &&
                        x.Country == shipping.Country,
                        cancellationToken);

                if (existingAddress == null)
                {
                    var hasDefaultShippingAddress =
                        await _context.CustomerAddresses.AnyAsync(x =>
                            x.UserId == userId &&
                            x.Type == AddressType.Shipping &&
                            x.IsDefault,
                            cancellationToken);

                    _context.CustomerAddresses.Add(new CustomerAddress
                    {
                        UserId = userId,
                        Type = AddressType.Shipping,
                        FullName = shipping.FullName,
                        PhoneNumber = shipping.PhoneNumber,
                        AddressLine1 = shipping.AddressLine1,
                        AddressLine2 = shipping.AddressLine2,
                        City = shipping.City,
                        State = shipping.State,
                        PostalCode = shipping.PostalCode,
                        Country = shipping.Country,
                        IsDefault = !hasDefaultShippingAddress
                    });
                }
            }

            await _context.SaveChangesAsync(cancellationToken);

            // Add OrderNumber to the existing PaymentIntent metadata.
            await _stripePaymentService.UpdatePaymentIntentMetadataAsync(
                request.PaymentIntentId,
                order.OrderNumber,
                cancellationToken);

            await transaction.CommitAsync(cancellationToken);

            return order;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }





    public async Task<StripePaymentIntentResponse> PrepareCardPaymentAsync(
        Guid? userId,
        CheckoutPreviewRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.CheckoutAttemptId))
            throw new InvalidOperationException(
                "Checkout attempt ID is required.");

        var preview = await GetCheckoutPreviewAsync(
            userId,
            request.Mode,
            request.ProductVariantId,
            request.Quantity,
            request.GuestCartItems,
            cancellationToken);

        if (preview.Items.Count == 0 || preview.TotalAmount <= 0)
            throw new InvalidOperationException(
                "No valid checkout items found.");

        // Only creates a Stripe PaymentIntent.
        // No Order is created and no stock is reserved here.
        return await _stripePaymentService.CreatePaymentIntentAsync(
            preview.TotalAmount,
            "USD",
            request.CheckoutAttemptId,
            cancellationToken);
    }



    private async Task<List<(ProductVariant Variant, int Quantity)>>
        GetCheckoutItemsAsync(
            Guid? userId,
            string mode,
            int? productVariantId,
            int quantity,
            bool tracking,
            CancellationToken cancellationToken,
            List<GuestCartItemRequest>? guestCartItems = null)
    {
        // BUY NOW: Guest and logged-in users both use this branch.
        if (mode.Equals("BuyNow", StringComparison.OrdinalIgnoreCase))
        {
            if (!productVariantId.HasValue ||
                productVariantId.Value <= 0)
            {
                throw new InvalidOperationException(
                    "A valid product variant is required.");
            }

            if (quantity <= 0)
                throw new InvalidOperationException(
                    "Quantity must be greater than zero.");

            IQueryable<ProductVariant> query =
                _context.ProductVariants
                    .Include(x => x.Product)
                        .ThenInclude(x => x.Images);

            if (!tracking)
                query = query.AsNoTracking();

            var variant = await query.FirstOrDefaultAsync(
                x => x.Id == productVariantId.Value,
                cancellationToken);

            if (variant == null)
                throw new InvalidOperationException(
                    "Product variant not found.");

            return new List<(ProductVariant, int)>
            {
                (variant, quantity)
            };
        }

        // CART CHECKOUT

        if (mode.Equals("Cart", StringComparison.OrdinalIgnoreCase))
        {
            if (guestCartItems == null || guestCartItems.Count == 0)
                throw new InvalidOperationException("Your cart is empty.");

            if (guestCartItems.Any(x =>
                x.ProductVariantId <= 0 || x.Quantity <= 0))
            {
                throw new InvalidOperationException("Invalid cart items.");
            }

            var groupedItems = guestCartItems
                .GroupBy(x => x.ProductVariantId)
                .Select(x => new
                {
                    ProductVariantId = x.Key,
                    Quantity = x.Sum(i => i.Quantity)
                })
                .ToList();

            var variantIds = groupedItems
                .Select(x => x.ProductVariantId)
                .ToList();

            IQueryable<ProductVariant> query =
                _context.ProductVariants
                    .Include(x => x.Product)
                        .ThenInclude(x => x.Images);

            if (!tracking)
                query = query.AsNoTracking();

            var variants = await query
                .Where(x => variantIds.Contains(x.Id))
                .ToListAsync(cancellationToken);

            if (variants.Count != groupedItems.Count)
                throw new InvalidOperationException(
                    "One or more products were not found.");

            return groupedItems.Select(item =>
            {
                var variant = variants.First(
                    x => x.Id == item.ProductVariantId);

                return (variant, item.Quantity);
            }).ToList();
        }


        throw new InvalidOperationException(
            "Invalid checkout mode. Use Cart or BuyNow.");
    }
}
