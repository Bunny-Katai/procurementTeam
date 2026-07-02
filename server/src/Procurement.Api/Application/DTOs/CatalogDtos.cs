using Procurement.Api.Domain.Enums;

namespace Procurement.Api.Application.DTOs;

public record ProductCatalogItemDto(int Id, string Sku, string Name, string Category, string Unit, decimal? CurrentPrice);

public record PricePointDto(DateOnly Date, decimal Price);

public record CreateOrderItemDto(int ProductId, string ProductName, decimal Quantity, string Unit);

public record CreateOrderRequestDto(string SubmittedBy, string? Notes, List<CreateOrderItemDto> Items);

public record ReviewOrderItemRequestDto(ReviewStatus ReviewStatus, decimal? AdjustedQuantity, string? ReviewerComment);

public record SavedListItemInputDto(int ProductId, decimal DefaultQuantity);

public record CreateSavedListRequestDto(string Name, string CreatedBy, List<SavedListItemInputDto> Items);
