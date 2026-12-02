// Keep UTF-8 JSON requests comfortably below the hosting payload limit.
export function splitUploadRows(rows, maxBytes = 1000000) {
  const encoder = new TextEncoder();
  const batches = [];
  let batch = [], bytes = 1024;
  for (const row of rows) {
    const size = encoder.encode(JSON.stringify(row)).length + 1;
    if (size + 1024 > maxBytes) throw new Error('A single row is too large to upload. Please shorten its text fields.');
    if (bytes + size > maxBytes) { batches.push(batch); batch = []; bytes = 1024; }
    batch.push(row); bytes += size;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

export async function readApiResponse(res) {
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch {
    if (res.status === 413) throw new Error('The upload exceeded the server size limit. Please reload the page and try again.');
    throw new Error(`Server returned HTTP ${res.status}: ${text.slice(0, 180) || res.statusText || 'Empty response'}`);
  }
  if (!res.ok || !data.success) throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  return data;
}
