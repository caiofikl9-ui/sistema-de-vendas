# Banco de dados

Estrutura, regras que o próprio banco garante, como o estoque e o total ficam certos com vários vendedores ao mesmo tempo, e como acompanhar tudo pelo SSMS.

Scripts:

| Arquivo | O que faz | Quem roda |
| --- | --- | --- |
| [`database/001_schema.sql`](../database/001_schema.sql) | Cria as 4 tabelas, chaves, restrições e índices | A API ao subir em desenvolvimento, os testes, ou você com `sqlcmd` |
| [`database/002_seed.sql`](../database/002_seed.sql) | Dados do enunciado: João da Silva, 5 monitores, 0 teclados | Idem, só em desenvolvimento |
| [`database/demo.sql`](../database/demo.sql) | Consultas para acompanhar o sistema; não altera nada | Você, no SSMS |

Os dois primeiros podem rodar quantas vezes for preciso: cada objeto e cada linha só é criado se ainda não existir.

## Modelo

Igual ao diagrama do enunciado, com os tipos e as restrições escolhidos para ele.

```mermaid
erDiagram
    Cliente ||--o{ Pedido : "faz"
    Pedido ||--o{ ItensPedido : "tem"
    Produto ||--o{ ItensPedido : "aparece em"

    Cliente {
        int CodCliente PK "IDENTITY"
        char14 CNPJ UK "sem máscara, pode ter letras"
        nvarchar150 Nome
        nvarchar254 Email
        datetime2 DataCadastro "padrão SYSDATETIME()"
    }
    Produto {
        int CodProduto PK "IDENTITY"
        nvarchar150 Nome
        decimal182 Preco "CHECK >= 0"
        int Estoque "CHECK >= 0"
    }
    Pedido {
        int CodPedido PK "IDENTITY"
        int CodCliente FK
        datetime2 DataPedido "padrão SYSDATETIME()"
        decimal182 ValorTotal "padrão 0, CHECK >= 0"
    }
    ItensPedido {
        int CodPedido PK,FK
        int CodProduto PK,FK
        int Quantidade "CHECK > 0"
        decimal182 PrecoUnitario "CHECK >= 0"
    }
```

### Por que cada tipo

| Coluna | Tipo | Motivo |
| --- | --- | --- |
| `CNPJ` | `CHAR(14)` | Tamanho fixo e sem máscara. Não é número: desde julho de 2026 o CNPJ pode ter letras (IN RFB 2.229/2024), e zero à esquerda conta. A máscara é assunto da tela. |
| `Nome` | `NVARCHAR(150)` | `N` para acento e cedilha. 150 cobre razão social longa. |
| `Email` | `NVARCHAR(254)` | 254 é o limite prático de um endereço de e-mail. |
| `Preco`, `PrecoUnitario`, `ValorTotal` | `DECIMAL(18,2)` | Dinheiro nunca em `float`: 0,1 + 0,2 precisa dar 0,30. Duas casas, como o real. |
| `Estoque`, `Quantidade` | `INT` | Unidades inteiras. A API limita a 1.000.000 por operação. |
| `DataCadastro`, `DataPedido` | `DATETIME2(0)` | Precisão de segundo, faixa maior que `DATETIME` e sem o arredondamento de 3 ms do tipo antigo. |
| Chaves `Cod*` | `INT IDENTITY(1,1)` | O banco gera o código. O cliente da API nunca escolhe o próprio código. |

### Restrições

O código valida tudo antes, mas o banco é a última barreira. Se um dia o código errar, o banco recusa em vez de gravar lixo.

