using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Procurement.Api.Application.DTOs;
using Procurement.Api.Domain.Entities;
using Procurement.Api.Infrastructure.Persistence;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SavedListsController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetSavedLists(CancellationToken cancellationToken = default)
    {
        var savedLists = await dbContext.SavedLists
            .AsNoTracking()
            .Include(x => x.Items)
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(savedLists);
    }

    [HttpPost]
    public async Task<IActionResult> CreateSavedList(
        [FromBody] CreateSavedListRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.CreatedBy))
        {
            return BadRequest("name and createdBy are required.");
        }

        var savedList = new SavedList
        {
            Name = request.Name.Trim(),
            CreatedBy = request.CreatedBy.Trim(),
            CreatedAtUtc = DateTime.UtcNow,
            Items = request.Items.Select(item => new SavedListItem
            {
                ExternalProductId = item.ProductId,
                DefaultQuantity = item.DefaultQuantity
            }).ToList()
        };

        dbContext.SavedLists.Add(savedList);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Ok(savedList);
    }
}
