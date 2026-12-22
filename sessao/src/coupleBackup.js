// Cópia de segurança diária do diário: o app manda no máximo uma por dia para cada casal.
export async function backupOncePerDay({ coupleId, today, storage, collect, send }) {
  const flag = `sessao-backup-${coupleId}`;
  if (storage.getItem(flag) === today) return false;
  await send(await collect());
  storage.setItem(flag, today); // só depois de confirmado
  return true;
}
