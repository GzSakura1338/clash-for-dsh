export async function getVersion(client) {
  const data = await client.get('/version');
  return { version: String(data?.version || 'unknown') };
}
