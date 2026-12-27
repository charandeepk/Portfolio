using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Portfolio.Api;

public record ImportedRepo(string Name, string Summary, List<string> Stack, string Period, string RepoUrl, string? LiveUrl);

/// <summary>Reads a public repository's details, so the owner can add a project from its link alone.</summary>
public partial class GitHubImport(HttpClient http)
{
    // The owner and name are matched strictly, so the request can only ever go to api.github.com/repos/….
    [GeneratedRegex(@"^(?:https?://)?(?:www\.)?github\.com/([A-Za-z0-9-]{1,39})/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:[/?#].*)?$")]
    private static partial Regex RepoLink();

    public static (string Owner, string Name)? Parse(string? url)
    {
        var m = RepoLink().Match(url?.Trim() ?? "");
        return m.Success && m.Groups[2].Value is not ("." or "..") ? (m.Groups[1].Value, m.Groups[2].Value) : null;
    }

    public async Task<IResult> ImportAsync(string? url, CancellationToken stop)
    {
        if (Parse(url) is not var (owner, name))
            return Results.Problem("That isn't a GitHub repository link.", statusCode: 400);
        try
        {
            using var response = await http.GetAsync($"repos/{owner}/{name}", stop);
            if (response.StatusCode == HttpStatusCode.NotFound)
                return Results.Problem("GitHub has no public repository at that link.", statusCode: 404);
            if (!response.IsSuccessStatusCode)
                return Results.Problem("GitHub didn't answer. Fill the details in by hand, or try again later.", statusCode: 502);

            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(stop));
            var repo = json.RootElement;
            string? Text(string key) => repo.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

            var stack = new List<string>();
            if (Text("language") is { } language) stack.Add(language);
            if (repo.TryGetProperty("topics", out var topics) && topics.ValueKind == JsonValueKind.Array)
                stack.AddRange(topics.EnumerateArray().Select(t => t.GetString()!).Where(t => t.Length <= 30));

            var summary = Text("description") ?? "";
            var live = Text("homepage");
            return Results.Ok(new ImportedRepo(
                Title(Text("name") ?? name),
                summary.Length > 400 ? summary[..400] : summary,
                stack.Distinct(StringComparer.OrdinalIgnoreCase).Take(8).ToList(),
                DateTime.TryParse(Text("created_at"), out var made) ? made.Year.ToString() : "",
                $"https://github.com/{owner}/{name}",
                live?.StartsWith("https://") == true ? live : null));
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException && !stop.IsCancellationRequested)
        {
            return Results.Problem("GitHub didn't answer. Fill the details in by hand, or try again later.", statusCode: 502);
        }
    }

    static string Title(string repo)
    {
        var words = repo.Replace('-', ' ').Replace('_', ' ').Trim();
        words = words.Length > 80 ? words[..80] : words;
        return words.Length == 0 ? repo : char.ToUpperInvariant(words[0]) + words[1..];
    }
}
