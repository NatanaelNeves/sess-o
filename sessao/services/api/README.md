# API das fotos (Azure Functions)

As fotos do álbum e a cópia de segurança diária de cada casal ficam em um Blob privado.
O Firebase continua no plano grátis: login e diário seguem nele.

## Como funciona

- Toda rota (menos `/health`) exige o token do Firebase da própria pessoa.
- Quem pode ver o quê é decidido pelas Rules: a API lê `couples/{id}` no Firestore com o
  token da pessoa e só atende `uid1` ou `uid2`. Não há credencial do Google no Azure.
- A Function acessa o Blob com identidade gerenciada; a conta não aceita chave.
- A leitura de foto é um link assinado de 1 hora.

| Método e rota | O que faz |
|---|---|
| `GET /health` | diz se o serviço está configurado |
| `GET /v1/couples/{casal}/albums/{album}/photos` | links das fotos do álbum |
| `PUT /v1/couples/{casal}/albums/{album}/photos/{couple\|tickets\|popcorn}` | grava um JPEG de até 1,5 MB |
| `DELETE` na mesma rota | apaga a foto |
| `PUT /v1/couples/{casal}/backup` | cópia do dia (a primeira do dia vale) |
| `DELETE /v1/couples/{casal}/data` | apaga fotos e cópias do casal |

## Testes

```bash
cd sessao/services/api && npm ci && npm test   # sem rede
cd sessao && npm run test:api-emulator         # Rules reais no emulador (precisa de Java)
```

## Publicar

Precisa do Azure CLI logado e do Azure Functions Core Tools. Da pasta `sessao/`:

```bash
az deployment sub create --name sessao-fotos --location brazilsouth \
  --template-file infra/main.bicep --parameters @infra/main.parameters.json \
  --parameters budgetContactEmail=<e-mail dos alertas>

cd services/api && npm ci --omit=dev
func azure functionapp publish fn-sessao-api-6fy69osp --javascript
curl https://fn-sessao-api-6fy69osp.azurewebsites.net/health
```

As origens permitidas ficam em `infra/main.bicep` (`allowedOrigins`). Elas valem para a
Function (o host responde o preflight antes do código), para o código e para o Blob.

## Guarda e custo

- Orçamento de R$ 30 por mês em `rg-sessao`, só com alertas (80%, 100% e previsão de 100%).
  Ele avisa, não corta o gasto.
- Exclusão suave de 14 dias e versionamento; versões antigas são limpas automaticamente.
- Cópias de segurança saem depois de 30 dias (e somem de vez em cerca de 45).
- Para restaurar algo apagado, use o portal do Azure (Storage, "mostrar excluídos").
  Quem restaura precisa do papel "Storage Blob Data Contributor" na conta de storage.
