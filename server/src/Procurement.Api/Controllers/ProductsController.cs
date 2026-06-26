using Microsoft.AspNetCore.Mvc;
using Procurement.Api.Infrastructure.ExternalApi;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController(IExternalCatalogClient externalCatalogClient) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? category,
        [FromQuery] string? sortBy,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        var products = await externalCatalogClient.GetProductsAsync(
            category,
            sortBy,
            page,
            pageSize,
            cancellationToken);

        return Ok(products);
    }
}
