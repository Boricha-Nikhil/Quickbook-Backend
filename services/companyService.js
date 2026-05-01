import { QuickbooksToken } from '../models/QuickbooksToken.js';
import { createQuickbooksClient } from './quickbooksClient.js';

/**
 * Fetches CompanyInfo from QBO for the given realmId.
 *
 *   GET /v3/company/{realmId}/companyinfo/{realmId}
 *
 * Used right after OAuth callback to populate a friendly company name for the
 * dashboard header. Errors are intentionally allowed to bubble — the caller
 * decides whether a failure should block the login flow.
 */
export const fetchCompanyInfo = async (companyId) => {
  const { client, companyId: realmId } = await createQuickbooksClient(companyId);
  const { data } = await client.get(`/companyinfo/${realmId}`);
  const info = data?.CompanyInfo || {};

  return {
    companyId: realmId,
    companyName: info.CompanyName || info.LegalName || '',
    legalName: info.LegalName || '',
    country: info.Country || '',
    email: info.Email?.Address || '',
  };
};

/**
 * Best-effort upsert of the company name on the token document.
 * Swallows errors so a transient QBO outage can't break the OAuth callback.
 */
export const persistCompanyName = async (companyId) => {
  try {
    const info = await fetchCompanyInfo(companyId);
    if (info.companyName) {
      await QuickbooksToken.updateOne(
        { companyId: info.companyId },
        { $set: { companyName: info.companyName } }
      );
    }
    return info;
  } catch (err) {
    console.warn(
      `[companyService] Could not fetch company info for ${companyId}: ${err.message}`
    );
    return null;
  }
};
