import { env } from '../config/env.js';
import { QuickbooksToken } from '../models/QuickbooksToken.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { exchangeCodeForTokens } from '../services/tokenService.js';
import { persistCompanyName } from '../services/companyService.js';

/**
 * GET /api/auth/connect
 * Builds the Intuit authorize URL and 302-redirects the browser to it.
 * (The frontend just needs to point a link/button at this endpoint.)
 */
export const connect = asyncHandler(async (req, res) => {
  const { clientId, redirectUri, authorizeUrl, scopes, state } = env.quickbooks;

  if (!clientId || !redirectUri) {
    throw new ApiError(500, 'QuickBooks OAuth is not configured on the server.');
  }

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: scopes,
    redirect_uri: redirectUri,
    state,
  });

  res.redirect(`${authorizeUrl}?${params.toString()}`);
});

/**
 * GET /api/auth/callback
 * Intuit redirects here with ?code=...&state=...&realmId=...
 * We exchange the code for tokens, persist them, then bounce the user back
 * to the frontend dashboard with a connected=1 flag.
 */
export const callback = asyncHandler(async (req, res) => {
  const { code, state, realmId, error, error_description: errorDescription } = req.query;

  if (error) {
    return res.redirect(
      `${env.frontendUrl}/?connected=0&error=${encodeURIComponent(errorDescription || error)}`
    );
  }

  if (!code || !realmId) {
    throw new ApiError(400, 'Missing code or realmId in OAuth callback.');
  }
  if (state && env.quickbooks.state && state !== env.quickbooks.state) {
    throw new ApiError(400, 'Invalid OAuth state parameter.');
  }

  await exchangeCodeForTokens({ code, realmId });

  // Best-effort fetch of the friendly company name for the dashboard header.
  // Failures here are swallowed inside persistCompanyName — we never block
  // the redirect because of a CompanyInfo hiccup.
  await persistCompanyName(realmId);

  res.redirect(`${env.frontendUrl}/dashboard?connected=1&companyId=${realmId}`);
});

/**
 * GET /api/auth/status
 * Lightweight endpoint the frontend can poll to know whether a company is
 * already connected.
 */
export const status = asyncHandler(async (req, res) => {
  const tokenDoc = await QuickbooksToken.findOne().sort({ updatedAt: -1 });

  res.json({
    success: true,
    connected: Boolean(tokenDoc),
    companyId: tokenDoc?.companyId || null,
    companyName: tokenDoc?.companyName || null,
    expiresAt: tokenDoc?.expiresIn || null,
  });
});

/**
 * POST /api/auth/disconnect
 * Removes all stored tokens. (We do not call Intuit's revoke endpoint here
 * to keep the demo simple, but the doc would be deleted in a real app too.)
 */
export const disconnect = asyncHandler(async (req, res) => {
  await QuickbooksToken.deleteMany({});
  res.json({ success: true, message: 'Disconnected from QuickBooks.' });
});
