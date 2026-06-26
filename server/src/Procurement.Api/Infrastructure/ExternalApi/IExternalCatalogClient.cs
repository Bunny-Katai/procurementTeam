using Procurement.Api.Application.DTOs;

namespace Procurement.Api.Infrastructure.ExternalApi;

public interface IExternalCatalogClient
{
    Task<IReadOnlyList<ProductCatalogItemDto>> GetProductsAsync(
        string? category,
        string? sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<PricePointDto>> GetPricesAsync(
        int productId,
        DateOnly? startDate,
        DateOnly? endDate,
        CancellationToken cancellationToken);

    Task<decimal?> GetLatestPriceAsync(int productId, CancellationToken cancellationToken);
}
