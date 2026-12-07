using System.Security.Claims;
using System.Text.Encodings.Web;
using DailyEnglish.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace DailyEnglish.Api.Auth;

internal sealed class SessionAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    CatalogDbContext database,
    UserManager<ApplicationUser> users) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Cookies.TryGetValue(Sessions.CookieName, out var token) || !Sessions.IsToken(token))
            return AuthenticateResult.NoResult();

        var hash = Sessions.Hash(token);
        var now = DateTimeOffset.UtcNow;
        var session = await database.UserSessions.AsNoTracking().Include(entry => entry.User)
            .SingleOrDefaultAsync(entry => entry.TokenHash == hash && entry.ExpiresAt > now, Context.RequestAborted);
        if (session is null) return AuthenticateResult.NoResult();

        var roles = await users.GetRolesAsync(session.User);
        var role = roles.Contains(AuthRoles.Admin) ? AuthRoles.Admin : roles.Contains(AuthRoles.Learner) ? AuthRoles.Learner : null;
        if (role is null) return AuthenticateResult.NoResult();

        var identity = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, session.UserId.ToString()),
            new Claim(ClaimTypes.Name, session.User.DisplayName),
            new Claim(ClaimTypes.Role, role),
        ], Scheme.Name);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties) => WriteErrorAsync(
        StatusCodes.Status401Unauthorized, "unauthorized", "Vui lòng đăng nhập để tiếp tục.");

    protected override Task HandleForbiddenAsync(AuthenticationProperties properties) => WriteErrorAsync(
        StatusCodes.Status403Forbidden, "forbidden", "Bạn không có quyền truy cập chức năng này.");

    private Task WriteErrorAsync(int status, string code, string message)
    {
        Response.StatusCode = status;
        return Response.WriteAsJsonAsync(new AuthError(code, message, Context.TraceIdentifier), Context.RequestAborted);
    }
}
