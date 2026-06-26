using Microsoft.AspNetCore.Mvc;
using Procurement.Api.Infrastructure.ExternalApi;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AnalyticsController(IExternalCatalogClient externalCatalogClient) : ControllerBase
{
    [HttpGet("price-trends")]
    public async Task<IActionResult> GetPriceTrends(
        [FromQuery] int productId,
        CancellationToken cancellationToken = default)
    {
        var endDate = DateOnly.FromDateTime(DateTime.UtcNow);
        var startDate = endDate.AddDays(-84);
        var points = await externalCatalogClient.GetPricesAsync(productId, startDate, endDate, cancellationToken);

        if (points.Count == 0)
        {
            return Ok(new
            {
                latestPrice = 0m,
                average4Weeks = 0m,
                average12Weeks = 0m,
                changePercent = 0m,
                points
            });
        }

        var latest = points[^1].Price;
        var last4Weeks = points.TakeLast(Math.Min(4, points.Count)).Select(x => x.Price).ToList();
        var avg4 = last4Weeks.Average();
        var avg12 = points.Select(x => x.Price).Average();
        var first = points[0].Price;
        var changePercent = first == 0 ? 0 : ((latest - first) / first) * 100m;

        return Ok(new
        {
            latestPrice = decimal.Round(latest, 2),
            average4Weeks = decimal.Round(avg4, 2),
            average12Weeks = decimal.Round(avg12, 2),
            changePercent = decimal.Round(changePercent, 2),
            points
        });
    }
}
