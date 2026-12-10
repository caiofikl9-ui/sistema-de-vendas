using Dapper;
using Loja.Api.Data;
using Loja.Api.Repositories;
using Loja.Api.Services;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging.Abstractions;

namespace Loja.Tests;

/// <summary>
/// Prepara um banco só de testes (LojaVendas_Test) no SQL Server local, com os mesmos
/// scripts da aplicação. A regra de estoque mora no SQL, então os testes rodam contra
/// o banco de verdade: um repositório falso não provaria nada.
///
/// Para usar outro servidor, defina a variável de ambiente LOJA_TEST_CONNECTION.
/// </summary>
public sealed class BancoFixture : IAsyncLifetime
{
    private const string ConexaoPadrao =
        "Server=localhost;Database=LojaVendas_Test;Trusted_Connection=True;TrustServerCertificate=True;";

    public string ConnectionString { get; } =
        Environment.GetEnvironmentVariable("LOJA_TEST_CONNECTION") is { Length: > 0 } definida
            ? definida
            : ConexaoPadrao;

    public async Task InitializeAsync()
    {
        var banco = new SqlConnectionStringBuilder(ConnectionString).InitialCatalog;
        if (!banco.EndsWith("_Test", StringComparison.OrdinalIgnoreCase))
        {
            // Os testes apagam todas as linhas. Esta trava impede apontar para o banco da aplicação.
            throw new InvalidOperationException($"O banco de testes precisa terminar com _Test. Recebido: '{banco}'.");
        }

        var inicializador = new DatabaseInitializer(ConnectionString, NullLogger<DatabaseInitializer>.Instance);
        await inicializador.InicializarAsync(aplicarSeed: false);
    }

    public Task DisposeAsync() => Task.CompletedTask;

    /// <summary>Apaga todas as linhas, na ordem que as chaves estrangeiras permitem.</summary>
    public async Task LimparAsync()
    {
        await using var conexao = new SqlConnection(ConnectionString);
        await conexao.ExecuteAsync("""
            DELETE FROM dbo.ItensPedido;
            DELETE FROM dbo.Pedido;
            DELETE FROM dbo.Produto;
            DELETE FROM dbo.Cliente;
            """);
    }

    /// <summary>Equivale a uma requisição HTTP: sessão de banco própria e os serviços montados sobre ela.</summary>
    public Escopo NovoEscopo() => new(ConnectionString);

    public async Task<T> ConsultarAsync<T>(string sql, object? parametros = null)
    {
        await using var conexao = new SqlConnection(ConnectionString);
        return await conexao.QuerySingleAsync<T>(sql, parametros);
    }
}

public sealed class Escopo : IAsyncDisposable
{
    private readonly DbSession _sessao;

    public Escopo(string connectionString)
    {
        _sessao = new DbSession(connectionString);

        var clientes = new ClienteRepository(_sessao);
        var produtos = new ProdutoRepository(_sessao);
        var pedidos = new PedidoRepository(_sessao);

        Clientes = new ClienteService(clientes);
        Produtos = new ProdutoService(produtos);
        Pedidos = new PedidoService(_sessao, pedidos, produtos, clientes);
    }

    public IClienteService Clientes { get; }

    public IProdutoService Produtos { get; }

    public IPedidoService Pedidos { get; }

    public ValueTask DisposeAsync() => _sessao.DisposeAsync();
}

/// <summary>
/// Todas as classes desta coleção dividem o mesmo banco, então rodam uma de cada vez.
/// Em paralelo, um teste apagaria os dados do outro.
/// </summary>
[CollectionDefinition(Nome)]
public sealed class ColecaoBanco : ICollectionFixture<BancoFixture>
{
    public const string Nome = "Banco de testes";
}
