# Arquitetura

Como o sistema está montado, por que foi montado assim e o caminho de uma requisição de ponta a ponta.

## Visão geral

Três partes, cada uma num processo:

```mermaid
flowchart LR
    U[Navegador] -->|HTTP, porta 3000| F[Front<br/>Next.js 16]
    F -->|fetch JSON, porta 5080<br/>CORS só para a origem do front| A[API<br/>ASP.NET Core 8]
    A -->|Dapper + Microsoft.Data.SqlClient<br/>SQL parametrizado| B[(SQL Server<br/>LojaVendas)]
```

| Parte | Tecnologia | Versão | Onde |
| --- | --- | --- | --- |
| Front | Next.js (App Router), React, TypeScript, Tailwind CSS | 16.5.1, 19.3.1, 5, 4.3.3 | `frontend/` |
| API | ASP.NET Core Web API, C# | .NET 8 | `backend/Loja.Api/` |
| Acesso a dados | Dapper, Microsoft.Data.SqlClient | 2.1.100, 7.1.2 | `backend/Loja.Api/Repositories/` |
| Banco | SQL Server | 2022 (testado na Developer Edition 16.0) | `database/` |
| Testes | xUnit, contra SQL Server real | 2.9.3 | `backend/Loja.Tests/` |
| Documentação da API | Swagger (Swashbuckle) | 6.6.2 | `http://localhost:5080/swagger`, só em desenvolvimento |

O navegador fala direto com a API. O Next.js serve as telas, mas não faz papel de proxy: todas as telas são componentes de cliente que chamam a API pela camada de rede (`frontend/lib/api/http.ts`). Por isso a API libera CORS só para a origem do front.

## Camadas da API

O enunciado pede Controllers, Services, Repositories, Models e DTOs. Cada camada tem uma responsabilidade e só conhece a de baixo.

```mermaid
flowchart TB
    C[Controllers<br/>rota, status HTTP, DTO de entrada e saída] --> S[Services<br/>regras de negócio e transação]
    S --> R[Repositories<br/>SQL com Dapper]
    R --> D[Data / DbSession<br/>uma conexão e uma transação por requisição]
    D --> B[(SQL Server)]
    S -.lança.-> E[Exceptions<br/>erro de domínio com status HTTP]
    E -.vira ProblemDetails em.-> M[Middleware<br/>GlobalExceptionHandler]
```

| Pasta | O que faz | O que não faz |
| --- | --- | --- |
| `Controllers/` | Recebe a requisição, chama o serviço e devolve 200, 201 ou o erro. Tem os `ProducesResponseType` que alimentam o Swagger. | Não tem regra de negócio nem SQL. |
| `DTOs/` | Formato de entrada e saída da API. As anotações (`Required`, `Range`, `Texto`, `Centavos`) validam a entrada antes do controller rodar. `Mapeamentos.cs` converte Model em DTO. | Não expõe o Model direto: o cliente nunca manda `CodCliente` nem `DataCadastro`. |
| `Services/` | Regras: CNPJ válido, cliente cadastrado, estoque, total, faixa de datas. Decide onde a transação começa e termina. | Não monta SQL. |
| `Repositories/` | Todo o SQL. Um repositório por tabela principal (Cliente, Produto, Pedido com seus itens). | Não decide regra de negócio. |
| `Models/` | Linhas do banco como objetos C#. | |
| `Data/` | `DbSession` (conexão e transação da requisição) e `DatabaseInitializer` (cria o banco e roda os scripts). | |
| `Exceptions/` | Uma exceção por tipo de erro, cada uma com seu status: 400, 404, 409, 422. | |
| `Middleware/` | `GlobalExceptionHandler` converte exceção em ProblemDetails. `ErrosDeValidacao` limpa as mensagens de erro do JSON. | |
| `Validation/` | Regra do CNPJ e os atributos `Texto` e `Centavos`. | |

Tudo fica num projeto só (`Loja.Api`), separado por pasta. Para um sistema deste tamanho, um projeto por camada só adicionaria arquivos `.csproj` sem ganho real. A separação por pasta e por interface (`IPedidoService`, `IPedidoRepository`) já permite trocar ou testar cada peça.

### Injeção de dependência

Em `Program.cs`, tudo é registrado como `Scoped` (uma instância por requisição HTTP):

- `IDbSession` → `DbSession`, com a connection string.
- Os três repositórios e os três serviços.

Como a sessão é a mesma para todos os repositórios da requisição, eles dividem a conexão e a transação. O serviço abre a transação com `sessao.EmTransacaoAsync(...)`, e qualquer repositório chamado dentro dela já usa essa transação, sem precisar receber nada a mais.

### DbSession: conexão e transação

`backend/Loja.Api/Data/DbSession.cs`

- A conexão só abre quando alguém precisa e fecha no fim da requisição. O pool do driver reaproveita a conexão física.
- `Comando(sql, parametros, ct)` monta o `CommandDefinition` do Dapper já preso à transação em curso. Assim nenhum repositório esquece de passar a transação.
- `EmTransacaoAsync(operacao)` confirma se a operação terminar bem e desfaz se lançar exceção. Se o próprio rollback falhar (por exemplo, o SQL Server já desfez a transação de um deadlock), o erro original é que sobe, não o do rollback.
- Não aceita transação dentro de transação: isso seria erro de programação, e a sessão avisa.

### Tratamento de erros

O serviço lança uma exceção de domínio, e um ponto só (`GlobalExceptionHandler`) transforma em resposta no formato ProblemDetails (RFC 9457).

