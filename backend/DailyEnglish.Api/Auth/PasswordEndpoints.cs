using System.Security.Claims;
using DailyEnglish.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Auth;

internal static class PasswordEndpoints
{
    public static void MapPasswords(this RouteGroupBuilder mutations)
    {
        mutations.MapPost("/forgot-password", Forgot).WithName("forgotPassword")
            .Produces<ForgotPasswordResponse>(202).Produces<AuthError>(400).Produces<AuthError>(403).Produces<AuthError>(503);
        mutations.MapPost("/reset-password", Reset).WithName("resetPassword")
            .Produces(204).Produces<AuthError>(400).Produces<AuthError>(403);
        mutations.MapPost("/change-password", Change).WithName("changePassword").RequireAuthorization()
            .Produces(204).Produces<AuthError>(400).Produces<AuthError>(401).Produces<AuthError>(403);
    }

    private static IResult Forgot(ForgotPasswordRequest input, HttpContext context, PasswordResetMail mail)
    {
        var email = input.Email?.Trim();
        if (!AuthEndpoints.ValidEmail(email))
            return AuthEndpoints.Error(context, 400, "invalid_email", "Vui lòng nhập email hợp lệ.");
        return mail.TryQueue(email!)
            ? Results.Json(new ForgotPasswordResponse("Nếu email có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu."), statusCode: 202)
            : AuthEndpoints.Error(context, 503, "email_unavailable", "Dịch vụ gửi email đang tạm gián đoạn. Vui lòng thử lại sau.");
    }

    private static async Task<IResult> Reset(ResetPasswordRequest input, HttpContext context, CatalogDbContext db,
        UserManager<ApplicationUser> users, Sessions sessions, CancellationToken ct)
    {
        if (!AuthEndpoints.ValidPassword(input.NewPassword)) return InvalidPassword(context);
        if (!Sessions.IsToken(input.Token)) return InvalidReset(context);
        var hash = Sessions.Hash(input.Token!);
        var userId = await db.PasswordResets.Where(x => x.TokenHash == hash)
            .Select(x => (Guid?)x.UserId).SingleOrDefaultAsync(ct);
        if (userId is null) return InvalidReset(context);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = await AccountLock.ById(db, userId.Value, ct);
        var reset = await db.PasswordResets.FindAsync([userId.Value], ct);
        if (user is null || reset is null || reset.TokenHash != hash || reset.ExpiresAt <= DateTimeOffset.UtcNow)
            return InvalidReset(context);
        if (await users.CheckPasswordAsync(user, input.NewPassword!))
            return AuthEndpoints.Error(context, 400, "new_password_unchanged", "Hãy chọn mật khẩu khác mật khẩu hiện tại.");

        // The email token is verified above. Identity applies its password policy and rotates the security stamp.
        var identityToken = await users.GeneratePasswordResetTokenAsync(user);
        user.AccessFailedCount = 0;
        user.LockoutEnd = null;
        var changed = await users.ResetPasswordAsync(user, identityToken, input.NewPassword!);
        if (!changed.Succeeded) return InvalidPassword(context);

        await RevokeAndFinish(db, sessions, user.Id, reset, ct);
        await transaction.CommitAsync(ct);
        if (context.User.FindFirstValue(ClaimTypes.NameIdentifier) == user.Id.ToString()) sessions.ClearCookie(context);
        return Results.NoContent();
    }

    private static async Task<IResult> Change(ChangePasswordRequest input, HttpContext context, CatalogDbContext db,
        UserManager<ApplicationUser> users, Sessions sessions, CancellationToken ct)
    {
        if (!AuthEndpoints.ValidPassword(input.NewPassword)) return InvalidPassword(context);
        if (!AuthEndpoints.ValidPassword(input.CurrentPassword)) return InvalidCurrent(context);
        if (input.CurrentPassword == input.NewPassword)
            return AuthEndpoints.Error(context, 400, "new_password_unchanged", "Hãy chọn mật khẩu khác mật khẩu hiện tại.");

        var id = Guid.Parse(context.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = await AccountLock.ById(db, id, ct);
        if (user is null || !await sessions.IsActiveAsync(id, AuthEndpoints.ReadCookie(context), ct))
            return AuthEndpoints.Error(context, 401, "unauthorized", "Vui lòng đăng nhập để tiếp tục.");
        if (await users.IsLockedOutAsync(user)) return InvalidCurrent(context);

        var changed = await users.ChangePasswordAsync(user, input.CurrentPassword!, input.NewPassword!);
        if (!changed.Succeeded)
        {
            if (changed.Errors.All(error => error.Code != "PasswordMismatch")) return InvalidPassword(context);
            if (!(await users.AccessFailedAsync(user)).Succeeded) throw new InvalidOperationException("Could not record the failed password check.");
            await transaction.CommitAsync(ct);
            return InvalidCurrent(context);
        }

        if (!(await users.ResetAccessFailedCountAsync(user)).Succeeded)
            throw new InvalidOperationException("Could not clear the failed password checks.");
        await RevokeAndFinish(db, sessions, id, await db.PasswordResets.FindAsync([id], ct), ct);
        await transaction.CommitAsync(ct);
        sessions.ClearCookie(context);
        return Results.NoContent();
    }

    private static async Task RevokeAndFinish(CatalogDbContext db, Sessions sessions, Guid userId, PasswordReset? reset, CancellationToken ct)
    {
        if (reset is not null) db.PasswordResets.Remove(reset);
        await db.SaveChangesAsync(ct);
        await sessions.RevokeAllAsync(userId, ct);
    }

    private static IResult InvalidPassword(HttpContext context) =>
        AuthEndpoints.Error(context, 400, "invalid_password", "Nhập mật khẩu mới từ 8 đến 128 ký tự.");

    private static IResult InvalidCurrent(HttpContext context) =>
        AuthEndpoints.Error(context, 400, "current_password_invalid", "Mật khẩu hiện tại không đúng hoặc tài khoản tạm bị khóa.");

    private static IResult InvalidReset(HttpContext context) =>
        AuthEndpoints.Error(context, 400, "invalid_reset_token", "Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.");
}

internal sealed record ForgotPasswordRequest(string? Email);
internal sealed record ForgotPasswordResponse(string Message);
internal sealed record ResetPasswordRequest(string? Token, string? NewPassword);
internal sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
