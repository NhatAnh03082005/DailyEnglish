using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using DailyEnglish.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DailyEnglish.Api.Auth;

internal static class AuthEndpoints
{
    public static void MapAccountEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth").WithTags("Auth");
        var frontendOrigin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/')
            ?? (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);

        var mutations = auth.MapGroup("").AddEndpointFilter(async (invocation, next) =>
        {
            var context = invocation.HttpContext;
            if (frontendOrigin is null || !string.Equals(context.Request.Headers.Origin, frontendOrigin, StringComparison.Ordinal))
                return Error(context, StatusCodes.Status403Forbidden, "invalid_origin", "Nguồn yêu cầu không hợp lệ.");

            return await next(invocation);
        });

        mutations.MapPost("/register", Register).WithName("register")
            .Produces<SessionResponse>(201).Produces<AuthError>(400).Produces<AuthError>(403).Produces<AuthError>(409);
        mutations.MapPost("/login", Login).WithName("login")
            .Produces<SessionResponse>().Produces<AuthError>(400).Produces<AuthError>(401).Produces<AuthError>(403);
        mutations.MapPost("/logout", Logout).WithName("logout").Produces(204).Produces<AuthError>(403);
        mutations.MapPasswords();

        auth.MapGet("/session", ReadSession).WithName("getSession").RequireAuthorization()
            .Produces<SessionResponse>().Produces<AuthError>(401);

        app.MapGet("/api/admin/access", () => TypedResults.NoContent()).WithName("checkAdminAccess")
            .RequireAuthorization(policy => policy.RequireRole(AuthRoles.Admin)).Produces<AuthError>(401).Produces<AuthError>(403);
    }

    private static async Task<IResult> Register(
        RegisterRequest input, HttpContext context, CatalogDbContext database,
        UserManager<ApplicationUser> users, Sessions sessions, CancellationToken cancellationToken)
    {
        var name = input.DisplayName?.Trim();
        var email = input.Email?.Trim();
        if (!ValidCredentials(email, input.Password) || name is not { Length: >= 1 and <= 60 })
            return Error(context, 400, "invalid_registration", "Nhập tên tối đa 60 ký tự, email hợp lệ và mật khẩu từ 8 đến 128 ký tự.");

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = email, Email = email, DisplayName = name };
        SessionTicket ticket;
        try
        {
            var created = await users.CreateAsync(user, input.Password!);
            if (!created.Succeeded)
            {
                if (created.Errors.Any(error => error.Code is "DuplicateEmail" or "DuplicateUserName"))
                    return Error(context, 409, "email_taken", "Email đã được đăng ký.");

                return Error(context, 400, "invalid_registration", "Thông tin đăng ký không hợp lệ.");
            }

            var assigned = await users.AddToRoleAsync(user, AuthRoles.Learner);
            if (!assigned.Succeeded) throw new InvalidOperationException("Could not assign the learner role.");

            ticket = await sessions.CreateAsync(user.Id, false, ReadCookie(context), cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "EmailIndex" or "UserNameIndex" })
        {
            return Error(context, 409, "email_taken", "Email đã được đăng ký.");
        }

        sessions.SetCookie(context, ticket);
        return TypedResults.Json(new SessionResponse(user.Id, user.DisplayName, AuthRoles.Learner), statusCode: 201);
    }

    private static async Task<IResult> Login(
        LoginRequest input, HttpContext context, CatalogDbContext database, UserManager<ApplicationUser> users,
        SignInManager<ApplicationUser> signIn, Sessions sessions, CancellationToken cancellationToken)
    {
        var email = input.Email?.Trim();
        if (!ValidCredentials(email, input.Password))
            return Error(context, 400, "invalid_credentials_format", "Nhập email hợp lệ và mật khẩu từ 8 đến 128 ký tự.");

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var user = await AccountLock.ByEmail(database, users.NormalizeEmail(email), cancellationToken);
        if (user is null) return Error(context, 401, "invalid_credentials", "Email hoặc mật khẩu không đúng, hoặc tài khoản tạm bị khóa.");
        if (!(await signIn.CheckPasswordSignInAsync(user, input.Password!, lockoutOnFailure: true)).Succeeded)
        {
            await transaction.CommitAsync(cancellationToken);
            return Error(context, 401, "invalid_credentials", "Email hoặc mật khẩu không đúng, hoặc tài khoản tạm bị khóa.");
        }

        var roles = await users.GetRolesAsync(user);
        var role = roles.Contains(AuthRoles.Admin) ? AuthRoles.Admin : roles.Contains(AuthRoles.Learner) ? AuthRoles.Learner : null;
        if (role is null) return Error(context, 403, "forbidden", "Tài khoản chưa được cấp quyền.");

        var ticket = await sessions.CreateAsync(user.Id, input.Remember, ReadCookie(context), cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        sessions.SetCookie(context, ticket);
        return TypedResults.Ok(new SessionResponse(user.Id, user.DisplayName, role));
    }

    private static async Task<NoContent> Logout(HttpContext context, Sessions sessions, CancellationToken cancellationToken)
    {
        await sessions.RevokeAsync(ReadCookie(context), cancellationToken);
        sessions.ClearCookie(context);
        return TypedResults.NoContent();
    }

    private static SessionResponse ReadSession(ClaimsPrincipal user) => new(
        Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!), user.Identity!.Name!,
        user.IsInRole(AuthRoles.Admin) ? AuthRoles.Admin : AuthRoles.Learner);

    private static bool ValidCredentials(string? email, string? password) => ValidEmail(email) && ValidPassword(password);

    internal static bool ValidEmail(string? email) => email is { Length: > 0 and <= 254 } && new EmailAddressAttribute().IsValid(email);
    internal static bool ValidPassword(string? password) => password is { Length: >= 8 and <= 128 };

    internal static string? ReadCookie(HttpContext context) => context.Request.Cookies[Sessions.CookieName];

    internal static IResult Error(HttpContext context, int status, string code, string message) =>
        TypedResults.Json(new AuthError(code, message, context.TraceIdentifier), statusCode: status);
}
