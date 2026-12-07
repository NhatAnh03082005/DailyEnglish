using Microsoft.AspNetCore.Identity;

namespace DailyEnglish.Api.Auth;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public required string DisplayName { get; init; }
}

internal sealed class UserSession
{
    public required string TokenHash { get; init; }
    public Guid UserId { get; init; }
    public ApplicationUser User { get; init; } = null!;
    public DateTimeOffset ExpiresAt { get; init; }
}

internal static class AuthRoles
{
    public const string Learner = "learner";
    public const string Admin = "admin";

    public static IdentityRole<Guid> CreateRole(string id, string role) => new()
    {
        Id = Guid.Parse(id),
        Name = role,
        NormalizedName = role.ToUpperInvariant(),
        ConcurrencyStamp = id,
    };
}

internal sealed record LoginRequest(string? Email, string? Password, bool Remember = false);
internal sealed record RegisterRequest(string? DisplayName, string? Email, string? Password);
internal sealed record SessionResponse(Guid UserId, string DisplayName, string Role);
internal sealed record AuthError(string Code, string Message, string TraceId);
