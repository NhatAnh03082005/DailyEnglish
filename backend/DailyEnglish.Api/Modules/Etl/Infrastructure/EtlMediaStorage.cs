using System.Security.Cryptography;
using Amazon.Runtime;
using Amazon.S3;
using Microsoft.Net.Http.Headers;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed class EtlMediaStorage : IDisposable
{
    private readonly string? bucket;
    private readonly IAmazonS3? client;
    private readonly ILogger<EtlMediaStorage> logger;

    public EtlMediaStorage(IConfiguration config, ILogger<EtlMediaStorage> logger)
    {
        this.logger = logger;
        bucket = config["Etl:S3Bucket"];
        if (config["Etl:S3Endpoint"] is { Length: > 0 } endpoint &&
            config["Etl:S3AccessKey"] is { Length: > 0 } key && config["Etl:S3SecretKey"] is { Length: > 0 } secret)
            client = new AmazonS3Client(key, secret, new AmazonS3Config
            {
                ServiceURL = endpoint, AuthenticationRegion = "us-east-1", ForcePathStyle = true,
                MaxErrorRetry = 0, AllowAutoRedirect = false,
            });
    }

    public async Task<byte[]?> Read(string key, string sha256, int size, CancellationToken ct)
    {
        if (client is null || bucket is null || size is < 1 or > EtlDraftV2Rules.MaxFullAudioBytes) return null;
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(TimeSpan.FromSeconds(size > 8 * 1024 * 1024 ? 20 : 5));
        try
        {
            using var response = await client.GetObjectAsync(bucket, key, deadline.Token);
            if (response.ContentLength != size) return null;
            var bytes = new byte[size];
            await response.ResponseStream.ReadExactlyAsync(bytes, deadline.Token);
            return Convert.ToHexStringLower(SHA256.HashData(bytes)) == sha256 ? bytes : null;
        }
        catch (Exception exception) when (exception is AmazonServiceException or IOException or HttpRequestException ||
            exception is OperationCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning("Could not read ETL media {Key} ({ExceptionType})", key, exception.GetType().Name);
            return null;
        }
    }

    public async Task<IResult> Serve(string key, string sha256, int size, string contentType, CancellationToken ct)
    {
        var bytes = await Read(key, sha256, size, ct);
        return bytes is null
            ? Results.Json(new { code = "media_unavailable", message = "Tệp media không có sẵn hoặc sai checksum." }, statusCode: 503)
            : Results.File(bytes, contentType, enableRangeProcessing: true, entityTag: new EntityTagHeaderValue($"\"{sha256}\""));
    }

    public void Dispose() => client?.Dispose();
}
