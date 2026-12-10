/*
    Consultas para acompanhar o sistema direto no banco durante uma demonstração.
    Rode um bloco de cada vez (selecione e F5 no SSMS). Nada aqui altera dados:
    os dois testes de constraint rodam em transação e terminam em ROLLBACK.

    sqlcmd -S localhost -E -C -d LojaVendas -f 65001 -i database/demo.sql
*/

-- 1. Estoque atual. Rode antes e depois de adicionar um item na tela.
SELECT CodProduto, Nome, Preco, Estoque
  FROM dbo.Produto
 ORDER BY Nome;

-- 2. Pedidos com o cliente. ValorTotal é gravado pelo servidor a cada mudança nos itens.
SELECT p.CodPedido, p.DataPedido, c.Nome AS Cliente, c.CNPJ, p.ValorTotal
  FROM dbo.Pedido p
  JOIN dbo.Cliente c ON c.CodCliente = p.CodCliente
 ORDER BY p.DataPedido DESC;

-- 3. Itens de cada pedido. PrecoUnitario é o preço da venda, não o preço atual do produto.
SELECT i.CodPedido, pr.Nome AS Produto, i.Quantidade, i.PrecoUnitario,
       i.Quantidade * i.PrecoUnitario AS Subtotal
  FROM dbo.ItensPedido i
  JOIN dbo.Produto pr ON pr.CodProduto = i.CodProduto
 ORDER BY i.CodPedido, pr.Nome;

-- 4. Prova de consistência: o total gravado é igual à soma dos itens? (deve voltar vazio)
SELECT p.CodPedido, p.ValorTotal AS TotalGravado, COALESCE(s.Soma, 0) AS SomaDosItens
  FROM dbo.Pedido p
  OUTER APPLY (SELECT SUM(i.Quantidade * i.PrecoUnitario) AS Soma
                 FROM dbo.ItensPedido i
                WHERE i.CodPedido = p.CodPedido) s
 WHERE p.ValorTotal <> COALESCE(s.Soma, 0);

-- 5. As regras que o próprio banco garante (chaves, UNIQUE e CHECK).
SELECT t.name AS Tabela, c.name AS Regra, c.type_desc AS Tipo
  FROM sys.objects c
  JOIN sys.tables t ON t.object_id = c.parent_object_id
 WHERE c.type IN ('PK', 'F', 'UQ', 'C')
 ORDER BY t.name, c.type_desc, c.name;

-- 6. CNPJ repetido: o banco recusa (erro 2627). A API devolve 409 para este caso.
BEGIN TRANSACTION;
BEGIN TRY
    INSERT INTO dbo.Cliente (CNPJ, Nome, Email)
    SELECT TOP (1) CNPJ, N'Cópia', N'copia@example.com' FROM dbo.Cliente;
    PRINT 'Inseriu (não deveria, a menos que a tabela esteja vazia).';
END TRY
BEGIN CATCH
    PRINT CONCAT('Recusado pelo banco. Erro ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;
ROLLBACK TRANSACTION;

-- 7. Estoque negativo: o CHECK recusa (erro 547), mesmo que o código errasse.
BEGIN TRANSACTION;
BEGIN TRY
    UPDATE dbo.Produto SET Estoque = -1;
    PRINT 'Atualizou (não deveria, a menos que a tabela esteja vazia).';
END TRY
BEGIN CATCH
    PRINT CONCAT('Recusado pelo banco. Erro ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;
ROLLBACK TRANSACTION;
