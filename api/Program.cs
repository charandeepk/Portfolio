using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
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
var dataDir = Path.GetFullPath(builder.Configuration["Data:Directory"] ?? "data", builder.Environment.ContentRootPath);
Directory.CreateDirectory(dataDir);

services.AddDbContext<PortfolioDb>(o => o.UseSqlite($"Data Source={Path.Combine(dataDir, "portfolio.db")}"));
services.AddProblemDetails();
services.AddHealthChecks();
services.AddResponseCompression(o => o.EnableForHttps = true);
// Keys live beside the database, so a restart doesn't sign the owner out.
services.AddDataProtection().SetApplicationName("portfolio").PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(dataDir, "keys")));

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
app.Use((context, next) =>
{
    var h = context.Response.Headers;
    h.ContentSecurityPolicy = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
    h.XContentTypeOptions = "nosniff";
    h["Referrer-Policy"] = "strict-origin-when-cross-origin";
    return next();
});
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    // Vite puts a content hash in every name under /assets, so those can be cached for good.
    OnPrepareResponse = c => c.Context.Response.Headers.CacheControl =
        c.Context.Request.Path.StartsWithSegments("/assets") ? "public,max-age=31536000,immutable" : "no-cache",
});
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/health");
var api = app.MapGroup("/api");
api.AddEndpointFilter(async (c, next) => { c.HttpContext.Response.Headers.CacheControl = "no-store"; return await next(c); });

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

api.MapGet("/projects", async (PortfolioDb db, ClaimsPrincipal user) =>
{
    var owner = user.Identity?.IsAuthenticated == true;
    return await db.Projects.AsNoTracking().Where(p => p.Published || owner).OrderBy(p => p.SortOrder).ToListAsync();
});

var owned = api.MapGroup("").RequireAuthorization();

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

owned.MapGet("/github", (string? url, GitHubImport github, CancellationToken stop) => github.ImportAsync(url, stop));

api.MapFallback(() => Results.NotFound());
app.MapFallbackToFile("index.html");
await app.RunAsync();
return 0;

record SignIn(string? Password);
public partial class Program;
