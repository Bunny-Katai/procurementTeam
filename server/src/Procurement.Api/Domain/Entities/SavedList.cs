namespace Procurement.Api.Domain.Entities;

public class SavedList
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string CreatedBy { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; }

    public List<SavedListItem> Items { get; set; } = [];
}
