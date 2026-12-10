using Ecommerce.Application.DTOs.Payments;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Ecommerce.Application.Interfaces
{
    public interface IAdminPaymentRepository
    {
        Task<(List<AdminPaymentListDto> Items, int TotalCount)> GetAllAsync(
          AdminPaymentFilterDto filter,
          CancellationToken cancellationToken = default);

        Task<AdminPaymentSummaryDto> GetSummaryAsync(
            CancellationToken cancellationToken = default);

        Task<AdminPaymentDetailDto?> GetByIdAsync(
            int id,
            CancellationToken cancellationToken = default);

        Task<bool?> MarkCodPaymentCollectedAsync(
            int id,
            CancellationToken cancellationToken = default);
    }
}
