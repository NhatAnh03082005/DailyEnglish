using DailyEnglish.Api.Auth;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Practice;
using DailyEnglish.Api.Modules.Etl;
using DailyEnglish.Api.Modules.Writing;
using DailyEnglish.Api.Modules.Profile;
using DailyEnglish.Api.Modules.Lumi;
using DailyEnglish.Api.Modules.Leaderboard;
using DailyEnglish.Api.Vocabulary;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var seedCatalog = args is ["--seed"];
var seedAccounts = args is ["--seed-auth"];
var initializeLocal = args is ["--init-local"];
var migrate = args is ["--migrate"];
var indexVocabulary = args is ["--index-vocabulary"];
var builder = WebApplication.CreateBuilder(seedCatalog || seedAccounts || initializeLocal || migrate || indexVocabulary ? [] : args);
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
}).AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<CatalogDbContext>().AddSignInManager().AddDefaultTokenProviders();
builder.Services.AddAuthentication(Sessions.Scheme)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(Sessions.Scheme, _ => { });
builder.Services.AddAuthorization();
builder.Services.AddScoped<Sessions>();
builder.Services.AddSingleton<PasswordResetMail>();
builder.Services.AddHostedService(services => services.GetRequiredService<PasswordResetMail>());
builder.Services.AddSingleton<EtlMediaStorage>();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks().AddCheck<CatalogReadinessCheck>("catalog-database", tags: ["ready"]);

var app = builder.Build();

if (indexVocabulary)
{
    await using (var scope = app.Services.CreateAsyncScope())
    {
        var database = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var count = await VocabularyIndex.Backfill(database, app.Lifetime.ApplicationStopping);
        app.Logger.LogInformation("Added {VocabularyOccurrences} vocabulary occurrences from published tests.", count);
    }
    await app.DisposeAsync();
    return;
}

if (seedCatalog || seedAccounts || initializeLocal || migrate)
{
    if (!migrate && !app.Environment.IsDevelopment())
        throw new InvalidOperationException("Local seeding is available only in Development.");

    await using (var scope = app.Services.CreateAsyncScope())
    {
        var database = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        if (initializeLocal || migrate)
            await database.Database.MigrateAsync(app.Lifetime.ApplicationStopping);

        if (seedCatalog || initializeLocal)
        {
            var inserted = await PartFiveSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("{SeedResult}", inserted ? "TOEIC Part 5 sample inserted." : "TOEIC Part 5 sample already exists.");
            var readingSamples = await ReadingPassageSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {ReadingSamples} TOEIC Part 6–7 samples.", readingSamples);
            var listeningSamples = await ListeningSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {ListeningSamples} TOEIC Part 1–4 samples.", listeningSamples);
            var fullToeic = await ToeicFullSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {FullToeic} TOEIC 200-question sample.", fullToeic);
            var ieltsSamples = await IeltsReadingSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {IeltsSamples} IELTS Reading samples.", ieltsSamples);
            var ieltsListening = await IeltsListeningSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {IeltsListening} IELTS Listening samples.", ieltsListening);
            var writing = await WritingSeed.ApplyAsync(database, app.Lifetime.ApplicationStopping);
            app.Logger.LogInformation("Added {Writing} IELTS Writing prompts.", writing);
            if (initializeLocal)
            {
                var occurrences = await VocabularyIndex.Backfill(database, app.Lifetime.ApplicationStopping);
                app.Logger.LogInformation("Added {VocabularyOccurrences} vocabulary occurrences from published tests.", occurrences);
            }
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
app.MapWriting();
app.MapVocabulary();
app.MapVocabularySets();
app.MapProgress();
app.MapLumi();
app.MapLeaderboard();
app.MapLearnerProfile();
app.MapAccountEndpoints();
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Etl:Enabled")) app.MapEtl();

await app.RunAsync();
