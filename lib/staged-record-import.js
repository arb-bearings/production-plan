export async function handleStagedImport({ Upload, Batch, Record, prepareRecords, importRecords }, body) {
  const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
  if (body.action === 'start') {
    if (!['new', 'append', 'overwrite'].includes(body.mode) || !Number.isInteger(body.totalBatches) || body.totalBatches < 1 || body.totalBatches > 10000) fail('Invalid upload settings.');
    const upload = await Upload.create({ mode: body.mode, totalBatches: body.totalBatches, expiresAt: new Date(Date.now() + 86400000) });
    return { uploadId: String(upload._id) };
  }
  if (!/^[a-f0-9]{24}$/i.test(body.uploadId || '')) fail('Invalid upload session.');
  const upload = await Upload.findById(body.uploadId).lean();
  if (!upload || new Date(upload.expiresAt) <= new Date()) fail('Upload expired. Please upload the sheet again.');
  if (body.action === 'finish' && upload.status === 'complete') return upload.result;
  if (upload.status !== 'uploading') fail('This upload is already being processed or has failed. Refresh records before trying again.');
  if (body.action === 'batch') {
    if (!Number.isInteger(body.index) || body.index < 0 || body.index >= upload.totalBatches) fail('Invalid batch number.');
    const rows = prepareRecords(body.rows);
    await Batch.updateOne({ uploadId: upload._id, index: body.index }, { $set: { rows, expiresAt: upload.expiresAt } }, { upsert: true });
    return { received: body.index };
  }
  if (body.action !== 'finish') fail('Invalid upload action.');
  const batches = await Batch.find({ uploadId: upload._id }).sort({ index: 1 }).lean();
  if (batches.length !== upload.totalBatches || batches.some((batch, index) => batch.index !== index)) fail('Some upload batches are missing. Existing records have not been replaced.');
  const rows = prepareRecords(batches.flatMap(batch => batch.rows));
  const lock = await Upload.updateOne({ _id: upload._id, status: 'uploading' }, { $set: { status: 'processing' } });
  if (!lock.modifiedCount) fail('This upload is already being processed.');
  try {
    const result = await importRecords(Record, rows, upload.mode);
    await Upload.updateOne({ _id: upload._id }, { $set: { status: 'complete', result } });
    await Batch.deleteMany({ uploadId: upload._id });
    return result;
  } catch (error) {
    await Upload.updateOne({ _id: upload._id }, { $set: { status: 'failed' } });
    throw error;
  }
}
