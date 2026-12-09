using System.Globalization;
using System.Security.Claims;
using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Profile;

internal static class ProfileEndpoints
{
    public static void MapLearnerProfile(this WebApplication app)
    {
        var account = app.MapGroup("/api/account").WithTags("Account").RequireAuthorization();
        var origin = app.Configuration["Auth:FrontendOrigin"]?.TrimEnd('/') ??
            (app.Environment.IsDevelopment() ? "http://localhost:3000" : null);
        var writes = account.MapGroup("").AddEndpointFilter((invocation, next) =>
            origin is not null && string.Equals(invocation.HttpContext.Request.Headers.Origin, origin, StringComparison.Ordinal)
                ? next(invocation)
                : ValueTask.FromResult<object?>(AuthEndpoints.Error(invocation.HttpContext, 403, "invalid_origin", "Nguồn yêu cầu không hợp lệ.")));
        account.MapGet("/profile", ReadProfile).WithName("getLearnerProfile").Produces<LearnerProfile>().Produces(401);
        account.MapGet("/goals", ReadGoals).WithName("getLearningGoals").Produces<GoalList>().Produces(401);
        writes.MapPut("/profile", UpdateProfile).WithName("updateLearnerProfile").Produces<LearnerProfile>()
            .Produces<ProfileError>(400).Produces(401).Produces(403);
        writes.MapPut("/goals", UpdateGoals).WithName("updateLearningGoals").Produces<GoalList>()
            .Produces<ProfileError>(400).Produces(401).Produces(403);
    }

    private static LearnerProfile ReadProfile(ClaimsPrincipal user) => new(user.Identity!.Name!);

    private static async Task<GoalList> ReadGoals(ClaimsPrincipal user, CatalogDbContext db, CancellationToken ct) =>
        await ViewGoals(db, Owner(user), StudyCalendar.Day(DateTimeOffset.UtcNow), ct);

    private static async Task<IResult> UpdateProfile(ProfileEdit input, HttpContext http, CatalogDbContext db,
        Sessions sessions, CancellationToken ct)
    {
        var name = input.DisplayName?.Trim();
        if (name is not { Length: >= 1 and <= 60 } || name.Any(char.IsControl))
            return Validation(http, new() { ["displayName"] = ["Nhập tên hiển thị từ 1 đến 60 ký tự."] });

        var owner = Owner(http.User);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = await ActiveAccount(http, db, sessions, owner, ct);
        if (user is null) return Revoked(http);

        user.DisplayName = name;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(new LearnerProfile(name));
    }

    private static async Task<IResult> UpdateGoals(GoalEdits input, HttpContext http, CatalogDbContext db,
        Sessions sessions, CancellationToken ct)
    {
        if (input.Goals is not { Length: >= 1 and <= 2 } edits || edits.Any(edit => edit?.Exam is not ("toeic" or "ielts")) ||
            edits.Select(edit => edit!.Exam).Distinct().Count() != edits.Length)
            return Validation(http, new() { ["goals"] = ["Chọn tối đa một mục tiêu cho mỗi kỳ thi TOEIC hoặc IELTS."] });

        var owner = Owner(http.User);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await ActiveAccount(http, db, sessions, owner, ct) is null) return Revoked(http);
        var today = StudyCalendar.Day(DateTimeOffset.UtcNow);
        var existing = await db.LearningGoals.Where(goal => goal.UserId == owner).ToDictionaryAsync(goal => goal.Exam, ct);
        var errors = new Dictionary<string, string[]>();
        foreach (var (exam, target, date) in edits.OfType<GoalEdit>())
        {
            var validTarget = LearningGoal.IsValidTarget(exam!, target);
            if (!validTarget)
                errors[$"{exam}.target"] = [exam == "toeic" ? "Nhập từ 10 đến 990 điểm theo bước 5 điểm." : "Nhập band từ 0,5 đến 9,0 theo bước 0,5." ];
            var existingGoal = existing.GetValueOrDefault(exam!);
            if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var deadline) ||
                (deadline < today && (existingGoal?.Deadline != deadline || existingGoal?.Target != target)))
                errors[$"{exam}.deadline"] = ["Chọn hạn mục tiêu từ hôm nay trở đi."];
            if (errors.ContainsKey($"{exam}.deadline") || !validTarget) continue;

            if (existingGoal is null)
                db.LearningGoals.Add(new LearningGoal { UserId = owner, Exam = exam!, Target = target!.Value, Deadline = deadline });
            else
            {
                existingGoal.Target = target!.Value;
                existingGoal.Deadline = deadline;
            }
        }
        if (errors.Count > 0) return Validation(http, errors);
        await db.SaveChangesAsync(ct);
        var result = await ViewGoals(db, owner, today, ct);
        await transaction.CommitAsync(ct);
        return Results.Ok(result);
    }

    private static async Task<GoalList> ViewGoals(CatalogDbContext db, Guid owner, DateOnly today, CancellationToken ct) =>
        new(today, await db.LearningGoals.Where(goal => goal.UserId == owner).OrderByDescending(goal => goal.Exam)
            .Select(goal => new GoalView(goal.Exam, goal.Target, goal.Deadline)).ToArrayAsync(ct));

    private static Guid Owner(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private static async Task<ApplicationUser?> ActiveAccount(HttpContext http, CatalogDbContext db, Sessions sessions, Guid owner, CancellationToken ct)
    {
        var user = await AccountLock.ById(db, owner, ct);
        return user is not null && await sessions.IsActiveAsync(owner, AuthEndpoints.ReadCookie(http), ct) ? user : null;
    }

    private static IResult Revoked(HttpContext http) => AuthEndpoints.Error(http, 401, "unauthorized", "Vui lòng đăng nhập để tiếp tục.");

    private static IResult Validation(HttpContext http, Dictionary<string, string[]> fields) =>
        Results.BadRequest(new ProfileError("invalid_fields", "Hãy kiểm tra thông tin cần lưu.", http.TraceIdentifier, fields));
}

internal sealed record LearnerProfile(string DisplayName);
internal sealed record ProfileEdit(string? DisplayName);
internal sealed record GoalEdit(string? Exam, decimal? Target, string? Deadline);
internal sealed record GoalEdits(GoalEdit?[]? Goals);
internal sealed record ProfileError(string Code, string Message, string TraceId, Dictionary<string, string[]> FieldErrors);
