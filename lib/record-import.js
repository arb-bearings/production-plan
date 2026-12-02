const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fields = ['unit', 'month', 'year', 'partyName', 'bearingNo'];
export const recordKey = row => JSON.stringify(fields.map(field => String(row[field]).trim().toLowerCase()));

export function prepareRecords(rows) {
  const invalid = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (!Array.isArray(rows) || !rows.length) invalid('Upload must contain at least one valid row.');
  const grouped = new Map();
  rows.forEach((input, index) => {
    const row = {};
    for (const field of ['unit', 'partyName', 'bearingNo']) row[field] = String(input?.[field] || '').trim();
    row.bearingNo = row.bearingNo.toUpperCase();
    row.month = months.find(month => month.toLowerCase() === String(input?.month || '').trim().toLowerCase());
    row.year = Number(input?.year);
    row.category = String(input?.category || 'General').trim();
    row.quarter = String(input?.quarter || `Q${Math.ceil((months.indexOf(row.month) + 1) / 3)}`);
    for (const field of ['quantity', 'basicValue', 'withGstValue']) row[field] = Number(input?.[field] ?? 0);
    if (!row.unit || !row.partyName || !row.bearingNo || !row.month || !Number.isInteger(row.year) || row.year < 1900 || row.year > 9999 ||
        !Number.isInteger(row.quantity) || ['quantity', 'basicValue', 'withGstValue'].some(field => !Number.isFinite(row[field]) || row[field] < 0)) {
      invalid(`Invalid production data at row ${index + 1}. No replacement was performed.`);
    }
    const key = recordKey(row);
    if (grouped.has(key)) {
      const existing = grouped.get(key);
      for (const field of ['quantity', 'basicValue', 'withGstValue']) existing[field] += row[field];
    } else grouped.set(key, row);
  });
  return [...grouped.values()];
}

export async function importRecords(Record, rows, mode) {
  if (!['new', 'append', 'overwrite'].includes(mode)) throw Object.assign(new Error('Invalid upload mode.'), { status: 400 });
  const prepared = prepareRecords(rows);
  if (mode === 'new') {
    // Stage a fully validated replacement before removing the old dataset.
    // Keep saved plans intact: their calculations are historical snapshots.
    const oldRecords = await Record.find({}, { _id: 1 }).lean();
    const staged = prepared.map(row => new Record(row));
    await Promise.all(staged.map(row => row.validate()));
    try {
      await Record.insertMany(staged, { ordered: true });
    } catch (error) {
      await Record.deleteMany({ _id: { $in: staged.map(row => row._id) } });
      throw error;
    }
    await Record.deleteMany({ _id: { $in: oldRecords.map(row => row._id) } });
    return { insertedCount: prepared.length, skippedCount: 0, updatedCount: 0 };
  }
  // Consult persisted data, not a potentially stale browser preview. Normalize
  // legacy rows as well, so case and surrounding whitespace cannot bypass this check.
  const existing = await Record.find({}, Object.fromEntries(fields.map(field => [field, 1]))).lean();
  const keys = new Set(existing.map(recordKey));
  const incoming = mode === 'append' ? prepared.filter(row => !keys.has(recordKey(row))) : prepared;
  let insertedCount = 0;
  let updatedCount = 0;
  for (let i = 0; i < incoming.length; i += 1500) {
    const operations = incoming.slice(i, i + 1500).map(row => ({ updateOne: {
      filter: Object.fromEntries(fields.map(field => [field, row[field]])),
      update: mode === 'append' ? { $setOnInsert: row } : { $set: row },
      collation: { locale: 'en', strength: 2 },
      upsert: true
    } }));
    const result = await Record.bulkWrite(operations, { ordered: true });
    insertedCount += result.upsertedCount || 0;
    updatedCount += mode === 'overwrite' ? result.matchedCount || 0 : 0;
  }
  return { insertedCount, updatedCount, skippedCount: mode === 'append' ? prepared.length - insertedCount : 0 };
}
