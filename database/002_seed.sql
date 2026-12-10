/*
    Dados iniciais: o cenário do enunciado.

    João da Silva quer 2 monitores e 1 teclado USB.
    O estoque tem 5 monitores e 0 teclados USB.

    Pode rodar mais de uma vez: só insere o que ainda não existe.
    O CNPJ é fictício, mas tem dígitos verificadores válidos.
*/

IF NOT EXISTS (SELECT 1 FROM dbo.Cliente WHERE CNPJ = '11222333000181')
    INSERT INTO dbo.Cliente (CNPJ, Nome, Email)
    VALUES ('11222333000181', N'João da Silva', N'joao.silva@example.com');

IF NOT EXISTS (SELECT 1 FROM dbo.Produto WHERE Nome = N'Monitor')
    INSERT INTO dbo.Produto (Nome, Preco, Estoque)
    VALUES (N'Monitor', 899.90, 5);

IF NOT EXISTS (SELECT 1 FROM dbo.Produto WHERE Nome = N'Teclado USB')
    INSERT INTO dbo.Produto (Nome, Preco, Estoque)
    VALUES (N'Teclado USB', 79.90, 0);
