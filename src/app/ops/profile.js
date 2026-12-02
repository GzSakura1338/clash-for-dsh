export function listProfiles(deps) {
  const snapshot = deps.store.snapshot();
  return { current: snapshot.current, items: snapshot.items, types: profileTypes() };
}

function profileTypes() {
  return ['remote', 'local', 'merge', 'script', 'rules', 'proxies', 'groups'];
}

export async function createProfile(deps, body = {}) {
  const item = await deps.store.create({
    type: body.type,
    name: body.name,
    url: body.url,
    file: body.file,
  });
  if (typeof body.content === 'string') {
    const written = await deps.store.writeFile(item.uid, body.content);
    return { item: written, imported: true };
  }
  return { item };
}

export async function patchProfile(deps, uid, body = {}) {
  const item = await deps.store.patch(uid, body);
  return { item };
}

export async function removeProfile(deps, uid) {
  await deps.store.remove(uid);
  return { uid };
}
