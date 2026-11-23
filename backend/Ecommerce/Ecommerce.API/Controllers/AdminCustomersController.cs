using Ecommerce.Application.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ecommerce.API.Controllers
{
    [ApiController]
    [Route("api/admin/customers")]
    public class AdminCustomersController : ControllerBase
    {
        private readonly IAdminOrderRepository _repository;

        public AdminCustomersController(IAdminOrderRepository repository)
        {
            _repository = repository;
        }

        [HttpGet("AllCustomers")]
        public async Task<IActionResult> AllCustomers([FromQuery] string? search,CancellationToken cancellationToken)
        {
            var result = await _repository.GetAllCustomers(
                search,
                cancellationToken);

            return Ok(new
            {
                data = result
            });
        }
    }
}
