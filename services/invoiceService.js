import { Invoice } from '../models/Invoice.js';
import { createQuickbooksClient } from './quickbooksClient.js';

const PAGE_SIZE = 100;

const toIsoZ = (date) => new Date(date).toISOString().replace(/\.\d{3}Z$/, 'Z');

const runQuery = async (client, entity, whereClause, modifiedSince) => {
  const all = [];
  let startPosition = 1;

  while (true) {
    const where = whereClause ? ` WHERE ${whereClause}` : '';
    const query = `SELECT * FROM ${entity}${where} STARTPOSITION ${startPosition} MAXRESULTS ${PAGE_SIZE}`;
    const headers = modifiedSince ? { 'If-Modified-Since': modifiedSince } : {};

    const { data, status } = await client.get('/query', {
      params: { query },
      headers,
      validateStatus: (s) => s === 304 || (s >= 200 && s < 300),
    });

    if (status === 304) break;

    const items = data?.QueryResponse?.[entity] || [];
    all.push(...items);
    if (items.length < PAGE_SIZE) break;
    startPosition += PAGE_SIZE;
  }

  return all;
};

const deriveStatus = (invoice) => {
  // QBO doesn't expose a single status field; derive a friendly one from
  // Balance vs TotalAmt and the void / sent flags.
  if (invoice.Voided) return 'Voided';
  const total = Number(invoice.TotalAmt || 0);
  const balance = Number(invoice.Balance || 0);
  if (total > 0 && balance === 0) return 'Paid';
  if (balance > 0 && balance < total) return 'Partial';
  if (balance > 0) return 'Open';
  return invoice.EmailStatus === 'EmailSent' ? 'Sent' : 'Pending';
};

const upsertInvoices = async (qboInvoices, companyId) => {
  if (!qboInvoices.length) return { upserted: 0 };

  const ops = qboInvoices.map((inv) => ({
    updateOne: {
      filter: { invoiceId: String(inv.Id), companyId },
      update: {
        $set: {
          invoiceId: String(inv.Id),
          companyId,
          customerId: inv.CustomerRef?.value ? String(inv.CustomerRef.value) : '',
          amount: Number(inv.TotalAmt || 0),
          status: deriveStatus(inv),
          invoiceDate: inv.TxnDate ? new Date(inv.TxnDate) : undefined,
          lastUpdated: inv.MetaData?.LastUpdatedTime
            ? new Date(inv.MetaData.LastUpdatedTime)
            : new Date(),
        },
      },
      upsert: true,
    },
  }));

  const result = await Invoice.bulkWrite(ops, { ordered: false });
  return {
    upserted:
      (result.upsertedCount || 0) +
      (result.modifiedCount || 0) +
      (result.matchedCount || 0),
    inserted: result.upsertedCount || 0,
    updated: result.modifiedCount || 0,
  };
};

export const fullSyncInvoices = async (companyId) => {
  const { client, companyId: realmId } = await createQuickbooksClient(companyId);
  const qboInvoices = await runQuery(client, 'Invoice');
  const stats = await upsertInvoices(qboInvoices, realmId);

  return {
    fetched: qboInvoices.length,
    ...stats,
  };
};

export const deltaSyncInvoices = async (companyId) => {
  const { client, companyId: realmId } = await createQuickbooksClient(companyId);

  const newest = await Invoice.findOne({ companyId: realmId })
    .sort({ lastUpdated: -1 })
    .select('lastUpdated');

  if (!newest?.lastUpdated) {
    return fullSyncInvoices(realmId);
  }

  const since = toIsoZ(newest.lastUpdated);
  const whereClause = `Metadata.LastUpdatedTime > '${since}'`;

  const qboInvoices = await runQuery(client, 'Invoice', whereClause, since);
  const stats = await upsertInvoices(qboInvoices, realmId);

  return {
    since,
    fetched: qboInvoices.length,
    ...stats,
  };
};

export const listInvoices = async (companyId) => {
  const filter = companyId ? { companyId } : {};
  return Invoice.find(filter).sort({ invoiceDate: -1, lastUpdated: -1 }).lean();
};
