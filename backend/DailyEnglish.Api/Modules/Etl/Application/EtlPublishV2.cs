using System.Security.Cryptography;
using System.Text;
using DailyEnglish.Api.Catalog;
using DailyEnglish.Api.Data;
using DailyEnglish.Api.Vocabulary;
using Microsoft.EntityFrameworkCore;

namespace DailyEnglish.Api.Modules.Etl;

internal sealed record EtlPublicationItem(string SourceTestId, string Title, string Status, Guid? TestId,
    Guid? VersionId, int? VersionNumber, string Exam, string Skill, string? Track, int Part);
internal sealed record EtlPreparedTest(EtlTestV2 Test, string Slug, string Hash, int Part, string? CatalogSkill);

internal static class EtlPublishV2
{
    public static async Task<IResult> Apply(EtlJob job, EtlDraft draft, Guid admin, DateTimeOffset now,
        CatalogDbContext db, EtlMediaStorage media, CancellationToken ct)
    {
        var source = EtlSources.Staging(job.Fixture)!;
        var payload = EtlDraftV2Rules.Read(draft.Payload);
        if (payload is null || !EtlDraftV2Rules.Valid(payload, source))
            return Results.Conflict(new { code = "invalid_draft", message = "Bản nháp không còn khớp với hợp đồng staging." });

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({"etl:v2:" + source.SourceNamespace}, 0))", ct);
        var staged = await db.Set<EtlStagedTest>().Where(x => x.ContentHash == draft.ContentHash)
            .ToDictionaryAsync(x => x.SourceTestId, ct);
        var prepared = Prepare(payload, source);
        var tests = await LoadTests(prepared, db, ct);
        if (job.Status != "published" && staged.Values.Any(x => x.PublishedVersionId is null))
        {
            var incompatible = prepared.FirstOrDefault(item => tests.TryGetValue(item.Slug, out var existing) &&
                (existing.Exam != item.Test.Exam || existing.Part != item.Part ||
                 existing.Track != item.Test.Track || existing.Skill != item.CatalogSkill));
            if (incompatible is not null)
                return Results.Conflict(new { code = "test_identity_changed",
                    message = $"Đề {incompatible.Test.SourceTestId} đổi kỳ thi, kỹ năng hoặc phạm vi. Hãy dùng mã đề mới." });

            var missing = new System.Collections.Concurrent.ConcurrentBag<string>();
            await Parallel.ForEachAsync(payload.Assets!.DistinctBy(x => x.ObjectKey),
                new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct }, async (asset, token) =>
                {
                    if (await media.Read(asset.ObjectKey!, asset.Sha256!, asset.Size, token) is null) missing.Add(asset.Id!);
                });
            if (!missing.IsEmpty)
                return Results.Conflict(new { code = "media_unavailable",
                    message = $"Tệp thiếu hoặc sai checksum: {string.Join(", ", missing.Order(StringComparer.Ordinal))}." });

