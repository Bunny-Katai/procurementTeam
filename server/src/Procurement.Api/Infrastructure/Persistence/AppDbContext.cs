using Microsoft.EntityFrameworkCore;
using Procurement.Api.Domain.Entities;

namespace Procurement.Api.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();

    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    public DbSet<SavedList> SavedLists => Set<SavedList>();

    public DbSet<SavedListItem> SavedListItems => Set<SavedListItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Order>(entity =>
        {
            entity.Property(x => x.SubmittedBy).HasMaxLength(120);
            entity.Property(x => x.Notes).HasMaxLength(500);
            entity.Property(x => x.SubmittedAtLocal).HasColumnName("SubmittedAtUtc");
            entity.HasMany(x => x.Items)
                .WithOne(x => x.Order)
                .HasForeignKey(x => x.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.Property(x => x.ProductNameAtOrder).HasMaxLength(200);
            entity.Property(x => x.Unit).HasMaxLength(40);
            entity.Property(x => x.ReviewerComment).HasMaxLength(250);
            entity.Property(x => x.CapturedUnitPrice).HasColumnType("decimal(18,2)");
            entity.Property(x => x.Quantity).HasColumnType("decimal(18,2)");
            entity.Property(x => x.CapturedPriceDateLocal).HasColumnName("CapturedPriceDateUtc");
        });

        modelBuilder.Entity<SavedList>(entity =>
        {
            entity.Property(x => x.Name).HasMaxLength(120);
            entity.Property(x => x.CreatedBy).HasMaxLength(120);
            entity.HasMany(x => x.Items)
                .WithOne(x => x.SavedList)
                .HasForeignKey(x => x.SavedListId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<SavedListItem>(entity =>
        {
            entity.Property(x => x.DefaultQuantity).HasColumnType("decimal(18,2)");
        });
    }
}
