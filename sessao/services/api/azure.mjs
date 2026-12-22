import { app } from '@azure/functions';
import { createHandler } from './backend.mjs';
import { createBlobStore } from './blobStore.mjs';
import { adaptAzureRequest } from './azureAdapter.mjs';

const accountName = process.env.STORAGE_ACCOUNT_NAME?.trim();
const handleHttp = createHandler({ blobStore: accountName ? createBlobStore({ accountName }) : undefined });
const handler = (request) => adaptAzureRequest(request, handleHttp);

// Quem autentica é o token do Firebase, conferido no handler; não há chave de função no app.
const route = (name, path, methods) => app.http(name, { route: path, methods, authLevel: 'anonymous', handler });

route('photo', 'v1/couples/{coupleId}/albums/{albumId}/photos/{kind}', ['PUT', 'DELETE', 'OPTIONS']);
route('albumPhotos', 'v1/couples/{coupleId}/albums/{albumId}/photos', ['GET', 'OPTIONS']);
route('coupleData', 'v1/couples/{coupleId}/data', ['DELETE', 'OPTIONS']);
route('coupleBackup', 'v1/couples/{coupleId}/backup', ['PUT', 'OPTIONS']);
route('health', 'health', ['GET']);
