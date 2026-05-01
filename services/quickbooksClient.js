import axios from 'axios';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { getValidToken, refreshAccessToken } from './tokenService.js';

/**
 * Returns an axios instance preconfigured with:
 *  - QBO base URL + company realmId path
 *  - Bearer access token (auto-refreshed)
 *  - JSON Accept header + minorversion query param
 *  - 401 retry interceptor that forces a token refresh once.
 */
export const createQuickbooksClient = async (companyId) => {
  let tokenDoc = await getValidToken(companyId);

  const client = axios.create({
    baseURL: `${env.quickbooks.baseUrl}/v3/company/${tokenDoc.companyId}`,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    params: { minorversion: env.quickbooks.minorVersion },
  });

  client.interceptors.request.use((config) => {
    config.headers.Authorization = `Bearer ${tokenDoc.accessToken}`;
    return config;
  });

  // Single retry on 401 (Unauthorized) - token may have been revoked or expired
  // between the time we fetched it and the request hit Intuit.
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config || {};
      const status = error.response?.status;

      if (status === 401 && !original._retried) {
        original._retried = true;
        tokenDoc = await refreshAccessToken(tokenDoc);
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${tokenDoc.accessToken}`;
        return client.request(original);
      }

      const message =
        error.response?.data?.Fault?.Error?.[0]?.Message ||
        error.response?.data?.fault?.error?.[0]?.message ||
        error.message ||
        'QuickBooks API request failed';

      throw new ApiError(
        status || 500,
        message,
        error.response?.data || undefined
      );
    }
  );

  return { client, companyId: tokenDoc.companyId };
};
