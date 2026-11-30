import {
  getCompaniesByCategory,
  getCompaniesByDomains,
} from "./company.service.js";

export async function getCompaniesForProfile(profile = {}) {
  const preferredDomains =
    profile.careerProfile?.preferredCompanyDomains ?? [];
  if (preferredDomains.length) {
    return getCompaniesByDomains(preferredDomains);
  }

  const categories =
    profile.preferredCompanyCategories ??
    profile.careerProfile?.preferredCompanyCategories ??
    [];

  return getCompaniesByCategory(categories);
}
