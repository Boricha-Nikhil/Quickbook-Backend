import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    customerId: { type: String, required: true, index: true },
    companyId: { type: String, required: true, index: true },
    name: { type: String },
    email: { type: String },
    // Mirror of QuickBooks MetaData.LastUpdatedTime; used to drive delta sync.
    lastUpdated: { type: Date },
  },
  { timestamps: true }
);

// A customer ID is only unique within a given QuickBooks company.
customerSchema.index({ customerId: 1, companyId: 1 }, { unique: true });

export const Customer = mongoose.model('Customer', customerSchema);