| Restrição | Tabela | Garante |
| --- | --- | --- |
| `PK_Cliente`, `PK_Produto`, `PK_Pedido` | todas | Um código por linha |
| `PK_ItensPedido (CodPedido, CodProduto)` | ItensPedido | O mesmo produto aparece uma vez só em cada pedido. Adicionar de novo soma a quantidade. |
| `UQ_Cliente_CNPJ` | Cliente | Dois clientes nunca têm o mesmo CNPJ. A API não faz `SELECT` antes do `INSERT` para checar: tenta inserir, e se o banco recusar (erro 2627 ou 2601) responde 409. Assim não há janela entre a checagem e a gravação. |
| `FK_Pedido_Cliente` | Pedido | Pedido só existe para cliente cadastrado |
| `FK_ItensPedido_Pedido`, `FK_ItensPedido_Produto` | ItensPedido | Item só existe para pedido e produto que existem |
| `CK_Produto_Estoque (Estoque >= 0)` | Produto | Estoque nunca fica negativo, nem com erro no código |
| `CK_Produto_Preco`, `CK_ItensPedido_PrecoUnitario`, `CK_Pedido_ValorTotal` | várias | Nenhum valor em dinheiro negativo |
| `CK_ItensPedido_Quantidade (Quantidade > 0)` | ItensPedido | Item com zero unidades não existe; para tirar, remove |

### Índices

| Índice | Para quê |
| --- | --- |
| `IX_Pedido_DataPedido (DataPedido DESC)` | Filtro por data e ordem da tela inicial (mais recente primeiro) |
| `IX_Pedido_CodCliente` | Junção de pedido com cliente e filtro por cliente |
| `IX_ItensPedido_CodProduto` | Busca de itens por produto. A chave primária já cobre a busca por pedido. |
| `UQ_Cliente_CNPJ` | Além de garantir unicidade, serve à busca por CNPJ ao abrir pedido |

## Regras de negócio no banco

### Estoque: checar e baixar no mesmo comando

O enunciado diz que um produto só entra no pedido se a quantidade pedida estiver em estoque. A forma ingênua tem um furo:

```sql
-- ERRADO: entre a leitura e a gravação, outro vendedor pode levar a mesma unidade
SELECT Estoque FROM dbo.Produto WHERE CodProduto = 1;   -- lê 1
-- (o código confere: 1 >= 1, ok)
UPDATE dbo.Produto SET Estoque = Estoque - 1 WHERE CodProduto = 1;
```

Dois vendedores leem 1 ao mesmo tempo, os dois passam na conferência, e o estoque vai a -1. O sistema faz a conferência e a baixa num comando só (`ProdutoRepository.BaixarEstoqueAsync`):

```sql
UPDATE dbo.Produto
   SET Estoque = Estoque - @Quantidade
 WHERE CodProduto = @CodProduto
   AND Estoque >= @Quantidade;
```

- Se havia estoque, uma linha é afetada e a venda segue.
- Se não havia, nenhuma linha é afetada. O serviço lança `EstoqueInsuficienteException`, a transação é desfeita (inclusive o item já gravado) e a API responde 422.
- Se dois vendedores disputarem a última unidade, o segundo `UPDATE` espera a trava do primeiro, relê a linha já com 0 e não afeta nada.

O teste `Dois_vendedores_disputando_a_ultima_unidade_so_um_leva` dispara as duas vendas ao mesmo tempo e confere que só uma passa.

### Quando o estoque baixa e volta

O diagrama não tem coluna de status no pedido, então não existe um momento de "finalizar". A regra escolhida:

| Ação na tela | Efeito no estoque |
| --- | --- |
| Incluir produto | Baixa a quantidade |
| Incluir de novo o mesmo produto | Baixa a nova quantidade e soma no item |
| Aumentar a quantidade de 2 para 5 | Baixa só a diferença (3) |
| Diminuir de 5 para 2 | Devolve a diferença (3) |
| Remover o item | Devolve tudo o que estava no item |

A quantidade antiga sai do próprio comando que grava a nova, com `OUTPUT deleted.Quantidade`. Assim o cálculo da diferença usa o valor que estava gravado naquele instante, sem uma leitura separada antes:

