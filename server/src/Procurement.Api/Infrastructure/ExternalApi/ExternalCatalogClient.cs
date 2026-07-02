using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;
using Procurement.Api.Application.DTOs;

namespace Procurement.Api.Infrastructure.ExternalApi;

public class ExternalCatalogClient(HttpClient httpClient) : IExternalCatalogClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public async Task<IReadOnlyList<ProductCatalogItemDto>> GetProductsAsync(
        string? category,
        string? sortBy,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = new Dictionary<string, string?>
        {
            ["category"] = category,
            ["sortBy"] = sortBy,
            ["page"] = page.ToString(CultureInfo.InvariantCulture),
            ["pageSize"] = pageSize.ToString(CultureInfo.InvariantCulture)
        };

        var url = QueryHelpers.AddQueryString("api/products", query!);
        using var response = await httpClient.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

        var products = new List<ProductCatalogItemDto>();
        foreach (var item in ReadArray(document.RootElement))
        {
            var id = TryGetInt(item, "id") ?? 0;
            var sku = TryGetString(item, "sku")
                ?? TryGetString(item, "productSku")
                ?? id.ToString(CultureInfo.InvariantCulture);
            var name = TryGetString(item, "name") ?? "Unknown";
            var categoryName = TryGetString(item, "category") ?? "Uncategorized";
            var unit = TryGetString(item, "unit") ?? "each";
            var currentPrice = TryGetDecimal(item, "currentPrice") ?? TryGetDecimal(item, "price");
            products.Add(new ProductCatalogItemDto(id, sku, name, categoryName, unit, currentPrice));
        }

        return products;
    }

    public async Task<IReadOnlyList<PricePointDto>> GetPricesAsync(
        int productId,
        DateOnly? startDate,
        DateOnly? endDate,
        CancellationToken cancellationToken)
    {
        var query = new Dictionary<string, string?>
        {
            ["productId"] = productId.ToString(CultureInfo.InvariantCulture),
            ["startDate"] = startDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ["endDate"] = endDate?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
        };

        var url = QueryHelpers.AddQueryString("api/prices", query!);
        using var response = await httpClient.GetAsync(url, cancellationToken);
        response.EnsureSuccessStatusCode();

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

        var prices = new List<PricePointDto>();
        foreach (var item in ReadArray(document.RootElement))
        {
            var dateValue = TryGetDateOnly(item, "date") ?? DateOnly.FromDateTime(DateTime.UtcNow);
            var priceValue = TryGetDecimal(item, "price") ?? 0m;
            prices.Add(new PricePointDto(dateValue, priceValue));
        }

        return prices.OrderBy(x => x.Date).ToList();
    }

    public async Task<decimal?> GetLatestPriceAsync(int productId, CancellationToken cancellationToken)
    {
        var endDate = DateOnly.FromDateTime(DateTime.UtcNow);
        var startDate = endDate.AddDays(-60);
        var points = await GetPricesAsync(productId, startDate, endDate, cancellationToken);
        return points.LastOrDefault()?.Price;
    }

    private static IEnumerable<JsonElement> ReadArray(JsonElement root)
    {
        if (root.ValueKind == JsonValueKind.Array)
        {
            return root.EnumerateArray();
        }

        if (root.ValueKind == JsonValueKind.Object)
        {
            var itemsProperty = root.TryGetProperty("items", out var items) ? items : default;
            if (itemsProperty.ValueKind == JsonValueKind.Array)
            {
                return itemsProperty.EnumerateArray();
            }

            var dataProperty = root.TryGetProperty("data", out var data) ? data : default;
            if (dataProperty.ValueKind == JsonValueKind.Array)
            {
                return dataProperty.EnumerateArray();
            }
        }

        return [];
    }

    private static string? TryGetString(JsonElement element, string property)
    {
        return element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static int? TryGetInt(JsonElement element, string property)
    {
        if (!element.TryGetProperty(property, out var value))
        {
            return null;
        }

        if (value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var intValue))
        {
            return intValue;
        }

        if (value.ValueKind == JsonValueKind.String && int.TryParse(value.GetString(), out intValue))
        {
            return intValue;
        }

        return null;
    }

    private static decimal? TryGetDecimal(JsonElement element, string property)
    {
        if (!element.TryGetProperty(property, out var value))
        {
            return null;
        }

        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var decimalValue))
        {
            return decimalValue;
        }

        if (value.ValueKind == JsonValueKind.String &&
            decimal.TryParse(value.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out decimalValue))
        {
            return decimalValue;
        }

        return null;
    }

    private static DateOnly? TryGetDateOnly(JsonElement element, string property)
    {
        if (!element.TryGetProperty(property, out var value) || value.ValueKind != JsonValueKind.String)
        {
            return null;
        }

        if (DateOnly.TryParse(value.GetString(), out var dateValue))
        {
            return dateValue;
        }

        if (DateTime.TryParse(value.GetString(), out var dateTimeValue))
        {
            return DateOnly.FromDateTime(dateTimeValue);
        }

        return null;
    }
}
