using Ecommerce.Application.DTOs.Payments;
using Ecommerce.Application.Interfaces;
using Ecommerce.Domain.Enum;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ecommerce.API.Controllers
{
 
    [ApiController]
    [Route("api/admin/payments")]
    public class AdminPaymentsController : ControllerBase
    {
        private readonly IAdminPaymentRepository _repository;

        public AdminPaymentsController(IAdminPaymentRepository repository)
        {
            _repository = repository;
        }

        // GET: api/admin/payments/GetAllPayments
        [HttpGet("GetAllPayments")]
        public async Task<IActionResult> GetAll([FromQuery] AdminPaymentFilterDto filter,CancellationToken cancellationToken)
        {
            filter.Page = Math.Max(1, filter.Page);
            filter.PageSize = Math.Clamp(filter.PageSize, 1, 100);

            if (filter.PaymentMethod.HasValue &&
                !Enum.IsDefined(typeof(PaymentMethod), filter.PaymentMethod.Value))
            {
                return BadRequest(new
                {
                    status = false,
                    message = "Invalid payment method."
                });
            }

            if (filter.PaymentStatus.HasValue &&
                !Enum.IsDefined(typeof(PaymentStatus), filter.PaymentStatus.Value))
            {
                return BadRequest(new
                {
                    status = false,
                    message = "Invalid payment status."
                });
            }

            if (filter.FromDate.HasValue &&
                filter.ToDate.HasValue &&
                filter.FromDate.Value.Date > filter.ToDate.Value.Date)
            {
                return BadRequest(new
                {
                    status = false,
                    message = "FromDate cannot be greater than ToDate."
                });
            }

            var result = await _repository.GetAllAsync(
                filter,
                cancellationToken);

            return Ok(new
            {
                status = true,
                data = result.Items,
                pagination = new
                {
                    page = filter.Page,
                    pageSize = filter.PageSize,
                    totalCount = result.TotalCount,
                    totalPages = (int)Math.Ceiling(
                        result.TotalCount / (double)filter.PageSize)
                }
            });
        }

        // GET: api/admin/payments/summary
        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary(CancellationToken cancellationToken)
        {
            var result = await _repository.GetSummaryAsync(
                cancellationToken);

            return Ok(new
            {
                status = true,
                data = result
            });
        }

        // GET: api/admin/payments/5
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetById(int id,CancellationToken cancellationToken)
        {
            if (id <= 0)
            {
                return BadRequest(new
                {
                    status = false,
                    message = "Invalid payment ID."
                });
            }

            var payment = await _repository.GetByIdAsync(
                id,
                cancellationToken);

            if (payment == null)
            {
                return NotFound(new
                {
                    status = false,
                    message = "Payment not found."
                });
            }

            return Ok(new
            {
                status = true,
                data = payment
            });
        }

        // POST: api/admin/payments/5/mark-collected
        [HttpPost("{id:int}/mark-collected")]
        public async Task<IActionResult> MarkCollected(int id,CancellationToken cancellationToken)
        {
            if (id <= 0)
            {
                return BadRequest(new
                {
                    status = false,
                    message = "Invalid payment ID."
                });
            }

            var result = await _repository.MarkCodPaymentCollectedAsync(
                id,
                cancellationToken);

            if (result == null)
            {
                return NotFound(new
                {
                    status = false,
                    message = "Payment not found."
                });
            }

            if (result == false)
            {
                return BadRequest(new
                {
                    status = false,
                    message = "Only pending COD payments can be marked as collected."
                });
            }

            return Ok(new
            {
                status = true,
                message = "COD payment marked as collected successfully."
            });
        }
    }
}