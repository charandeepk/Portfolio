using Microsoft.EntityFrameworkCore;

namespace Portfolio.Api;

public class PortfolioDb(DbContextOptions<PortfolioDb> options) : DbContext(options)
{
    public DbSet<Project> Projects => Set<Project>();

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
