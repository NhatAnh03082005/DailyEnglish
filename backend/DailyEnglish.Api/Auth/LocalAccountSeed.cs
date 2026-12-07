using DailyEnglish.Api.Data;
using Microsoft.AspNetCore.Identity;

namespace DailyEnglish.Api.Auth;

internal static class LocalAccountSeed
{
    public static async Task ApplyAsync(IServiceProvider services, string password)
    {
        var users = services.GetRequiredService<UserManager<ApplicationUser>>();
        var database = services.GetRequiredService<CatalogDbContext>();
        (string Email, string Name, string Role)[] accounts =
        [
            ("learner-a@dailyenglish.local", "Học viên mẫu A", AuthRoles.Learner),
            ("learner-b@dailyenglish.local", "Học viên mẫu B", AuthRoles.Learner),
            ("admin@dailyenglish.local", "Quản trị viên mẫu", AuthRoles.Admin),
        ];

        await using var transaction = await database.Database.BeginTransactionAsync();
        foreach (var account in accounts)
        {
            var existing = await users.FindByEmailAsync(account.Email);
            if (existing is not null)
            {
                var roles = await users.GetRolesAsync(existing);
                if (roles.Count != 1 || !roles.Contains(account.Role))
                    throw new InvalidOperationException($"Seed account {account.Email} has an unexpected role. Its roles were not changed.");
                continue;
            }

            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(), UserName = account.Email, Email = account.Email, DisplayName = account.Name,
            };
            EnsureSucceeded(await users.CreateAsync(user, password), account.Email);
            EnsureSucceeded(await users.AddToRoleAsync(user, account.Role), account.Email);
        }
        await transaction.CommitAsync();
    }

    private static void EnsureSucceeded(IdentityResult result, string email)
    {
        if (!result.Succeeded)
            throw new InvalidOperationException($"Could not seed {email}: {string.Join(", ", result.Errors.Select(error => error.Code))}");
    }
}
