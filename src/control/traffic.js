export async function getTraffic(client) {
  const data = await client.get('/connections');
  const raw = Array.isArray(data?.connections) ? data.connections : [];
  let up = Number(data?.uploadTotal || 0);
  let down = Number(data?.downloadTotal || 0);
  for (const entry of raw) {
    up += Number(entry?.upload || 0);
    down += Number(entry?.download || 0);
  }
  return { up, down, memory: Number(data?.memory || 0) };
}
