import axios from 'axios';
import { env } from '../config/env.js';
import { QuickbooksToken } from '../models/QuickbooksToken.js';
import { ApiError } from '../utils/ApiError.js';

const REFRESH_SKEW_MS = 60 * 1000; // refresh 60s before actual expiry

const buildBasicAuthHeader = () => {
  const { clientId, clientSecret } = env.quickbooks;
  if (!clientId || !clientSecret) {
    throw new ApiError(500, 'QuickBooks CLIENT_ID / CLIENT_SECRET not configured.');
  }
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  return `Basic ${credentials}`;
};

/**
 * Exchange the auth code returned in the OAuth callback for an access /
 * refresh token pair, then upsert the credentials in MongoDB.
 */
export const exchangeCodeForTokens = async ({ code, realmId }) => {
  const { tokenUrl, redirectUri } = env.quickbooks;

  const params = new URLSearchParams();
  params.append('grant_type', 'authorization_code');
  params.append('code', code);
  params.append('redirect_uri', redirectUri);

  const { data } = await axios.post(tokenUrl, params, {
    headers: {
      Authorization: buildBasicAuthHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
  });

  return persistTokens({ data, realmId });
};

/**
 * Use a stored refresh_token to mint a new access_token (and new refresh_token).
 * QuickBooks rotates refresh tokens periodically, so we always persist whatever
 * the response contains.
 */
export const refreshAccessToken = async (tokenDoc) => {
  const { tokenUrl } = env.quickbooks;

  const params = new URLSearchParams();
  params.append('grant_type', 'refresh_token');
  params.append('refresh_token', tokenDoc.refreshToken);

  try {
    const { data } = await axios.post(tokenUrl, params, {
      headers: {
        Authorization: buildBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
    });

    return persistTokens({ data, realmId: tokenDoc.companyId });
  } catch (err) {
    const status = err.response?.status || 500;
    throw new ApiError(
      status,
      'Failed to refresh QuickBooks access token. Reconnect the company.',
      err.response?.data
    );
  }
};

const persistTokens = async ({ data, realmId }) => {
  const now = Date.now();
  const expiresIn = new Date(now + Number(data.expires_in ?? 3600) * 1000);
  const refreshTokenExpiresIn = data.x_refresh_token_expires_in
    ? new Date(now + Number(data.x_refresh_token_expires_in) * 1000)
    : undefined;

  const update = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    companyId: realmId,
    expiresIn,
    tokenType: data.token_type || 'bearer',
  };
  if (refreshTokenExpiresIn) update.refreshTokenExpiresIn = refreshTokenExpiresIn;

  return QuickbooksToken.findOneAndUpdate({ companyId: realmId }, update, {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  });
};

/**
 * Returns a token document guaranteed to have a non-expired access token.
 * If a companyId is omitted, the most recently connected company is used.
 */
export const getValidToken = async (companyId) => {
  const filter = companyId ? { companyId } : {};
  const tokenDoc = await QuickbooksToken.findOne(filter).sort({ updatedAt: -1 });

  if (!tokenDoc) {
    throw new ApiError(401, 'No QuickBooks connection found. Please connect first.');
  }

  const expiryMs = tokenDoc.expiresIn?.getTime() ?? 0;
  if (expiryMs - REFRESH_SKEW_MS > Date.now()) return tokenDoc;

  return refreshAccessToken(tokenDoc);
};
