using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api;

var hasher = new PasswordHasher<string>();

// dotnet run --no-launch-profile -- hash-password "your password"   prints the value for Owner__PasswordHash
if (args is ["hash-password", var plain])
{
    if (plain.Length < 12) { Console.Error.WriteLine("Use at least 12 characters."); return 1; }
    Console.WriteLine(hasher.HashPassword("owner", plain));
    return 0;
}

var builder = WebApplication.CreateBuilder(args);
if (builder.Configuration["Owner:PasswordHash"] is { Length: > 0 } configured && !Convert.TryFromBase64String(configured, new byte[configured.Length], out _))
    throw new InvalidOperationException("Owner:PasswordHash isn't a hash. Set it to the one line printed by: dotnet run --no-launch-profile -- hash-password \"your password\"");
var services = builder.Services;
if (builder.Configuration["PORT"] is { Length: > 0 } port) builder.WebHost.UseUrls($"http://0.0.0.0:{port}"); // set by hosts such as Render

services.AddDbContext<PortfolioDb>((provider, o) =>
{
    var database = provider.GetRequiredService<IConfiguration>()["DATABASE_URL"];
    if (string.IsNullOrEmpty(database)) throw new InvalidOperationException("Set DATABASE_URL to a PostgreSQL connection link.");
    o.UseNpgsql(PortfolioDb.ConnectionString(database), n => n.EnableRetryOnFailure()); // a sleeping database can refuse the first try
});
services.AddProblemDetails();
services.AddHealthChecks();
services.AddResponseCompression(o => o.EnableForHttps = true);
services.AddDataProtection().SetApplicationName("portfolio").PersistKeysToDbContext<PortfolioDb>();

services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
{
    o.Cookie.Name = "portfolio-owner";
    o.Cookie.HttpOnly = true;
    o.Cookie.SameSite = SameSiteMode.Strict; // other sites can't make changes with the owner's cookie
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    o.ExpireTimeSpan = TimeSpan.FromDays(7);
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
});
services.AddAuthorization();

services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("sign-in", c => RateLimitPartition.GetFixedWindowLimiter(
        c.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
});

services.AddHttpClient<GitHubImport>(c =>
{
    c.BaseAddress = new Uri("https://api.github.com/");
    c.Timeout = TimeSpan.FromSeconds(8);
    c.DefaultRequestHeaders.UserAgent.ParseAdd("portfolio-site");
    c.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
});

var app = builder.Build();
using (var scope = app.Services.CreateScope())
    await scope.ServiceProvider.GetRequiredService<PortfolioDb>().PrepareAsync();

app.UseExceptionHandler();
if (!app.Environment.IsDevelopment()) app.UseHsts();
app.UseResponseCompression();
app.Use((context, next) => { context.Response.Headers.XContentTypeOptions = "nosniff"; return next(); });
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/health");
var api = app.MapGroup("/api");
api.AddEndpointFilter((c, next) => { c.HttpContext.Response.Headers.CacheControl = "no-store"; return next(c); });

api.MapGet("/session", (ClaimsPrincipal user, IConfiguration config) => new
{
    owner = user.Identity?.IsAuthenticated == true,
    canSignIn = !string.IsNullOrEmpty(config["Owner:PasswordHash"]),
});

