using Microsoft.AspNetCore.Mvc;
using Procurement.Api.Infrastructure.ExternalApi;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PricesController(IExternalCatalogClient externalCatalogClient) : ControllerBase
{
    [HttpGet("{productId:int}/history")]
    public async Task<IActionResult> GetPriceHistory(
        int productId,
        [FromQuery] int weeks = 52,
        CancellationToken cancellationToken = default)
    {
        var endDate = DateOnly.FromDateTime(DateTime.UtcNow);
        var startDate = endDate.AddDays(-(weeks * 7));
        var points = await externalCatalogClient.GetPricesAsync(productId, startDate, endDate, cancellationToken);
        return Ok(points);
    }
}
