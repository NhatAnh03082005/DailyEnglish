using System.Security.Cryptography;
using System.Text;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Auth;

internal sealed class Sessions(CatalogDbContext database, IWebHostEnvironment environment)
{
    public const string CookieName = "dailyenglish_session";
    public const string Scheme = "DailyEnglishSession";

    public async Task<SessionTicket> CreateAsync(Guid userId, bool remember, string? previousToken, CancellationToken cancellationToken)
    {
        var token = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
        var expiresAt = DateTimeOffset.UtcNow.Add(remember ? TimeSpan.FromDays(7) : TimeSpan.FromHours(12));

        await RevokeAsync(previousToken, cancellationToken);
        database.UserSessions.Add(new UserSession { TokenHash = Hash(token), UserId = userId, ExpiresAt = expiresAt });
        await database.SaveChangesAsync(cancellationToken);

        return new SessionTicket(token, remember ? expiresAt : null);
    }

    public async Task RevokeAsync(string? token, CancellationToken cancellationToken)
    {
        if (!IsToken(token)) return;

        var hash = Hash(token!);
        await database.UserSessions.Where(session => session.TokenHash == hash).ExecuteDeleteAsync(cancellationToken);
    }

    public Task<int> RevokeAllAsync(Guid userId, CancellationToken ct) =>
        database.UserSessions.Where(session => session.UserId == userId).ExecuteDeleteAsync(ct);

    public Task<bool> IsActiveAsync(Guid userId, string? token, CancellationToken ct)
    {
        if (!IsToken(token)) return Task.FromResult(false);
        var hash = Hash(token!);
        var now = DateTimeOffset.UtcNow;
        return database.UserSessions.AnyAsync(session => session.UserId == userId && session.TokenHash == hash && session.ExpiresAt > now, ct);
    }

    public void SetCookie(HttpContext context, SessionTicket ticket)
    {
        var options = CookieOptions(context);
        options.Expires = ticket.CookieExpiresAt;
        context.Response.Cookies.Append(CookieName, ticket.Token, options);
    }

    public void ClearCookie(HttpContext context) => context.Response.Cookies.Delete(CookieName, CookieOptions(context));

    private CookieOptions CookieOptions(HttpContext context) => new()
    {
        HttpOnly = true,
        Secure = !environment.IsDevelopment() || context.Request.IsHttps,
        SameSite = SameSiteMode.Lax,
        Path = "/",
    };

    public static bool IsToken(string? token) => token is { Length: 64 } && token.All(char.IsAsciiHexDigit);

    public static string Hash(string token) => Convert.ToHexStringLower(SHA256.HashData(Encoding.ASCII.GetBytes(token)));
}

internal sealed record SessionTicket(string Token, DateTimeOffset? CookieExpiresAt);