| Exceção | Status | Exemplo |
| --- | --- | --- |
| `ValidacaoException` | 400 | CNPJ com dígito errado, período de datas invertido |
| `NaoEncontradoException` | 404 | Pedido 999 não existe |
| `ConflitoException` | 409 | CNPJ já cadastrado |
| `RegraNegocioException` | 422 | Cliente não cadastrado, produto inexistente |
| `EstoqueInsuficienteException` | 422 | Estoque insuficiente de "Teclado USB": solicitado 1, disponível 0. |
| `SqlException` 1205 (deadlock) | 409 | Operação concorrente, tente de novo |
| `SqlException` 8115 (estouro) | 422 | Total passaria do máximo da coluna |
| `BadHttpRequestException` | o do Kestrel (413 para corpo grande) | Corpo acima de 1 MB |
| Qualquer outra | 500 | Mensagem genérica; o detalhe vai só para o log |

O erro de validação dos DTOs não passa por exceção: o `[ApiController]` responde 400 antes do controller rodar. A fábrica dessa resposta está em `Program.cs` e usa `ErrosDeValidacao.Limpar` para deixar as chaves no formato do JSON (`nome`, `precoUnitario`) e trocar as mensagens internas do System.Text.Json por "Formato inválido.".

## O caminho de uma venda

O fluxo mais importante do sistema: incluir um produto no pedido. Ele mostra como as regras de estoque e de total funcionam juntas.

```mermaid
sequenceDiagram
    autonumber
    participant T as Tela de pedido
    participant C as PedidosController
    participant S as PedidoService
    participant B as SQL Server

    T->>C: POST /api/pedidos/7/itens { codProduto: 1, quantidade: 2 }
    Note over C: DTO validado (quantidade de 1 a 1.000.000)
    C->>S: AdicionarItemAsync(7, request)
    S->>B: BEGIN TRANSACTION
    S->>B: SELECT ... FROM Pedido WITH (UPDLOCK) WHERE CodPedido = 7
    Note over B: Outra alteração no pedido 7 espera aqui
    S->>B: SELECT produto (nome e preço atual)
    S->>B: UPDATE ItensPedido (soma) ou INSERT (novo item)
    S->>B: UPDATE Produto SET Estoque = Estoque - 2 WHERE ... AND Estoque >= 2
    alt nenhuma linha afetada
        S->>B: ROLLBACK
        S-->>C: EstoqueInsuficienteException
        C-->>T: 422 com a mensagem
    else uma linha afetada
        S->>B: UPDATE Pedido SET ValorTotal = SUM(itens)
        S->>B: COMMIT
        S->>B: SELECT pedido completo (fora da transação)
        S-->>C: PedidoDetalheResponse
        C-->>T: 200 com o pedido atualizado
    end
```

Os detalhes de cada passo, e por que eles estão nessa ordem, estão em [banco-de-dados.md](banco-de-dados.md#transações-e-concorrência).

## Front

Resumo aqui; o detalhe está em [frontend.md](frontend.md).

- Uma rota por tela, no App Router: `/`, `/pedidos/[id]`, `/pedidos/[id]/editar`, `/produtos/novo`, `/clientes/novo`.
- As páginas (`app/**/page.tsx`) só leem o parâmetro da URL e montam o componente da tela, que fica em `components/<assunto>/`.
- O estado fica em hooks: `useConsulta` (buscar, cancelar, recarregar), `usePedido` (estado da tela de pedido e fila de alterações), `useValorComAtraso` (esperar o usuário parar de digitar).
- Toda chamada HTTP passa por `lib/api/http.ts`, que transforma qualquer falha em `ApiError` com mensagem pronta para a tela.
- Componentes reutilizáveis em `components/ui/`: `Button`, `Input` (com as máscaras de CNPJ, dinheiro e inteiro), `Modal`, `ConfirmDialog`, `Toast`, `DataTable`, `Card`, `PageHeader`, estados de carregando, vazio e erro.

## Configuração

| Chave | Onde | Para quê |
| --- | --- | --- |
| `ConnectionStrings:Default` | `appsettings.Development.json` ou variável `ConnectionStrings__Default` | Banco da API. Sem ela a API não sobe e diz por quê. |
| `Database:InicializarAoSubir` | `appsettings*.json` | Cria o banco e roda os scripts ao subir. Ligado só em desenvolvimento. |
| `Database:AplicarSeed` | `appsettings*.json` | Roda também o `002_seed.sql`. Ligado só em desenvolvimento. |
| `Cors:Origens` | `appsettings.json` | Origens que podem chamar a API pelo navegador. Padrão: `http://localhost:3000`. |
| `NEXT_PUBLIC_API_URL` | `frontend/.env.local` | Endereço da API para o front. Padrão: `http://localhost:5080`. Entra também na CSP do front (`connect-src`). |
| `LOJA_TEST_CONNECTION` | variável de ambiente | Servidor dos testes. O nome do banco precisa terminar em `_Test`. |
| `MSSQL_SA_PASSWORD` | `.env` na raiz (fora do git) | Senha do `sa` no Docker. |

### Criação do banco

`DatabaseInitializer` roda quando `Database:InicializarAoSubir` está ligado:

1. Cria o banco, se não existir. O nome vem da connection string, é validado por expressão regular (letras, números e `_`) e entra no SQL por `QUOTENAME`. É o único SQL montado com texto no projeto.
2. Roda, em ordem de nome, os scripts numerados de `database/` (`001_schema.sql`, `002_seed.sql`). O `demo.sql` fica de fora, porque é só de consulta.
3. Separa os lotes pelo `GO`, como o SSMS e o `sqlcmd` fazem.

Os scripts podem rodar várias vezes (`IF OBJECT_ID(...) IS NULL`). Os testes usam o mesmo inicializador para preparar o banco `LojaVendas_Test`.
