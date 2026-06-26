using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Procurement.Api.Application.DTOs;
using Procurement.Api.Domain.Enums;
using Procurement.Api.Infrastructure.Persistence;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/orders/{orderId:int}/items")]
public class OrderReviewController(AppDbContext dbContext) : ControllerBase
{
    [HttpPut("{itemId:int}/review")]
    public async Task<IActionResult> ReviewItem(
        int orderId,
        int itemId,
        [FromBody] ReviewOrderItemRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var order = await dbContext.Orders
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == orderId, cancellationToken);

        if (order is null)
        {
            return NotFound();
        }

        var item = order.Items.FirstOrDefault(x => x.Id == itemId);
        if (item is null)
        {
            return NotFound();
        }

        item.ReviewStatus = request.ReviewStatus;
        item.ReviewerComment = request.ReviewerComment;

        if (request.AdjustedQuantity.HasValue && request.AdjustedQuantity.Value > 0)
        {
            item.Quantity = request.AdjustedQuantity.Value;
        }

        var rejectedCount = order.Items.Count(x => x.ReviewStatus == ReviewStatus.Rejected);
        if (rejectedCount == order.Items.Count)
        {
            order.Status = OrderStatus.Rejected;
        }
        else if (rejectedCount > 0)
        {
            order.Status = OrderStatus.PartiallyRejected;
        }
        else if (order.Items.All(x => x.ReviewStatus == ReviewStatus.Approved))
        {
            order.Status = OrderStatus.Approved;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(order);
    }
}
