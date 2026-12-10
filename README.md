# Sistema de Vendas

Teste técnico de Desenvolvedor Fullstack: sistema interno de vendas de uma loja, com pedidos, produtos e clientes.

- **API:** ASP.NET Core 8, em camadas (Controllers, Services, Repositories, Models, DTOs), RESTful
- **Banco:** SQL Server, com Dapper
- **Front:** Next.js 16 (App Router), TypeScript e Tailwind CSS

![Tela de pedido: dois monitores no pedido e o teclado recusado por falta de estoque](docs/imagens/pedido-editar.png)

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Camadas da API, injeção de dependência, sessão de banco, tratamento de erros, o caminho de uma venda, configuração |
| [Banco de dados](docs/banco-de-dados.md) | Modelo, tipos e restrições, regra de estoque, total, transações e concorrência, roteiro no SSMS |
| [API](docs/api.md) | As 12 rotas com exemplos, regras de validação de cada campo, códigos de erro |
| [Front](docs/frontend.md) | As cinco telas, hooks, camada de rede, componentes, máscaras, acessibilidade |
| [Segurança](docs/seguranca.md) | Controles, testes de ataque feitos, defeitos encontrados e corrigidos, OWASP Top 10, riscos que ficam |
| [Testes](docs/testes.md) | O que cada um dos 52 testes prova e o roteiro de teste manual |

## Como rodar

### Pré-requisitos

