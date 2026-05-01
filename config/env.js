import dotenv from 'dotenv'

dotenv.config()

const required = [
  'MONGODB_URI',
  'CLIENT_ID',
  'CLIENT_SECRET',
  'REDIRECT_URI',
  'OAUTH_AUTHORIZE_URL',
  'OAUTH_TOKEN_URL',
  'QBO_BASE_URL',
]

// Warn (don't crash) on missing values so the app still boots in dev,
// but OAuth/sync routes will throw a clear error if used without config.
const missing = required.filter((key) => !process.env[key])
if (missing.length) {
  console.warn(
    `[env] Missing required environment variables: ${missing.join(', ')}.\n` +
      'Copy .env.example to .env and fill in QuickBooks credentials.',
  )
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  quickbooks: {
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    redirectUri: process.env.REDIRECT_URI,
    authorizeUrl: process.env.OAUTH_AUTHORIZE_URL,
    tokenUrl: process.env.OAUTH_TOKEN_URL,
    baseUrl: process.env.QBO_BASE_URL,
    minorVersion: process.env.QBO_MINOR_VERSION || '70',
    scopes: process.env.OAUTH_SCOPES || 'com.intuit.quickbooks.accounting',
    state: process.env.OAUTH_STATE || 'quickbooks_mern_demo_state',
  },
}
