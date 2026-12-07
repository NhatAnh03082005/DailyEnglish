using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Vocabulary;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var seedCatalog = args is ["--seed"];
var seedAccounts = args is ["--seed-auth"];
var initializeLocal = args is ["--init-local"];
var builder = WebApplication.CreateBuilder(seedCatalog || seedAccounts || initializeLocal ? [] : args);
var connectionString = builder.Configuration.GetConnectionString("DailyEnglish")
    ?? throw new InvalidOperationException("Set ConnectionStrings__DailyEnglish before starting the API.");

builder.Services.AddDbContext<CatalogDbContext>(options => options.UseNpgsql(connectionString));
builder.Services.AddIdentityCore<ApplicationUser>(options =>
{
    options.User.RequireUniqueEmail = true;
    options.Password.RequiredLength = 8;
    options.Password.RequireDigit = false;
    options.Password.RequireLowercase = false;
    options.Password.RequireUppercase = false;
    options.Password.RequireNonAlphanumeric = false;
}).AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<CatalogDbContext>().AddSignInManager();
builder.Services.AddAuthentication(Sessions.Scheme)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(Sessions.Scheme, _ => { });
builder.Services.AddAuthorization();
builder.Services.AddScoped<Sessions>();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks().AddCheck<CatalogReadinessCheck>("catalog-database", tags: ["ready"]);

var app = builder.Build();

if (seedCatalog || seedAccounts || initializeLocal)
{
    if (!app.Environment.IsDevelopment())
        throw new InvalidOperationException("Local seeding is available only in Development.");

    await using (var scope = app.Services.CreateAsyncScope())
    {
        var database = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        if (initializeLocal)
            await database.Database.MigrateAsync(app.Lifetime.ApplicationStopping);

        if (seedCatalog || initializeLocal)
        {
            var inserted = await PartFiveSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("{SeedResult}", inserted ? "TOEIC Part 5 sample inserted." : "TOEIC Part 5 sample already exists.");
        }
        if (seedAccounts || initializeLocal)
        {
            var password = builder.Configuration["DailyEnglishSeed:Password"];
            if (password is not { Length: >= 8 and <= 128 })
                throw new InvalidOperationException("Set DailyEnglishSeed__Password to a local-only password between 8 and 128 characters.");
            await LocalAccountSeed.ApplyAsync(scope.ServiceProvider, password);
            app.Logger.LogInformation("Local learner and admin accounts are ready.");
        }
    }
    await app.DisposeAsync();
    return;
}

app.UseExceptionHandler();
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api")) context.Response.Headers.CacheControl = "no-store";
    await next(context);
});
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });

if (app.Environment.IsDevelopment()) app.MapOpenApi();
app.MapPracticeCatalog();
app.MapAttempts();
app.MapVocabulary();
app.MapProgress();
app.MapAccountEndpoints();

await app.RunAsync();
