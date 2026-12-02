export async function getConfigs(client) {
  const data = await client.get('/configs');
  return data && typeof data === 'object' ? data : {};
}

export async function patchConfigs(client, patch) {
  const body = patch && typeof patch === 'object' ? patch : {};
  await client.patch('/configs', body);
  return body;
}

export async function updateGeo(client) {
  await client.post('/configs/geo', {});
  return { updated: true, requestedAt: new Date().toISOString() };
}
