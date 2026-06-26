using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Procurement.Api.Application.DTOs;
using Procurement.Api.Domain.Entities;
using Procurement.Api.Domain.Enums;
using Procurement.Api.Infrastructure.ExternalApi;
using Procurement.Api.Infrastructure.Persistence;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController(AppDbContext dbContext, IExternalCatalogClient externalCatalogClient) : ControllerBase
{
    private static readonly TimeZoneInfo LocalTimeZone = ResolveLocalTimeZone();

    [HttpGet]
    public async Task<IActionResult> GetOrders(CancellationToken cancellationToken = default)
    {
        var orders = await dbContext.Orders
            .AsNoTracking()
            .Include(x => x.Items)
            .OrderByDescending(x => x.SubmittedAtLocal)
            .ToListAsync(cancellationToken);

        return Ok(orders);
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrder(
        [FromBody] CreateOrderRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.SubmittedBy))
        {
            return BadRequest("submittedBy is required.");
        }

        if (request.Items.Count == 0)
        {
            return BadRequest("At least one order item is required.");
        }

        var currentLocalTime = GetCurrentLocalTime();

        var order = new Order
        {
            SubmittedBy = request.SubmittedBy.Trim(),
            Notes = request.Notes,
            SubmittedAtLocal = currentLocalTime,
            Status = OrderStatus.Submitted
        };

        foreach (var item in request.Items)
        {
            var latestPrice = await externalCatalogClient.GetLatestPriceAsync(item.ProductId, cancellationToken) ?? 0m;
            order.Items.Add(new OrderItem
            {
                ExternalProductId = item.ProductId,
                ProductNameAtOrder = item.ProductName,
                Quantity = item.Quantity,
                Unit = item.Unit,
                CapturedUnitPrice = latestPrice,
                CapturedPriceDateLocal = currentLocalTime,
                ReviewStatus = ReviewStatus.Pending
            });
        }

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetOrders), new { id = order.Id }, order);
    }

    [HttpPost("from-saved-list/{savedListId:int}")]
    public async Task<IActionResult> CreateOrderFromSavedList(
        int savedListId,
        [FromQuery] string submittedBy,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(submittedBy))
        {
            return BadRequest("submittedBy is required.");
        }

        var savedList = await dbContext.SavedLists
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == savedListId, cancellationToken);

        if (savedList is null)
        {
            return NotFound();
        }

        var products = await externalCatalogClient.GetProductsAsync(null, "Name", 1, 500, cancellationToken);
        var byId = products.ToDictionary(x => x.Id);
        var currentLocalTime = GetCurrentLocalTime();

        var order = new Order
        {
            SubmittedBy = submittedBy.Trim(),
            SubmittedAtLocal = currentLocalTime,
            Status = OrderStatus.Submitted,
            Notes = $"Created from saved list '{savedList.Name}'."
        };

        foreach (var item in savedList.Items)
        {
            var fallbackName = $"Product {item.ExternalProductId}";
            var productName = byId.TryGetValue(item.ExternalProductId, out var product)
                ? product.Name
                : fallbackName;
            var unit = byId.TryGetValue(item.ExternalProductId, out product)
                ? product.Unit
                : "each";
            var latestPrice = await externalCatalogClient.GetLatestPriceAsync(item.ExternalProductId, cancellationToken) ?? 0m;

            order.Items.Add(new OrderItem
            {
                ExternalProductId = item.ExternalProductId,
                ProductNameAtOrder = productName,
                Quantity = item.DefaultQuantity,
                Unit = unit,
                CapturedUnitPrice = latestPrice,
                CapturedPriceDateLocal = currentLocalTime,
                ReviewStatus = ReviewStatus.Pending
            });
        }

        dbContext.Orders.Add(order);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(order);
    }

    private static DateTime GetCurrentLocalTime()
    {
        var utcNow = DateTimeOffset.UtcNow;
        return TimeZoneInfo.ConvertTime(utcNow, LocalTimeZone).DateTime;
    }

    private static TimeZoneInfo ResolveLocalTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("America/Denver");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Mountain Standard Time");
        }
    }
}
