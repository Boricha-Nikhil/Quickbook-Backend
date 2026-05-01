import { Customer } from '../models/Customer.js';
import { createQuickbooksClient } from './quickbooksClient.js';

const PAGE_SIZE = 100;

const toIsoZ = (date) => new Date(date).toISOString().replace(/\.\d{3}Z$/, 'Z');

/**
 * Run a paginated QBO Query API call.
 *
 * @param {AxiosInstance} client - prebuilt QBO axios client
 * @param {string} entity - QBO entity name (Customer, Invoice, ...)
 * @param {string} [whereClause] - optional WHERE fragment WITHOUT the WHERE keyword
 * @param {string} [modifiedSince] - optional ISO timestamp for If-Modified-Since
 * @returns {Promise<object[]>} flattened list of records
 */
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
      // Don't throw on 304 Not Modified - it just means "nothing new".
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

const upsertCustomers = async (qboCustomers, companyId) => {
  if (!qboCustomers.length) return { upserted: 0 };

  const ops = qboCustomers.map((c) => ({
    updateOne: {
      filter: { customerId: String(c.Id), companyId },
      update: {
        $set: {
          customerId: String(c.Id),
          companyId,
          name: c.DisplayName || c.FullyQualifiedName || c.CompanyName || '',
          email: c.PrimaryEmailAddr?.Address || '',
          lastUpdated: c.MetaData?.LastUpdatedTime
            ? new Date(c.MetaData.LastUpdatedTime)
            : new Date(),
        },
      },
      upsert: true,
    },
  }));

  const result = await Customer.bulkWrite(ops, { ordered: false });
  return {
    upserted:
      (result.upsertedCount || 0) +
      (result.modifiedCount || 0) +
      (result.matchedCount || 0),
    inserted: result.upsertedCount || 0,
    updated: result.modifiedCount || 0,
  };
};

export const fullSyncCustomers = async (companyId) => {
  const { client, companyId: realmId } = await createQuickbooksClient(companyId);
  const qboCustomers = await runQuery(client, 'Customer');
  const stats = await upsertCustomers(qboCustomers, realmId);

  return {
    fetched: qboCustomers.length,
    ...stats,
  };
};

export const deltaSyncCustomers = async (companyId) => {
  const { client, companyId: realmId } = await createQuickbooksClient(companyId);

  // Find the most recent lastUpdated we have for this company. If none, fall
  // back to a full sync since there is no baseline to delta from.
  const newest = await Customer.findOne({ companyId: realmId })
    .sort({ lastUpdated: -1 })
    .select('lastUpdated');

  if (!newest?.lastUpdated) {
    return fullSyncCustomers(realmId);
  }

  const since = toIsoZ(newest.lastUpdated);
  const whereClause = `Metadata.LastUpdatedTime > '${since}'`;

  const qboCustomers = await runQuery(client, 'Customer', whereClause, since);
  const stats = await upsertCustomers(qboCustomers, realmId);

  return {
    since,
    fetched: qboCustomers.length,
    ...stats,
  };
};

export const listCustomers = async (companyId) => {
  const filter = companyId ? { companyId } : {};
  return Customer.find(filter).sort({ lastUpdated: -1 }).lean();
};
