using System.Data;
using System.Text.Json;
using System.Text.Json.Serialization;
using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Rewards;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Lumi;

internal static class LumiEndpoints
{
    public static void MapLumi(this WebApplication app)
    {
        var group = app.MapGroup("/api/lumi").WithTags("Lumi").RequireAuthorization();
        group.MapGet("", Read).WithName("getLumi").Produces<LumiState>().Produces(401);
        var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/') ??
            (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
        group.MapPut("/equipment", Equip).WithName("equipLumiItem").Accepts<EquipLumiRequest>("application/json").Produces<LumiState>()
            .Produces(400).Produces(401).Produces(403).Produces(409)
            .AddEndpointFilter((invocation, next) =>
                origin is not null && string.Equals(invocation.HttpContext.Request.Headers.Origin, origin, StringComparison.Ordinal)
                    ? next(invocation)
                    : ValueTask.FromResult<object?>(AuthEndpoints.Error(invocation.HttpContext, 403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.")));
    }

    private static async Task<LumiState> Read(HttpContext http, CatalogDbContext db, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        var owner = AttemptEndpoints.Viewer(http.User);
        await LumiProgression.Ensure(db, owner, ct);
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var state = await LumiProgression.ReadState(db, owner, ct);
        await transaction.CommitAsync(ct);
        return state;
    }

    private static async Task<IResult> Equip(HttpContext http, CatalogDbContext db,
        Sessions sessions, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        EquipLumiRequest? input;
        try
        {
            input = http.Request.HasJsonContentType() ? await http.Request.ReadFromJsonAsync<EquipLumiRequest>(ct) : null;
        }
        catch (JsonException)
        {
            input = null;
        }
        if (input is null || input.ItemKey is not null && LumiCatalog.FindItem(input.ItemKey) is null)
            return AuthEndpoints.Error(http, 400, "invalid_item", "Không tìm thấy vật phẩm.");

        var owner = AttemptEndpoints.Viewer(http.User);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await AccountLock.ById(db, owner, ct) is null || !await sessions.IsActiveAsync(owner, AuthEndpoints.ReadCookie(http), ct))
            return AuthEndpoints.Error(http, 401, "unauthorized", "Vui lòng đăng nhập để tiếp tục.");

        await XpLedger.LockUser(db, owner, ct);
        var lumi = await LumiProgression.EnsureLocked(db, owner, ct);
        if (input.ItemKey is { } key && !await db.LumiUnlocks.AnyAsync(item => item.UserId == owner && item.ItemKey == key, ct))
            return AuthEndpoints.Error(http, 409, "item_locked", "Bạn chưa mở khóa vật phẩm này.");

        lumi.EquippedItemKey = input.ItemKey;
        await db.SaveChangesAsync(ct);
        var state = await LumiProgression.ReadState(db, owner, ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(state);
    }
}

internal sealed record EquipLumiRequest([property: JsonRequired] string? ItemKey);
