// Fotos e cópias de segurança do Sessão no Azure. O Firebase continua no plano grátis.
// Publicar (da pasta sessao/):
//   az deployment sub create --name sessao-fotos --location brazilsouth \
//     --template-file infra/main.bicep --parameters @infra/main.parameters.json \
//     --parameters budgetContactEmail=<e-mail que recebe os alertas>
targetScope = 'subscription'

@description('Grupo de recursos só do Sessão')
param resourceGroupName string = 'rg-sessao'

@description('Região do Azure (Brazil South)')
param location string = 'brazilsouth'

@description('Sufixo único dos nomes de storage e function')
@minLength(5)
@maxLength(12)
param nameSuffix string

@description('Orçamento mensal na moeda da assinatura (R$). Só avisa, não corta o gasto.')
param monthlyBudgetAmount int = 30

@description('Primeiro dia do mês em que o orçamento começa')
param budgetStartDate string = '2026-12-01T00:00:00Z'

@secure()
@description('E-mail que recebe os alertas de orçamento. Não vai para o repositório.')
param budgetContactEmail string

@description('Projeto Firebase cujos tokens a API aceita')
param firebaseProjectId string = 'sess-80b2c'

@description('Origens do app: site, Android, iOS e desenvolvimento')
param allowedOrigins array = [
  'https://sess-80b2c.web.app'
  'https://localhost'
  'capacitor://localhost'
  'http://localhost:5173'
]

var tags = { project: 'sessao', managedBy: 'bicep' }

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
  tags: tags
}

module resources './resources.bicep' = {
  name: 'sessao-fotos-recursos'
  scope: rg
  params: {
    location: location
    nameSuffix: nameSuffix
    tags: tags
    monthlyBudgetAmount: monthlyBudgetAmount
    budgetStartDate: budgetStartDate
    budgetContactEmail: budgetContactEmail
    firebaseProjectId: firebaseProjectId
    allowedOrigins: allowedOrigins
  }
}

output resourceGroupName string = rg.name
output functionAppName string = resources.outputs.functionAppName
output storageAccountName string = resources.outputs.storageAccountName
output apiUrl string = resources.outputs.apiUrl
