/*
    Sistema de vendas - estrutura do banco (SQL Server)

    Pode rodar mais de uma vez: cada objeto só é criado se ainda não existir.
    Não há CREATE DATABASE aqui de propósito. O banco é criado antes
    (pela API ao subir em desenvolvimento, ou à mão: veja o README),
    e assim o mesmo script serve para o banco da aplicação e o de testes.
*/

IF OBJECT_ID(N'dbo.Cliente', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Cliente
    (
        CodCliente   INT IDENTITY(1,1) NOT NULL,
        -- 14 caracteres, sem máscara. CHAR e não número: o CNPJ pode ter letras
        -- desde julho de 2026 (IN RFB 2.229/2024) e zeros à esquerda contam.
        CNPJ         CHAR(14)      NOT NULL,
        Nome         NVARCHAR(150) NOT NULL,
        Email        NVARCHAR(254) NOT NULL,
        DataCadastro DATETIME2(0)  NOT NULL
            CONSTRAINT DF_Cliente_DataCadastro DEFAULT (SYSDATETIME()),

        CONSTRAINT PK_Cliente PRIMARY KEY (CodCliente),
        CONSTRAINT UQ_Cliente_CNPJ UNIQUE (CNPJ)
    );
END;

IF OBJECT_ID(N'dbo.Produto', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Produto
    (
        CodProduto INT IDENTITY(1,1) NOT NULL,
        Nome       NVARCHAR(150) NOT NULL,
        Preco      DECIMAL(18,2) NOT NULL,
        Estoque    INT           NOT NULL,

        CONSTRAINT PK_Produto PRIMARY KEY (CodProduto),
        CONSTRAINT CK_Produto_Preco CHECK (Preco >= 0),
        -- Última barreira: mesmo com erro no código, o estoque nunca fica negativo.
        CONSTRAINT CK_Produto_Estoque CHECK (Estoque >= 0)
    );
END;

IF OBJECT_ID(N'dbo.Pedido', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Pedido
    (
        CodPedido  INT IDENTITY(1,1) NOT NULL,
        CodCliente INT           NOT NULL,
        DataPedido DATETIME2(0)  NOT NULL
            CONSTRAINT DF_Pedido_DataPedido DEFAULT (SYSDATETIME()),
        -- Valor derivado da soma dos itens. É recalculado na mesma transação
        -- de cada mudança nos itens, então não diverge deles.
        ValorTotal DECIMAL(18,2) NOT NULL
            CONSTRAINT DF_Pedido_ValorTotal DEFAULT (0),

        CONSTRAINT PK_Pedido PRIMARY KEY (CodPedido),
        CONSTRAINT FK_Pedido_Cliente FOREIGN KEY (CodCliente)
            REFERENCES dbo.Cliente (CodCliente),
        CONSTRAINT CK_Pedido_ValorTotal CHECK (ValorTotal >= 0)
    );

    -- Os filtros da tela inicial são por cliente e por data.
    CREATE INDEX IX_Pedido_CodCliente ON dbo.Pedido (CodCliente);
    CREATE INDEX IX_Pedido_DataPedido ON dbo.Pedido (DataPedido DESC);
END;

IF OBJECT_ID(N'dbo.ItensPedido', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ItensPedido
    (
        CodPedido     INT           NOT NULL,
        CodProduto    INT           NOT NULL,
        Quantidade    INT           NOT NULL,
        -- Preço praticado na venda. Mudar Produto.Preco depois não altera o pedido.
        PrecoUnitario DECIMAL(18,2) NOT NULL,

        -- Chave composta: o mesmo produto aparece uma vez só em cada pedido.
        CONSTRAINT PK_ItensPedido PRIMARY KEY (CodPedido, CodProduto),
        CONSTRAINT FK_ItensPedido_Pedido FOREIGN KEY (CodPedido)
            REFERENCES dbo.Pedido (CodPedido),
        CONSTRAINT FK_ItensPedido_Produto FOREIGN KEY (CodProduto)
            REFERENCES dbo.Produto (CodProduto),
        CONSTRAINT CK_ItensPedido_Quantidade CHECK (Quantidade > 0),
        CONSTRAINT CK_ItensPedido_PrecoUnitario CHECK (PrecoUnitario >= 0)
    );

    -- A chave primária já cobre a busca por pedido. Este índice cobre a busca por produto.
    CREATE INDEX IX_ItensPedido_CodProduto ON dbo.ItensPedido (CodProduto);
END;
