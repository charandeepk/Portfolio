using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Portfolio.Api;

namespace Portfolio.Api.Tests;

/// <summary>Each test gets its own server and its own empty database.</summary>
public sealed class ApiTests : IDisposable
{
    const string Password = "correct horse battery";
    static readonly string Server = Environment.GetEnvironmentVariable("TEST_DATABASE") ?? "Host=localhost;Username=postgres;Password=postgres";
    readonly string database = "portfolio_test_" + Guid.NewGuid().ToString("N");
    readonly WebApplicationFactory<Program> server;
    readonly GitHubStub github = new();

    public ApiTests() => server = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
        .UseSetting("DATABASE_URL", $"{Server};Database={database}")
        .UseSetting("Owner:PasswordHash", new PasswordHasher<string>().HashPassword("owner", Password))
        .ConfigureServices(s => s.AddHttpClient<GitHubImport>().ConfigurePrimaryHttpMessageHandler(() => github)));

    public void Dispose()
    {
        server.Dispose();
        Npgsql.NpgsqlConnection.ClearAllPools();
        using var c = new Npgsql.NpgsqlConnection($"{Server};Database=postgres");
        c.Open();
        using var drop = new Npgsql.NpgsqlCommand($"DROP DATABASE IF EXISTS {database} WITH (FORCE)", c);
        drop.ExecuteNonQuery();
    }

    HttpClient Visitor() => server.CreateClient(new() { BaseAddress = new("https://localhost") });
    async Task<HttpClient> Owner()
    {
        var c = Visitor();
        (await c.PostAsJsonAsync("/api/session", new { password = Password })).EnsureSuccessStatusCode();
        return c;
    }
    static object Valid(string name = "Queue", bool published = true) =>
        new { name, summary = "A job queue.", stack = new[] { "C#" }, period = "2026", repoUrl = "https://github.com/a/b", published };
    static Task<List<Project>?> List(HttpClient c) => c.GetFromJsonAsync<List<Project>>("/api/projects");

    [Fact]
    public async Task A_new_database_holds_the_resume_projects_in_order() =>
        Assert.Equal(["Financial fraud detection", "Early disease prediction"], (await List(Visitor()))!.Select(p => p.Name));

    [Fact]
    public async Task Visitors_cannot_change_anything()
    {
        var c = Visitor();
        var id = (await List(c))![0].Id;
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/projects", Valid())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PutAsJsonAsync($"/api/projects/{id}", Valid())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.DeleteAsync($"/api/projects/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PutAsJsonAsync("/api/projects/order", new[] { id })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync("/api/github?url=github.com/a/b")).StatusCode);
        Assert.Equal(2, (await List(c))!.Count);
    }

    [Fact]
    public async Task Owner_can_add_edit_reorder_and_delete()
    {
        var c = await Owner();
        var made = await (await c.PostAsJsonAsync("/api/projects", Valid())).Content.ReadFromJsonAsync<Project>();
        Assert.Equal("Queue", (await List(Visitor()))!.Last().Name);

        (await c.PutAsJsonAsync($"/api/projects/{made!.Id}", Valid("Job queue"))).EnsureSuccessStatusCode();
        var ids = (await List(c))!.Select(p => p.Id).Reverse().ToList();
        (await c.PutAsJsonAsync("/api/projects/order", ids)).EnsureSuccessStatusCode();
        Assert.Equal("Job queue", (await List(Visitor()))!.First().Name);

        (await c.DeleteAsync($"/api/projects/{made.Id}")).EnsureSuccessStatusCode();
        Assert.Equal(2, (await List(Visitor()))!.Count);
    }

    [Fact]
    public async Task Drafts_are_hidden_from_visitors()
    {
        var c = await Owner();
        (await c.PostAsJsonAsync("/api/projects", Valid("Secret", published: false))).EnsureSuccessStatusCode();
        Assert.Contains(await c.GetFromJsonAsync<List<Project>>("/api/owner/projects") ?? [], p => p.Name == "Secret");
        Assert.DoesNotContain(await List(Visitor()) ?? [], p => p.Name == "Secret");
        // The CDN stores this answer for everyone, so it can't differ for the owner.
        Assert.DoesNotContain(await List(c) ?? [], p => p.Name == "Secret");
        Assert.DoesNotContain(await Visitor().GetFromJsonAsync<List<Project>>("/api/projects/latest") ?? [], p => p.Name == "Secret");
        Assert.Equal(HttpStatusCode.Unauthorized, (await Visitor().GetAsync("/api/owner/projects")).StatusCode);
    }

    [Fact]
    public async Task Only_the_public_list_may_be_cached()
    {
        var c = await Owner();
        Assert.True((await c.GetAsync("/api/projects")).Headers.Contains("CDN-Cache-Control"));
        foreach (var path in new[] { "/api/session", "/api/owner/projects", "/api/projects/latest", "/api/resume/latest" })
        {
            var r = await c.GetAsync(path);
            Assert.False(r.Headers.Contains("CDN-Cache-Control"));
            Assert.True(r.Headers.CacheControl!.NoStore);
        }
    }

    static readonly byte[] Pdf = [.. "%PDF-1.7 one"u8], Webp = [.. "RIFF0000WEBPVP8 "u8];
    static Task<HttpResponseMessage> Upload(HttpClient c, byte[] pdf, byte[] image) => c.PutAsync("/api/resume", new MultipartFormDataContent
    {
        { new ByteArrayContent(pdf), "pdf", "cv.pdf" }, { new ByteArrayContent(image), "image", "cv.webp" },
    });
    static async Task<ResumeStatus> Status(HttpClient c, string path = "/api/resume/latest") => (await c.GetFromJsonAsync<ResumeStatus>(path))!;

    [Fact]
    public async Task Owner_can_upload_replace_and_remove_the_resume()
    {
        var (owner, visitor) = (await Owner(), Visitor());
        Assert.Equal("original", (await Status(visitor)).State);

        (await Upload(owner, Pdf, Webp)).EnsureSuccessStatusCode();
        var first = await Status(visitor);
        Assert.Equal("uploaded", first.State);
        var file = await visitor.GetAsync($"/api/resume/{first.Version}/pdf");
        Assert.Equal("application/pdf", file.Content.Headers.ContentType!.MediaType);
        Assert.Equal(Pdf, await file.Content.ReadAsByteArrayAsync());
        Assert.Equal("image/webp", (await visitor.GetAsync($"/api/resume/{first.Version}/image")).Content.Headers.ContentType!.MediaType);

        byte[] newer = [.. "%PDF-1.7 two"u8];
        (await Upload(owner, newer, Webp)).EnsureSuccessStatusCode();
        Assert.NotEqual(first.Version, (await Status(visitor)).Version);
        Assert.Equal(newer, await visitor.GetByteArrayAsync($"/api/resume/{first.Version}/pdf"));

        (await owner.DeleteAsync("/api/resume")).EnsureSuccessStatusCode();
        Assert.Equal("removed", (await Status(visitor, "/api/resume")).State);
        foreach (var part in new[] { "pdf", "image" })
        {
            var gone = await visitor.GetAsync($"/api/resume/{first.Version}/{part}");
            Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
            Assert.False(gone.Headers.Contains("CDN-Cache-Control"));
        }
        (await Upload(owner, Pdf, Webp)).EnsureSuccessStatusCode();
        Assert.Equal("uploaded", (await Status(visitor)).State);
    }

    [Fact]
    public async Task Visitors_cannot_change_the_resume()
    {
        var c = Visitor();
        Assert.Equal(HttpStatusCode.Unauthorized, (await Upload(c, Pdf, Webp)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.DeleteAsync("/api/resume")).StatusCode);
        Assert.Equal("original", (await Status(c)).State);
    }

    [Fact]
    public async Task Files_that_are_not_a_resume_are_refused()
    {
        var c = await Owner();
        Assert.Equal(HttpStatusCode.BadRequest, (await Upload(c, [.. "<html>"u8], Webp)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Upload(c, Pdf, [.. "<svg>"u8])).StatusCode);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await Upload(c, [.. Pdf, .. new byte[Resume.MaxBytes]], Webp)).StatusCode);
        Assert.Equal("original", (await Status(c)).State);
    }

    [Fact]
    public void Database_links_are_converted()
    {
        var c = new Npgsql.NpgsqlConnectionStringBuilder(PortfolioDb.ConnectionString("postgresql://me:p%40ss@db.example.com/site?sslmode=require&channel_binding=require"));
        Assert.Equal(("db.example.com", 5432, "me", "p@ss", "site", Npgsql.SslMode.VerifyFull), (c.Host, c.Port, c.Username, c.Password, c.Database, c.SslMode));
    }

    [Theory]
    [InlineData("", "ok", "https://a.com", "name")]
    [InlineData("ok", " ", "https://a.com", "summary")]
    [InlineData("ok", "ok", "javascript:alert(1)", "repoUrl")]
    [InlineData("ok", "ok", "http://a.com", "repoUrl")]
    public async Task Bad_input_is_refused_with_the_field_named(string name, string summary, string repoUrl, string field)
    {
        var r = await (await Owner()).PostAsJsonAsync("/api/projects", new { name, summary, repoUrl });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.True((await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors").TryGetProperty(field, out _));
    }

    [Fact]
    public async Task A_stale_order_is_refused() =>
        Assert.Equal(HttpStatusCode.Conflict, (await (await Owner()).PutAsJsonAsync("/api/projects/order", new[] { Guid.NewGuid() })).StatusCode);

    [Fact]
    public async Task Wrong_passwords_fail_and_are_limited()
    {
        var c = Visitor();
        for (var i = 0; i < 5; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/session", new { password = "nope" })).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await c.PostAsJsonAsync("/api/session", new { password = Password })).StatusCode);
    }

    [Fact]
    public async Task Signing_out_ends_access()
    {
        var c = await Owner();
        await c.DeleteAsync("/api/session");
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsJsonAsync("/api/projects", Valid())).StatusCode);
    }

    [Fact]
    public async Task Import_reads_the_repository()
    {
        github.Json = """{"name":"task-board","description":"Kanban","language":"C#","topics":["angular","c#"],"created_at":"2026-02-01T00:00:00Z","homepage":""}""";
        var repo = await (await Owner()).GetFromJsonAsync<ImportedRepo>("/api/github?url=" + Uri.EscapeDataString("https://github.com/me/task-board"));
        Assert.Equal("https://api.github.com/repos/me/task-board", github.Asked);
        Assert.Equal("Task board", repo!.Name);
        Assert.Equal(["C#", "angular"], repo.Stack);
        Assert.Equal("2026", repo.Period);
        Assert.Null(repo.LiveUrl);
    }

    [Theory]
    [InlineData("https://github.com/me/app", "me/app")]
    [InlineData("github.com/me/my.app.git", "me/my.app")]
    [InlineData("https://github.com/me/app/tree/main", "me/app")]
    [InlineData("https://github.com/me", null)]
    [InlineData("https://github.com/me/..", null)]
    [InlineData("https://evil.com/github.com/me/app", null)]
    public void Repository_links_are_parsed_strictly(string url, string? expected) =>
        Assert.Equal(expected, GitHubImport.Parse(url) is var (o, n) ? $"{o}/{n}" : null);

    [Fact]
    public async Task Unknown_api_routes_are_404_not_the_page() =>
        Assert.Equal(HttpStatusCode.NotFound, (await Visitor().GetAsync("/api/nope")).StatusCode);

    sealed class GitHubStub : HttpMessageHandler
    {
        public string Json = "{}";
        public string? Asked;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken stop)
        {
            Asked = r.RequestUri!.ToString();
            return Task.FromResult(new HttpResponseMessage { Content = new StringContent(Json) });
        }
    }
}
