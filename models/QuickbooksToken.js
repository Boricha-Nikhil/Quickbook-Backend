import mongoose from 'mongoose'

const quickbooksTokenSchema = new mongoose.Schema(
  {
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    companyId: { type: String, required: true, unique: true, index: true },

    companyName: { type: String, default: '' },
    expiresIn: { type: Date, required: true },
    // Absolute expiry timestamp for the refresh token (~100 days from issue).
    refreshTokenExpiresIn: { type: Date },
    tokenType: { type: String, default: 'bearer' },
  },
  { timestamps: true },
)

export const QuickbooksToken = mongoose.model(
  'QuickbooksToken',
  quickbooksTokenSchema,
)