api.MapPost("/session", async (SignIn input, HttpContext context, IConfiguration config) =>
{
    var hash = config["Owner:PasswordHash"];
    if (string.IsNullOrEmpty(hash))
        return Results.Problem("Owner sign-in isn't set up on this server.", statusCode: 503);
    if (string.IsNullOrEmpty(input.Password) || hasher.VerifyHashedPassword("owner", hash, input.Password) == PasswordVerificationResult.Failed)
        return Results.Problem("That password isn't right.", statusCode: 401);
    var identity = new ClaimsIdentity([new Claim(ClaimTypes.Name, "owner")], CookieAuthenticationDefaults.AuthenticationScheme);
    await context.SignInAsync(new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
    return Results.NoContent();
}).RequireRateLimiting("sign-in");

api.MapDelete("/session", async (HttpContext context) => { await context.SignOutAsync(); return Results.NoContent(); });

// The public list. The site's CDN keeps a copy and refreshes it in the background, so visitors
// see projects at once even while this server sleeps. It must never include drafts.
api.MapGet("/projects", async (PortfolioDb db, HttpContext context) =>
{
    context.Response.Headers["CDN-Cache-Control"] = "max-age=60, stale-while-revalidate=2592000";
    return await Published(db);
});

// The same list, never stored. The site asks for it after showing the CDN's copy, which can be out of date.
api.MapGet("/projects/latest", (PortfolioDb db) => Published(db));

static Task<List<Project>> Published(PortfolioDb db) =>
    db.Projects.AsNoTracking().Where(p => p.Published).OrderBy(p => p.SortOrder).ToListAsync();

// Which resume to show. Cached like the project list, with the same uncached twin.
api.MapGet("/resume", async (PortfolioDb db, HttpContext context) =>
{
    context.Response.Headers["CDN-Cache-Control"] = "max-age=60, stale-while-revalidate=2592000";
    return await CurrentResume(db);
});
api.MapGet("/resume/latest", (PortfolioDb db) => CurrentResume(db));

static async Task<ResumeStatus> CurrentResume(PortfolioDb db) =>
    await db.Resumes.Select(r => new ResumeStatus(r.Pdf == null ? "removed" : "uploaded", r.Version)).SingleOrDefaultAsync()
    ?? new ResumeStatus("original", null);

// The version only keeps caches apart. An old link gives the current file, so it can't bring back a replaced one.
api.MapGet("/resume/{version:guid}/pdf", async (PortfolioDb db, HttpContext context) =>
{
    if (await db.Resumes.Select(r => r.Pdf).SingleOrDefaultAsync() is not { } pdf) return Results.NotFound();
    context.Response.Headers["CDN-Cache-Control"] = "max-age=60, stale-while-revalidate=2592000";
    context.Response.Headers.ContentDisposition = "inline; filename=\"Charandeep-K-resume.pdf\"";
    return Results.Bytes(pdf, "application/pdf");
});
api.MapGet("/resume/{version:guid}/image", async (PortfolioDb db, HttpContext context) =>
{
    if (await db.Resumes.Select(r => r.Image).SingleOrDefaultAsync() is not { } image) return Results.NotFound();
    context.Response.Headers["CDN-Cache-Control"] = "max-age=60, stale-while-revalidate=2592000";
    return Results.Bytes(image, Resume.ImageType(image));
});

var owned = api.MapGroup("").RequireAuthorization();

owned.MapGet("/owner/projects", (PortfolioDb db) => db.Projects.AsNoTracking().OrderBy(p => p.SortOrder).ToListAsync());

owned.MapPost("/projects", async (ProjectInput input, PortfolioDb db) =>
{
    if (input.Validate() is { Count: > 0 } errors) return Results.ValidationProblem(errors);
    var project = new Project { SortOrder = (await db.Projects.MaxAsync(p => (int?)p.SortOrder) ?? -1) + 1 };
    input.CopyTo(project);
    db.Add(project);
    await db.SaveChangesAsync();
    return Results.Created($"/api/projects/{project.Id}", project);
});

owned.MapPut("/projects/{id:guid}", async (Guid id, ProjectInput input, PortfolioDb db) =>
{
    if (input.Validate() is { Count: > 0 } errors) return Results.ValidationProblem(errors);
    if (await db.Projects.FindAsync(id) is not { } project) return Results.NotFound();
    input.CopyTo(project);
    await db.SaveChangesAsync();
    return Results.Ok(project);
});

owned.MapDelete("/projects/{id:guid}", async (Guid id, PortfolioDb db) =>
    await db.Projects.Where(p => p.Id == id).ExecuteDeleteAsync() == 0 ? Results.NotFound() : Results.NoContent());

owned.MapPut("/projects/order", async (List<Guid> ids, PortfolioDb db) =>
{
    var projects = await db.Projects.ToListAsync();
    if (ids.Count != projects.Count || !projects.Select(p => p.Id).ToHashSet().SetEquals(ids))
        return Results.Problem("The list has changed since you opened it. Reload and try again.", statusCode: 409);
    foreach (var p in projects) p.SortOrder = ids.IndexOf(p.Id);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

owned.MapPut("/resume", async (IFormFile pdf, IFormFile image, PortfolioDb db) =>
{
    if (pdf.Length > Resume.MaxBytes || image.Length > Resume.MaxBytes)
        return Results.Problem("Use a PDF of 5 MB or less.", statusCode: 413);
    var (document, picture) = (await Read(pdf), await Read(image));
    if (Resume.Problem(document, picture) is { } problem) return Results.Problem(problem, statusCode: 400);
    return Results.Ok(await SaveResume(db, document, picture));
})
.DisableAntiforgery() // the sign-in cookie is SameSite=Strict, so other sites can't send this
.WithMetadata(new RequestSizeLimitAttribute(2 * Resume.MaxBytes + 64 * 1024));

owned.MapDelete("/resume", async (PortfolioDb db) => Results.Ok(await SaveResume(db, null, null)));

static async Task<byte[]> Read(IFormFile file)
{
    using var memory = new MemoryStream((int)file.Length);
    await file.CopyToAsync(memory);
    return memory.ToArray();
}

static async Task<ResumeStatus> SaveResume(PortfolioDb db, byte[]? pdf, byte[]? image)
{
    var resume = await db.Resumes.FindAsync(Resume.TheOnlyId) ?? db.Add(new Resume()).Entity;
    (resume.Version, resume.Pdf, resume.Image) = (Guid.NewGuid(), pdf, image);
    await db.SaveChangesAsync();
    return new(pdf is null ? "removed" : "uploaded", resume.Version);
}

owned.MapGet("/github", (string? url, GitHubImport github, CancellationToken stop) => github.ImportAsync(url, stop));

api.MapFallback(() => Results.NotFound());
await app.RunAsync();
return 0;

record SignIn(string? Password);
public partial class Program;
