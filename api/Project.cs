using System.ComponentModel.DataAnnotations;

namespace Portfolio.Api;

public class Project
{
    public Guid Id { get; set; } = Guid.NewGuid();
    [MaxLength(80)] public string Name { get; set; } = "";
    [MaxLength(400)] public string Summary { get; set; } = "";
    public List<string> Stack { get; set; } = [];
    [MaxLength(40)] public string Period { get; set; } = "";
    [MaxLength(300)] public string? RepoUrl { get; set; }
    [MaxLength(300)] public string? LiveUrl { get; set; }

    /// <summary>The card's drawing: "auto", "smote" or "shap". A live link replaces it with a preview, unless this is "drawing".</summary>
    [MaxLength(20)] public string Visual { get; set; } = "auto";

    /// <summary>Drafts are returned to the signed-in owner only.</summary>
    public bool Published { get; set; } = true;
    public int SortOrder { get; set; }
}

public record ProjectInput(
    string? Name, string? Summary, List<string>? Stack, string? Period,
    string? RepoUrl, string? LiveUrl, string? Visual, bool Published = true)
{
    static readonly string[] Visuals = ["auto", "drawing", "smote", "shap"];

    public Dictionary<string, string[]> Validate()
    {
        var errors = new Dictionary<string, string[]>();
        void Check(bool bad, string field, string message) { if (bad) errors[field] = [message]; }

        Check(string.IsNullOrWhiteSpace(Name), "name", "Give the project a name.");
        Check(Name?.Trim().Length > 80, "name", "Keep the name under 80 characters.");
        Check(string.IsNullOrWhiteSpace(Summary), "summary", "Say what the project does.");
        Check(Summary?.Trim().Length > 400, "summary", "Keep the summary under 400 characters.");
        Check(Period?.Trim().Length > 40, "period", "Keep the dates under 40 characters.");
        Check(Stack?.Count > 10 || Stack?.Any(s => s is null || s.Trim().Length is 0 or > 30) == true,
            "stack", "Use up to 10 technologies of 30 characters each.");
        Check(!IsHttps(RepoUrl), "repoUrl", "Use a full https:// link.");
        Check(!IsHttps(LiveUrl), "liveUrl", "Use a full https:// link.");
        Check(Visual is not null && !Visuals.Contains(Visual), "visual", "Unknown drawing.");
        return errors;
    }

    public void CopyTo(Project p)
    {
        p.Name = Name!.Trim();
        p.Summary = Summary!.Trim();
        p.Stack = (Stack ?? []).Select(s => s.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        p.Period = Period?.Trim() ?? "";
        p.RepoUrl = Blank(RepoUrl);
        p.LiveUrl = Blank(LiveUrl);
        p.Visual = Visual ?? "auto";
        p.Published = Published;
    }

    static string? Blank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    // Only https links are stored, so a javascript: URL can never reach a visitor.
    static bool IsHttps(string? s) => string.IsNullOrWhiteSpace(s) ||
        s.Trim().Length <= 300 && Uri.TryCreate(s.Trim(), UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps;
}
