// Helpers for turning validated query strings into MongoDB queries.

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const containsRegex = (text) => new RegExp(escapeRegex(text.trim()), 'i');

/** Runs a find query and its count together, and returns the rows plus pagination metadata. */
export const paginate = async (model, filter, { page, limit, sort, select, populate = [] }) => {
  const find = model
    .find(filter)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();
  if (select) find.select(select);
  populate.forEach((path) => find.populate(path));

  const [items, total] = await Promise.all([find, model.countDocuments(filter)]);
  return { items, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
};
