import { DefaultAzureCredential } from '@azure/identity';
import { BlobSASPermissions, BlobServiceClient, SASProtocol, generateBlobSASQueryParameters } from '@azure/storage-blob';

const MINUTE = 60_000;
const READ_URL_MS = 60 * MINUTE;

/**
 * Blob Storage pela identidade gerenciada: não existe chave de conta. Os links de leitura
 * são SAS de delegação de usuário, só para um arquivo e por 1 hora.
 */
export function createBlobStore({ accountName, credential = new DefaultAzureCredential(), now = () => Date.now() }) {
  const service = new BlobServiceClient(`https://${accountName}.blob.core.windows.net`, credential);
  const blob = (container, name) => service.getContainerClient(container).getBlockBlobClient(name);
  let cached;

  async function delegationKey() {
    // a chave vale 6 h e é renovada antes de um link de 1 h poder passar dela
    if (!cached || cached.until - now() < READ_URL_MS + 10 * MINUTE) {
      const until = now() + 6 * 60 * MINUTE;
      cached = { until, key: await service.getUserDelegationKey(new Date(now() - 5 * MINUTE), new Date(until)) };
    }
    return cached.key;
  }

  return {
    async put(container, name, data, contentType, { onlyIfNew = false } = {}) {
      try {
        const result = await blob(container, name).uploadData(data, {
          blobHTTPHeaders: { blobContentType: contentType },
          ...(onlyIfNew ? { conditions: { ifNoneMatch: '*' } } : {}),
        });
        return { created: true, updatedAt: result.lastModified?.toISOString() };
      } catch (error) {
        if (onlyIfNew && (error.statusCode === 409 || error.statusCode === 412)) return { created: false };
        throw error;
      }
    },

    async list(container, prefix) {
      const found = [];
      for await (const item of service.getContainerClient(container).listBlobsFlat({ prefix })) {
        found.push({ name: item.name, updatedAt: item.properties.lastModified.toISOString() });
      }
      return found;
    },

    async remove(container, name) {
      return (await blob(container, name).deleteIfExists({ deleteSnapshots: 'include' })).succeeded;
    },

    async readUrl(container, name) {
      const sas = generateBlobSASQueryParameters({
        containerName: container,
        blobName: name,
        permissions: BlobSASPermissions.parse('r'),
        protocol: SASProtocol.Https,
        startsOn: new Date(now() - 5 * MINUTE),
        expiresOn: new Date(now() + READ_URL_MS),
      }, await delegationKey(), accountName);
      return `${blob(container, name).url}?${sas}`;
    },
  };
}
