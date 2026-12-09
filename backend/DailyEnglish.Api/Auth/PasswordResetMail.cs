using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Security.Cryptography;
using System.Threading.Channels;
using DailyEnglish.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Auth;

internal sealed class PasswordResetMail(IConfiguration configuration, IWebHostEnvironment environment,
    IServiceScopeFactory scopes, ILogger<PasswordResetMail> logger) : BackgroundService
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(30);
    private static readonly TimeSpan ResendDelay = TimeSpan.FromMinutes(1);
    // Enqueue known and unknown addresses alike so account lookup and SMTP timing stay outside the HTTP response.
    private readonly Channel<string> queue = Channel.CreateBounded<string>(new BoundedChannelOptions(128) { SingleReader = true });
    private readonly Uri? frontend = TrustedFrontend(configuration, environment);
    private readonly string? smtpHost = configuration["Email:SmtpHost"];
    private readonly int smtpPort = configuration.GetValue("Email:SmtpPort", 587);
    private readonly string? from = configuration["Email:From"];
    private readonly bool useTls = configuration.GetValue("Email:UseTls", true);

    public bool TryQueue(string email) => frontend is not null && !string.IsNullOrWhiteSpace(smtpHost) &&
        smtpPort is >= 1 and <= 65535 && MailAddress.TryCreate(from, out _) && (useTls || environment.IsDevelopment()) &&
        queue.Writer.TryWrite(email);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var email in queue.Reader.ReadAllAsync(stoppingToken))
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(10));
            try { await Deliver(email, timeout.Token); }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                // Do not include the recipient, message content, token or SMTP credentials in logs.
                logger.LogWarning("Password reset delivery failed ({FailureType}).", exception.GetType().Name);
            }
        }
    }

    private async Task Deliver(string email, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        string recipient;
        string token;
        await using (var transaction = await db.Database.BeginTransactionAsync(ct))
        {
            var user = await AccountLock.ByEmail(db, users.NormalizeEmail(email), ct);
            if (user?.Email is not { } address || !await users.HasPasswordAsync(user)) return;
            recipient = address;
            var now = DateTimeOffset.UtcNow;
            var reset = await db.PasswordResets.FindAsync([user.Id], ct);
            if (reset is not null && now - reset.RequestedAt < ResendDelay) return;

            token = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
            var hash = Sessions.Hash(token);
            if (reset is null)
                db.PasswordResets.Add(new PasswordReset { UserId = user.Id, TokenHash = hash, RequestedAt = now, ExpiresAt = now + Lifetime });
            else
            {
                reset.TokenHash = hash;
                reset.RequestedAt = now;
                reset.ExpiresAt = now + Lifetime;
            }
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }

        var link = new Uri(frontend!, $"/reset-password#token={token}");
        using var message = new MailMessage(from!, recipient)
        {
            Subject = "Đặt lại mật khẩu DailyEnglish",
            Body = $"Mở liên kết để đặt lại mật khẩu DailyEnglish trong 30 phút.\n\n{link.AbsoluteUri}\n\nBạn có thể bỏ qua thư nếu không yêu cầu đặt lại mật khẩu.",
        };
        message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(
            $"<p>Mở liên kết để đặt lại mật khẩu DailyEnglish trong 30 phút.</p><p><a href=\"{WebUtility.HtmlEncode(link.AbsoluteUri)}\">Đặt lại mật khẩu</a></p><p>Bạn có thể bỏ qua thư nếu không yêu cầu đặt lại mật khẩu.</p>",
            System.Text.Encoding.UTF8, MediaTypeNames.Text.Html));
        using var smtp = new SmtpClient(smtpHost!, smtpPort) { EnableSsl = useTls };
        if (configuration["Email:SmtpUsername"] is { Length: > 0 } username)
            smtp.Credentials = new NetworkCredential(username, configuration["Email:SmtpPassword"]);
        await smtp.SendMailAsync(message, ct);
    }

    private static Uri? TrustedFrontend(IConfiguration configuration, IWebHostEnvironment environment)
    {
        var configured = configuration["Auth:FrontendOrigin"] ?? (environment.IsDevelopment() ? "http://localhost:3000" : null);
        return Uri.TryCreate(configured, UriKind.Absolute, out var uri) && uri.AbsolutePath == "/" &&
            uri.Query.Length == 0 && uri.Fragment.Length == 0 && uri.UserInfo.Length == 0 &&
            (uri.Scheme == "https" || (environment.IsDevelopment() && uri.Scheme == "http" && uri.IsLoopback)) ? uri : null;
    }
}
