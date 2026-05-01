import { asyncHandler } from '../utils/asyncHandler.js';
import {
  deltaSyncCustomers,
  fullSyncCustomers,
  listCustomers,
} from '../services/customerService.js';

export const getCustomers = asyncHandler(async (req, res) => {
  const customers = await listCustomers(req.query.companyId);
  res.json({ success: true, count: customers.length, data: customers });
});

export const fullSync = asyncHandler(async (req, res) => {
  const stats = await fullSyncCustomers(req.query.companyId);
  const customers = await listCustomers(req.query.companyId);
  res.json({
    success: true,
    message: `Full sync complete. Fetched ${stats.fetched} customer(s).`,
    stats,
    count: customers.length,
    data: customers,
  });
});

export const deltaSync = asyncHandler(async (req, res) => {
  const stats = await deltaSyncCustomers(req.query.companyId);
  const customers = await listCustomers(req.query.companyId);
  res.json({
    success: true,
    message: `Delta sync complete. Fetched ${stats.fetched} customer(s) since ${stats.since || 'start'}.`,
    stats,
    count: customers.length,
    data: customers,
  });
});
