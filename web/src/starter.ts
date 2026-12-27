import type { Project } from './store';

// Shown if the API is still waking up. Matches the projects a new database starts with, in api/PortfolioDb.cs.
export const starter: Project[] = [
  {
    id: 'fraud', name: 'Financial fraud detection', period: 'Mar – Apr 2025', visual: 'smote', published: true, repoUrl: null, liveUrl: null,
    summary: 'A supervised model that flags fraudulent transactions in a heavily imbalanced dataset. SMOTE balances the classes, XGBoost and Logistic Regression do the scoring, and SHAP explains each decision. Served through Streamlit in Docker.',
    stack: ['Python', 'XGBoost', 'SMOTE', 'SHAP', 'Streamlit', 'Docker'],
  },
  {
    id: 'disease', name: 'Early disease prediction', period: 'Feb – May 2025', visual: 'shap', published: true, repoUrl: null, liveUrl: null,
    summary: 'Random Forest and Logistic Regression models for early prediction of heart disease and diabetes, built during an internship at Prinston Smart Technologies. An interactive app shows which factors drove each result.',
    stack: ['Python', 'Scikit-learn', 'Pandas', 'SHAP', 'Streamlit', 'Docker'],
  },
];
