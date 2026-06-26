using System.Text.Json.Serialization;
using Procurement.Api.Domain.Enums;

namespace Procurement.Api.Domain.Entities;

public class OrderItem
{
    public int Id { get; set; }

    public int OrderId { get; set; }

    [JsonIgnore]
    public Order Order { get; set; } = null!;

    public int ExternalProductId { get; set; }

    public string ProductNameAtOrder { get; set; } = string.Empty;

    public decimal Quantity { get; set; }

    public string Unit { get; set; } = string.Empty;

    public decimal CapturedUnitPrice { get; set; }

    [JsonPropertyName("capturedPriceDateUtc")]
    public DateTime CapturedPriceDateLocal { get; set; }

    public ReviewStatus ReviewStatus { get; set; } = ReviewStatus.Pending;

    public string? ReviewerComment { get; set; }
}
