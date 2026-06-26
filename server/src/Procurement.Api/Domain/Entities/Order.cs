using System.Text.Json.Serialization;
using Procurement.Api.Domain.Enums;

namespace Procurement.Api.Domain.Entities;

public class Order
{
    public int Id { get; set; }

    public string SubmittedBy { get; set; } = string.Empty;

    [JsonPropertyName("submittedAtUtc")]
    public DateTime SubmittedAtLocal { get; set; }

    public OrderStatus Status { get; set; } = OrderStatus.Submitted;

    public string? Notes { get; set; }

    public List<OrderItem> Items { get; set; } = [];
}
