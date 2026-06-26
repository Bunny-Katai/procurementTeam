using System.Text.Json.Serialization;

namespace Procurement.Api.Domain.Entities;

public class SavedListItem
{
    public int Id { get; set; }

    public int SavedListId { get; set; }

    [JsonIgnore]
    public SavedList SavedList { get; set; } = null!;

    public int ExternalProductId { get; set; }

    public decimal DefaultQuantity { get; set; }
}
