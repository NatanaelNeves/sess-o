// O que gravar, o que apagar e quais fotos a memória passa a ter ao salvar o formulário.
// Só se apaga o que a pessoa TIROU: uma foto que ainda não carregou (ou que não carrega
// sem internet) continua valendo. Em `photos`, null quer dizer "tirada".
export function planAlbumSave({ kinds, photos, saved, initialKinds }) {
  const removed = kind => photos[kind] === null;
  const saves = kinds.filter(kind => photos[kind] && photos[kind] !== saved[kind]);
  const deletes = kinds.filter(kind => removed(kind) && initialKinds.includes(kind));
  const flags = Object.fromEntries(kinds
    .filter(kind => photos[kind] || (initialKinds.includes(kind) && !removed(kind)))
    .map(kind => [kind, true]));
  return { saves, deletes, flags };
}
