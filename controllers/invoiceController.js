import { asyncHandler } from '../utils/asyncHandler.js';
import {
  deltaSyncInvoices,
  fullSyncInvoices,
  listInvoices,
} from '../services/invoiceService.js';

export const getInvoices = asyncHandler(async (req, res) => {
  const invoices = await listInvoices(req.query.companyId);
  res.json({ success: true, count: invoices.length, data: invoices });
});

export const fullSync = asyncHandler(async (req, res) => {
  const stats = await fullSyncInvoices(req.query.companyId);
  const invoices = await listInvoices(req.query.companyId);
  res.json({
    success: true,
    message: `Full sync complete. Fetched ${stats.fetched} invoice(s).`,
    stats,
    count: invoices.length,
    data: invoices,
  });
});

export const deltaSync = asyncHandler(async (req, res) => {
  const stats = await deltaSyncInvoices(req.query.companyId);
  const invoices = await listInvoices(req.query.companyId);
  res.json({
    success: true,
    message: `Delta sync complete. Fetched ${stats.fetched} invoice(s) since ${stats.since || 'start'}.`,
    stats,
    count: invoices.length,
    data: invoices,
  });
});