- [.NET SDK 8](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 20.9 ou mais novo](https://nodejs.org/)
- SQL Server: uma instância local **ou** Docker

### 1. Banco de dados

Escolha uma das duas opções. Nas duas, **a API cria o banco `LojaVendas`, as tabelas e os dados iniciais sozinha** na primeira vez que sobe em desenvolvimento.

**Opção A: SQL Server já instalado na máquina (autenticação do Windows)**

Não precisa configurar nada. A API usa a connection string de `backend/Loja.Api/appsettings.Development.json`:

```
Server=localhost;Database=LojaVendas;Trusted_Connection=True;TrustServerCertificate=True;
```

**Opção B: SQL Server no Docker**

```bash
cp .env.example .env        # abra o .env e defina a senha do SA
docker compose up -d
```

O contêiner escuta em `localhost,14333`. Antes de subir a API, aponte a connection string para ele (troque `<senha>` pela senha do `.env`):

```powershell
# PowerShell
$env:ConnectionStrings__Default = "Server=localhost,14333;Database=LojaVendas;User Id=sa;Password=<senha>;TrustServerCertificate=True;"
```

```bash
# bash
export ConnectionStrings__Default="Server=localhost,14333;Database=LojaVendas;User Id=sa;Password=<senha>;TrustServerCertificate=True;"
```

> A imagem é a oficial da Microsoft (`mcr.microsoft.com/mssql/server:2022-latest`). Subir o contêiner significa aceitar a licença dela (`ACCEPT_EULA=Y`).

### 2. API

```bash
cd backend/Loja.Api
dotnet run
```

- API: http://localhost:5080
- Swagger: http://localhost:5080/swagger

### 3. Front

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

Abra http://localhost:3000.

Se a API estiver em outro endereço, copie `frontend/.env.example` para `frontend/.env.local` e ajuste `NEXT_PUBLIC_API_URL`.

### Testes

```bash
cd backend
dotnet test
```

São 52 testes. Os de regra de negócio rodam contra um SQL Server de verdade, em um banco separado (`LojaVendas_Test`), criado pelos próprios testes. Por padrão usam a instância local com autenticação do Windows. Para outro servidor, defina `LOJA_TEST_CONNECTION` (o nome do banco precisa terminar em `_Test`).

### Criar o banco à mão (opcional)

```bash
sqlcmd -S localhost -E -C -Q "CREATE DATABASE LojaVendas"
sqlcmd -S localhost -E -C -d LojaVendas -f 65001 -i database/001_schema.sql
sqlcmd -S localhost -E -C -d LojaVendas -f 65001 -i database/002_seed.sql
```

## O cenário do enunciado

Os dados iniciais trazem exatamente a situação descrita: o cliente **João da Silva** (CNPJ `11.222.333/0001-81`), **5 monitores** e **0 teclados USB** em estoque.

1. Na tela inicial, clique em **Novo pedido**, escolha **João da Silva** na lista (ou digite o CNPJ `11.222.333/0001-81`) e abra o pedido.
2. Adicione **2 monitores**. O total vai a R$ 1.799,80 e o estoque cai para 3.
3. Tente adicionar **1 teclado USB**. O sistema recusa: *Estoque insuficiente de "Teclado USB": solicitado 1, disponível 0.* O pedido e o total não mudam.
4. Altere a quantidade ou o preço unitário do monitor. O total acompanha enquanto você digita, e a linha mostra "Não salvo" até você apertar Enter, clicar em Salvar ou sair da linha.
5. Remova o item. O sistema pede confirmação e devolve as unidades ao estoque.

O arquivo `database/demo.sql` tem as consultas para acompanhar esses passos direto no banco.

## Telas

| Rota | Tela |
| --- | --- |
| `/` | Listagem de pedidos, filtros por cliente e data, modal de novo pedido |
| `/pedidos/[id]/editar` | Tela de pedido: produtos, itens e total sempre visível |
| `/pedidos/[id]` | Detalhamento do pedido |
| `/produtos/novo` | Cadastro de produtos |
| `/clientes/novo` | Cadastro de clientes |

## API

| Método | Rota | O que faz |
| --- | --- | --- |
| GET | `/api/clientes?cnpj=` | Lista clientes (ou busca por CNPJ) |
| GET | `/api/clientes/{id}` | Um cliente |
| POST | `/api/clientes` | Cadastra cliente |
| GET | `/api/produtos` | Lista produtos |
| GET | `/api/produtos/{id}` | Um produto |
| POST | `/api/produtos` | Cadastra produto |
| GET | `/api/pedidos?cliente=&dataInicio=&dataFim=` | Lista pedidos com filtros |
| GET | `/api/pedidos/{id}` | Pedido com cliente e itens |
| POST | `/api/pedidos` | Abre pedido para o CNPJ informado |
| POST | `/api/pedidos/{id}/itens` | Inclui produto e baixa o estoque |
| PUT | `/api/pedidos/{id}/itens/{codProduto}` | Altera quantidade e preço unitário |
| DELETE | `/api/pedidos/{id}/itens/{codProduto}` | Remove o item e devolve o estoque |

Erros saem no formato ProblemDetails (RFC 9457), com mensagem em português:

| Status | Quando |
| --- | --- |
| 400 | Dado inválido (campo vazio, CNPJ com dígito errado, preço com 3 casas, JSON malformado) |
| 404 | Pedido, cliente ou item não encontrado |
| 409 | CNPJ já cadastrado |
| 413 | Corpo da requisição acima de 1 MB |
| 422 | Regra de negócio: estoque insuficiente, cliente não cadastrado |

As três rotas de item devolvem o pedido já atualizado, para a tela não precisar de uma segunda chamada.

## Estrutura

```
backend/
  Loja.Api/
    Controllers/     rotas HTTP, sem regra de negócio
    Services/        regras: estoque, total, validação de CNPJ
    Repositories/    SQL com Dapper, sempre parametrizado
    Models/          entidades do banco
    DTOs/            entrada e saída da API
    Data/            sessão de banco (conexão + transação) e criação do banco
    Exceptions/      erros de domínio, cada um com seu status HTTP
    Middleware/      conversão de exceção em ProblemDetails
    Validation/      regra do CNPJ
  Loja.Tests/        xUnit
database/            001_schema.sql, 002_seed.sql, demo.sql
frontend/
  app/               uma rota por tela (App Router)
  components/ui/     Button, Input, Modal, Toast, DataTable...
  components/        telas, por assunto (pedidos, produtos, clientes)
  hooks/             useConsulta, usePedido, useValorComAtraso
  lib/api/           camada de rede (fetch em um lugar só)
  lib/format/        máscaras de CNPJ, moeda e data
```

## Decisões

O enunciado deixa alguns pontos em aberto. O que foi decidido e por quê:

**O pedido nasce vazio no modal e os itens entram um a um pela API.** O texto pede que o sistema atualize o total a cada inclusão, remoção ou alteração, e o diagrama guarda `ValorTotal` no pedido. Um carrinho montado só no navegador e gravado no fim não exercitaria essa regra no servidor.

**O estoque baixa quando o item entra no pedido e volta quando sai.** O diagrama não tem coluna de status, então não existe um momento de "finalizar". A consequência é que um pedido abandonado segura estoque (ver Limitações).

**A checagem de estoque e a baixa são um comando só:**

```sql
UPDATE dbo.Produto
   SET Estoque = Estoque - @Quantidade
 WHERE CodProduto = @CodProduto
   AND Estoque >= @Quantidade;
```

Se nenhuma linha for afetada, não havia estoque e a transação é desfeita. Não existe o intervalo entre "ler o estoque" e "gravar o estoque" em que dois vendedores levariam a mesma unidade. Há um teste que dispara duas vendas simultâneas da última unidade e confere que só uma passa.

**Cada alteração de item roda em uma transação**, que começa bloqueando a linha do pedido (`UPDLOCK`). Duas alterações no mesmo pedido passam uma de cada vez, sempre na mesma ordem de bloqueio (Pedido, ItensPedido, Produto), o que evita deadlock entre elas.

**`ValorTotal` é sempre recalculado no banco** (`SUM(Quantidade * PrecoUnitario)`), na mesma transação que mexe no item. O front mostra o total ao vivo enquanto o usuário digita, mas quem grava é o servidor.

**`PrecoUnitario` é a foto do preço na hora da venda.** Nasce do preço do produto e pode ser alterado no pedido. Mudar o preço do produto depois não altera pedidos antigos.

**O mesmo produto aparece uma vez por pedido** (chave primária composta do diagrama). Adicionar de novo soma a quantidade.

**CNPJ alfanumérico.** Desde julho de 2026 o CNPJ pode ter letras (IN RFB 2.229/2024). A coluna é `CHAR(14)`, gravada sem máscara, e a validação usa o módulo 11 com o valor ASCII menos 48, que continua aceitando os CNPJs só numéricos. A unicidade é garantida pela constraint `UNIQUE` do banco, não por um `SELECT` antes do `INSERT`.

**Dapper sem ferramenta de migração.** Os scripts de `database/` podem rodar várias vezes (`IF OBJECT_ID(...) IS NULL`) e a API os aplica ao subir em desenvolvimento. Não há tabela de controle de migração, para o banco ficar igual ao diagrama.

**Além do diagrama**, o schema tem `CHECK` (estoque e valores nunca negativos, quantidade maior que zero) e índices para os filtros da tela inicial.

**No front**, todo estado é gerenciado com hooks. `useConsulta` cuida de buscar, cancelar e recarregar; `usePedido` concentra o estado da tela de pedido e enfileira as alterações para as respostas chegarem na ordem. Toda chamada HTTP passa por `lib/api/http.ts`.

## Segurança

- SQL sempre parametrizado (Dapper). O único SQL dinâmico é o `CREATE DATABASE`, com o nome validado e passado por `QUOTENAME`.
- Entrada validada no servidor (anotações nos DTOs e regras nos serviços). A validação do front é só para avisar antes. Nomes são medidos sem os espaços das pontas e recusam caracteres invisíveis; dinheiro com mais de 2 casas é recusado, não arredondado.
- Corpo de requisição limitado a 1 MB. Erro de JSON sai como "Formato inválido.", sem nome de tipo interno.
- CORS restrito à origem do front (`Cors:Origens`).
- Cabeçalhos: `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`. Fora de desenvolvimento, HSTS e redirecionamento para HTTPS.
- Erro inesperado vai para o log com detalhes e sai para o cliente com texto genérico. A API não anuncia o servidor (sem cabeçalho `Server`).
- Nenhuma senha no repositório. A do Docker fica no `.env`, ignorado pelo git.
- Swagger só em desenvolvimento.

## Limitações conhecidas

- **Sem login.** O enunciado não pede autenticação. Como está, quem alcança a API pode usá-la; não é para expor na internet.
- **Pedido abandonado segura estoque.** Em produção caberia um status no pedido e prazo de reserva.
- **Sem paginação** na listagem de pedidos.
- **Sem exclusão ou edição** de pedido, produto e cliente, que o enunciado não pede.
- **O usuário do banco é administrador** nos dois caminhos de desenvolvimento (sua conta do Windows ou o `sa` do Docker). Em produção a API usaria um usuário com permissão só nas quatro tabelas.
- **Duas abas no mesmo pedido.** A alteração de item manda quantidade e preço inteiros. Se duas pessoas editarem o mesmo item ao mesmo tempo, vale a última; o estoque continua certo. Em produção caberia um controle de versão (`rowversion`) com resposta 409.
- **Sem limite de requisições** por cliente e `AllowedHosts` aberto. Antes de publicar: rate limiter do ASP.NET e o domínio real em `AllowedHosts`.
- **HTTPS e HSTS** estão configurados para fora de desenvolvimento, mas não foram testados atrás de um certificado real.
