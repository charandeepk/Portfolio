using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Portfolio.Api;

public class PortfolioDb(DbContextOptions<PortfolioDb> options) : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<Project> Projects => Set<Project>();

    /// <summary>Holds at most one row. See <see cref="Resume"/>.</summary>
    public DbSet<Resume> Resumes => Set<Resume>();

    /// <summary>The keys that protect the sign-in cookie. Free hosts wipe their disk, so they live here.</summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    /// <summary>Accepts the postgresql:// link that database hosts give out, as well as Npgsql's own format.</summary>
    public static string ConnectionString(string value)
    {
        if (!value.StartsWith("postgres://") && !value.StartsWith("postgresql://")) return value;
        var link = new Uri(value);
        var login = link.UserInfo.Split(':', 2);
        var local = link.IsLoopback;
        return new NpgsqlConnectionStringBuilder
        {
            Host = link.Host,
            Port = link.Port > 0 ? link.Port : 5432,
            Database = Uri.UnescapeDataString(link.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(login[0]),
            Password = login.Length > 1 ? Uri.UnescapeDataString(login[1]) : null,
            SslMode = local ? SslMode.Prefer : SslMode.VerifyFull, // hosted databases must prove who they are
        }.ConnectionString;
    }

    protected override void OnModelCreating(ModelBuilder model) =>
        model.Entity<Project>().HasIndex(p => p.SortOrder);

    /// <summary>Applies migrations, and fills a brand-new database with the projects from the resume.</summary>
    public async Task PrepareAsync()
    {
        var isNew = !(await Database.GetAppliedMigrationsAsync()).Any();
        await Database.MigrateAsync();
        if (!isNew) return;

        Projects.AddRange(
            new Project
            {
                Name = "Financial fraud detection",
                Summary = "A supervised model that flags fraudulent transactions in a heavily imbalanced dataset. SMOTE balances the classes, XGBoost and Logistic Regression do the scoring, and SHAP explains each decision. Served through Streamlit in Docker.",
                Stack = ["Python", "XGBoost", "SMOTE", "SHAP", "Streamlit", "Docker"],
                Period = "Mar – Apr 2025", Visual = "smote", SortOrder = 0,
            },
            new Project
            {
                Name = "Early disease prediction",
                Summary = "Random Forest and Logistic Regression models for early prediction of heart disease and diabetes, built during an internship at Prinston Smart Technologies. An interactive app shows which factors drove each result.",
                Stack = ["Python", "Scikit-learn", "Pandas", "SHAP", "Streamlit", "Docker"],
                Period = "Feb – May 2025", Visual = "shap", SortOrder = 1,
            });
        await SaveChangesAsync();
    }
}