```sql
UPDATE dbo.ItensPedido
   SET Quantidade = @Quantidade, PrecoUnitario = @PrecoUnitario
OUTPUT deleted.Quantidade
 WHERE CodPedido = @CodPedido AND CodProduto = @CodProduto;
```

Consequência conhecida: um pedido abandonado segura estoque. Em produção caberia um status no pedido e um prazo de reserva.

### Total do pedido: sempre a soma dos itens

`ValorTotal` está no diagrama, então é gravado. Para nunca divergir dos itens, ele é recalculado no banco, na mesma transação de cada mudança:

```sql
UPDATE dbo.Pedido
   SET ValorTotal = COALESCE(
           (SELECT SUM(i.Quantidade * i.PrecoUnitario)
              FROM dbo.ItensPedido i
             WHERE i.CodPedido = @CodPedido), 0)
 WHERE CodPedido = @CodPedido;
```

O front mostra o total mudando enquanto o usuário digita, mas é só uma prévia. Quem grava é o servidor. A consulta 4 do `demo.sql` confere que nenhum pedido tem total diferente da soma dos itens.

### Preço unitário: a foto do preço na venda

`PrecoUnitario` nasce do preço atual do produto e fica gravado no item. Pode ser alterado no pedido (desconto, negociação). Mudar o preço do produto depois não altera pedidos antigos. Quando o mesmo produto é incluído de novo, só a quantidade soma; o preço negociado continua.

## Transações e concorrência

Cada alteração de item (incluir, alterar, remover) roda numa transação, nesta ordem:

1. `SELECT ... FROM Pedido WITH (UPDLOCK, ROWLOCK)` trava a linha do pedido. Duas alterações no mesmo pedido passam uma de cada vez. Se o pedido não existe, 404.
2. Grava o item (`ItensPedido`).
3. Mexe no estoque (`Produto`).
4. Recalcula o total (`Pedido`).
5. `COMMIT`.
6. Fora da transação, lê o pedido completo para devolver à tela.

Por que essa ordem:

- **Sempre a mesma ordem de travas** (Pedido, ItensPedido, Produto). Duas transações que pegam travas na mesma ordem não fecham ciclo uma com a outra.
- **O `UPDLOCK` no passo 1** evita que duas abas no mesmo pedido gravem o item ao mesmo tempo. Sem ele, o `UPDATE ... IF @@ROWCOUNT = 0 INSERT` de duas requisições poderia tentar inserir o mesmo item duas vezes.
- **A leitura do pedido completo fica fora da transação (passo 6).** Ela junta `ItensPedido` com `Produto` e pede trava de leitura nos produtos dos outros itens. Dentro da transação, isso fechava um ciclo: o vendedor A segurava o produto P e esperava o Q; o vendedor B segurava o Q e esperava o P. O SQL Server derrubava um dos dois com o erro 1205 (deadlock). Esse defeito apareceu na revisão de segurança, e o teste `Pedidos_que_dividem_produtos_alterados_ao_mesmo_tempo_nao_travam` o reproduz: falhava 3 vezes em 3 com o código antigo, e passa com o atual.

Se ainda assim o SQL Server escolher uma transação como vítima de deadlock, a API responde 409 "Operação concorrente", e nada fica pela metade, porque a transação inteira é desfeita.

### O nível de isolamento

O padrão do SQL Server, `READ COMMITTED`, sem `READ_COMMITTED_SNAPSHOT`. As garantias vêm do `UPDATE` atômico, do `UPDLOCK` no pedido e das restrições `CHECK`, não de um isolamento mais alto. `SERIALIZABLE` resolveria por força bruta, travando faixas inteiras, e derrubaria a concorrência sem necessidade.

## As consultas da API

Todo SQL fica nos repositórios, sempre com parâmetros (`@Nome`, `@CodPedido`). Nenhum valor vindo do usuário é colado no texto do SQL.

