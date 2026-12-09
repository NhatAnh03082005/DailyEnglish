using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Auth;

internal static class AccountLock
{
    // Login, password changes and issuing reset tokens lock the same account row within their transaction.
    public static Task<ApplicationUser?> ByEmail(CatalogDbContext db, string? normalizedEmail, CancellationToken ct) =>
        Locked(db, $"""SELECT * FROM "AspNetUsers" WHERE "NormalizedEmail" = {normalizedEmail} FOR UPDATE""", ct);

    public static Task<ApplicationUser?> ById(CatalogDbContext db, Guid id, CancellationToken ct) =>
        Locked(db, $"""SELECT * FROM "AspNetUsers" WHERE "Id" = {id} FOR UPDATE""", ct);

    private static async Task<ApplicationUser?> Locked(CatalogDbContext db, FormattableString sql, CancellationToken ct) =>
        (await db.Users.FromSqlInterpolated(sql).ToListAsync(ct)).SingleOrDefault();
}
