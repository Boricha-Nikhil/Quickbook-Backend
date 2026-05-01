import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    invoiceId: { type: String, required: true, index: true },
    companyId: { type: String, required: true, index: true },
    customerId: { type: String },
    amount: { type: Number, default: 0 },
    // Derived from Balance + EmailStatus / TxnStatus (Paid / Open / Pending / Voided).
    status: { type: String },
    invoiceDate: { type: Date },
    lastUpdated: { type: Date },
  },
  { timestamps: true }
);

invoiceSchema.index({ invoiceId: 1, companyId: 1 }, { unique: true });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