| Consulta | Onde | Destaque |
| --- | --- | --- |
| Listar pedidos com filtros | `PedidoRepository.ListarAsync` | Filtros opcionais no padrão `@Param IS NULL OR ...`, com `OPTION (RECOMPILE)` para o plano usar só os filtros preenchidos. Período com fim exclusivo (`< dia seguinte`), para incluir o último dia inteiro. |
| Filtro por nome ou CNPJ | idem | `LIKE` com `ESCAPE '\'`: se o usuário digitar `%`, `_` ou `[`, vale como texto comum, não como curinga. O CNPJ digitado com máscara (`11.222`) é normalizado e casa com o gravado sem máscara. |
| Detalhe do pedido | `PedidoRepository.ObterDetalheAsync` | Três consultas num envio só (`QueryMultipleAsync`): pedido, cliente e itens com o nome do produto. |
| Cadastrar | `ClienteRepository.CriarAsync`, `ProdutoRepository.CriarAsync` | `OUTPUT inserted.*` devolve a linha criada, com código e data gerados, sem uma segunda consulta. |
| Buscar por CNPJ | `ClienteRepository` | O parâmetro vai como `DbString` (`CHAR(14)`, não Unicode), do mesmo tipo da coluna. Com o tipo errado (`NVARCHAR`), o SQL Server converteria a coluna e deixaria de usar o índice. |
| Incluir item | `PedidoRepository.AdicionarOuSomarItemAsync` | `UPDATE` que soma; se nenhuma linha mudou, `INSERT`. |

## Acompanhando pelo SSMS

Conecte em `localhost` com autenticação do Windows (ou `localhost,14333` com o usuário `sa`, no Docker), banco `LojaVendas`. Para ver o diagrama: no Pesquisador de Objetos, `LojaVendas` → Diagramas de Banco de Dados → Novo diagrama → adicione as 4 tabelas.

O [`database/demo.sql`](../database/demo.sql) tem 7 blocos para rodar um de cada vez (selecione e F5):

| Bloco | Mostra |
| --- | --- |
| 1 | Estoque atual. Rode antes e depois de incluir um item na tela. |
| 2 | Pedidos com o cliente e o total gravado |
| 3 | Itens de cada pedido com subtotal |
| 4 | Prova de consistência: pedidos cujo total difere da soma dos itens (deve voltar vazio) |
| 5 | As regras que o banco garante (chaves, UNIQUE, CHECK), lidas do catálogo `sys.objects` |
| 6 | CNPJ repetido sendo recusado pelo banco (erro 2627), em transação que termina em `ROLLBACK` |
| 7 | Estoque negativo sendo recusado pelo `CHECK` (erro 547), também com `ROLLBACK` |

Roteiro sugerido, com a tela e o SSMS lado a lado:

1. Bloco 1: Monitor com 5, Teclado USB com 0.
2. Na tela, abra um pedido para o CNPJ `11.222.333/0001-81` e inclua 2 monitores.
3. Blocos 1, 2 e 3: estoque 3, pedido com R$ 1.799,80, um item com 2 unidades a R$ 899,90.
4. Na tela, tente incluir 1 teclado: recusado. Rode o bloco 1 de novo: nada mudou.
5. Bloco 4: vazio, o total bate com os itens.
6. Blocos 6 e 7: o banco recusando o que o código já recusa, como segunda barreira.

## Recriar o banco do zero

```bash
sqlcmd -S localhost -E -C -Q "DROP DATABASE IF EXISTS LojaVendas; CREATE DATABASE LojaVendas"
sqlcmd -S localhost -E -C -d LojaVendas -f 65001 -i database/001_schema.sql
sqlcmd -S localhost -E -C -d LojaVendas -f 65001 -i database/002_seed.sql
```

`-f 65001` lê os scripts em UTF-8, para "João" não virar "JoÃ£o". Se a API estiver rodando, pare antes: o `DROP` falha com conexões abertas. Outra opção é só apagar o banco e subir a API, que recria tudo.