            var assets = payload.Assets!.ToDictionary(asset => asset.Id!, StringComparer.Ordinal);
            foreach (var item in prepared)
            {
                var link = staged[item.Test.SourceTestId!];
                if (link.PublishedVersionId is not null) continue;
                if (!tests.TryGetValue(item.Slug, out var test))
                {
                    test = new() { Id = Guid.NewGuid(), Slug = item.Slug, Title = item.Test.Title!, Exam = item.Test.Exam!,
                        Part = item.Part, Skill = item.CatalogSkill, Track = item.Test.Track };
                    tests[item.Slug] = test;
                    db.PracticeTests.Add(test);
                }
                var version = test.Versions.SingleOrDefault(x => x.EtlContentHash == item.Hash);
                if (version is null)
                {
                    var number = test.Versions.Select(x => x.Number).DefaultIfEmpty().Max() + 1;
                    version = Materialize(item, assets, test.Id, number, now, db);
                    db.PracticeTestVersions.Add(version);
                    VocabularyIndex.IndexPublishedVersion(db, version);
                }
                link.PublishedVersionId = version.Id;
            }
        }

        if (job.Status != "published")
        {
            job.Status = "published";
            job.PublishedBy = admin;
            await db.SaveChangesAsync(ct);
        }
        return Results.Ok(new { tests = Describe(prepared, tests, staged, published: true) });
    }

    public static async Task<EtlPublicationItem[]> Preview(EtlDraftV2 payload, EtlStagingSource source,
        EtlStagedTest[] staged, bool published, CatalogDbContext db, CancellationToken ct)
    {
        var prepared = Prepare(payload, source);
        var tests = await LoadTests(prepared, db, ct, noTracking: true);
        return Describe(prepared, tests, staged.ToDictionary(x => x.SourceTestId), published);
    }

    private static EtlPreparedTest[] Prepare(EtlDraftV2 payload, EtlStagingSource source)
    {
        var assets = payload.Assets!.ToDictionary(x => x.Id!, StringComparer.Ordinal);
        return payload.Tests!.Select(test =>
        {
            var ids = test.Sections!.SelectMany(x => x.Groups!)
                .SelectMany(x => new[] { x.Listening?.AudioId, x.Listening?.ImageId, x.ReadingImageId }).Append(test.FullListeningAudioId).OfType<string>()
                .Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal).ToArray();
            return new EtlPreparedTest(test,
                $"etl-v2-{source.SourceNamespace}-{Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(test.SourceTestId!)))}",
                EtlDraftV2Rules.TestHash(test, ids.Select(id => assets[id])),
                test.Sections!.Length == 1 ? test.Sections[0].Number : 0,
                test.Exam == "ielts" && test.Skill == "listening" ? "listening" : null);
        }).ToArray();
    }

    private static Task<Dictionary<string, PracticeTest>> LoadTests(EtlPreparedTest[] items, CatalogDbContext db,
        CancellationToken ct, bool noTracking = false)
    {
        var slugs = items.Select(x => x.Slug).ToArray();
        var query = db.PracticeTests.Where(x => slugs.Contains(x.Slug)).Include(x => x.Versions).AsQueryable();
        return (noTracking ? query.AsNoTracking() : query).ToDictionaryAsync(x => x.Slug, ct);
    }

    private static EtlPublicationItem[] Describe(EtlPreparedTest[] items, Dictionary<string, PracticeTest> tests,
        Dictionary<string, EtlStagedTest> staged, bool published) =>
        items.Select(item =>
        {
            var id = item.Test.SourceTestId!;
            var linked = staged.GetValueOrDefault(id)?.PublishedVersionId;
            var test = tests.GetValueOrDefault(item.Slug);
            var version = test?.Versions.FirstOrDefault(x => linked is not null ? x.Id == linked : x.EtlContentHash == item.Hash);
            return new EtlPublicationItem(id, item.Test.Title!, linked is not null && published ? "published" :
                version is not null ? "duplicate" : test is null ? "new" : "update", test?.Id, version?.Id,
                version?.Number, item.Test.Exam!, item.Test.Skill!, item.Test.Track, item.Part);
        }).ToArray();

    private static PracticeTestVersion Materialize(EtlPreparedTest item, Dictionary<string, EtlAssetV2> assets,
        Guid testId, int number, DateTimeOffset now, CatalogDbContext db)
    {
        var version = new PracticeTestVersion
        {
            Id = Guid.NewGuid(), PracticeTestId = testId, Number = number, PublishedAt = now,
            SuggestedMinutes = item.Test.SuggestedMinutes, PublishedTitle = item.Test.Title, EtlContentHash = item.Hash,
            FullListeningClipId = item.Test.FullListeningAudioId is null ? null : Guid.NewGuid(),
        };
        if (version.FullListeningClipId is { } fullId && item.Test.FullListeningAudioId is { } fullAudio)
        {
            var full = new PracticeListeningClip { Id = fullId, PracticeTestVersionId = version.Id,
                Title = "Listening toàn bài · Part 1–4", Transcript = [] };
            version.ListeningClips.Add(full);
            AddMedia(db, full, "audio", assets[fullAudio]);
        }
        foreach (var section in item.Test.Sections!)
        foreach (var group in section.Groups!)
        {
            PracticePassage? passage = null;
            if (group.Passage is { } documents)
            {
                passage = new() { Id = Guid.NewGuid(), PracticeTestVersionId = version.Id, Title = group.Title!, Documents = documents,
                    TableLayout = ReadingTableLayout.Write(group.Tables) };
                version.Passages.Add(passage);
            }
            PracticeListeningClip? clip = null;
            if (group.Listening is { } listening)
            {
                clip = new() { Id = Guid.NewGuid(), PracticeTestVersionId = version.Id, Title = group.Title!,
                    HasImage = listening.ImageId is not null, Transcript = listening.Transcript! };
                version.ListeningClips.Add(clip);
                AddMedia(db, clip, "audio", assets[listening.AudioId!]);
                if (listening.ImageId is { } image) AddMedia(db, clip, "image", assets[image]);
            }
            else if (group.ReadingImageId is { } diagram)
            {
                clip = new() { Id = Guid.NewGuid(), PracticeTestVersionId = version.Id, Title = group.Title!,
                    HasImage = true, Transcript = [] };
                version.ListeningClips.Add(clip);
                AddMedia(db, clip, "image", assets[diagram]);
            }
            foreach (var question in group.Questions!)
                version.Questions.Add(new()
                {
                    Id = Guid.NewGuid(), PracticeTestVersionId = version.Id, Position = version.Questions.Count + 1,
                    Part = section.Number, Prompt = question.Prompt!, Explanation = question.Explanation!,
                    QuestionType = question.Type, MaxWords = question.MaxWords, AcceptedAnswers = question.AcceptedAnswers,
                    SourceGroup = question.SourceGroup ?? question.MatchingGroup,
                    SourceDirections = question.SourceDirections ?? question.MatchingDirections,
                    CorrectLabel = question.CorrectIndex is { } correct ? Label(correct) : null,
                    Options = question.Options?.Select((text, index) => new PracticeOption { Label = Label(index), Text = text }).ToList() ?? [],
                    PassageId = passage?.Id, ListeningClipId = clip?.Id,
                });
        }
        return version;
    }

    private static void AddMedia(CatalogDbContext db, PracticeListeningClip clip, string kind, EtlAssetV2 asset) =>
        db.Add(new EtlPublishedMedia(clip.PracticeTestVersionId, clip.Id, kind, asset.ObjectKey!, asset.Sha256!, asset.Size));

    private static string Label(int index) => ((char)('A' + index)).ToString();
}
