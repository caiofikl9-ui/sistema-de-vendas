using Dapper;
using Loja.Api.Data;
using Loja.Api.Models;

namespace Loja.Api.Repositories;

public sealed class ProdutoRepository(IDbSession sessao) : IProdutoRepository
{
    private const string Colunas = "CodProduto, Nome, Preco, Estoque";

    public async Task<IReadOnlyList<Produto>> ListarAsync(CancellationToken ct = default)
    {
        const string sql = $"SELECT {Colunas} FROM dbo.Produto ORDER BY Nome;";

        var conexao = await sessao.ObterConexaoAsync(ct);
        return (await conexao.QueryAsync<Produto>(sessao.Comando(sql, ct: ct))).AsList();
    }

    public async Task<Produto?> ObterPorIdAsync(int codProduto, CancellationToken ct = default)
    {
        const string sql = $"SELECT {Colunas} FROM dbo.Produto WHERE CodProduto = @CodProduto;";

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleOrDefaultAsync<Produto>(sessao.Comando(sql, new { CodProduto = codProduto }, ct));
    }

    public async Task<Produto> CriarAsync(string nome, decimal preco, int estoque, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.Produto (Nome, Preco, Estoque)
            OUTPUT inserted.CodProduto, inserted.Nome, inserted.Preco, inserted.Estoque
            VALUES (@Nome, @Preco, @Estoque);
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleAsync<Produto>(
            sessao.Comando(sql, new { Nome = nome, Preco = preco, Estoque = estoque }, ct));
    }

    public async Task<bool> BaixarEstoqueAsync(int codProduto, int quantidade, CancellationToken ct = default)
    {
        // A checagem (Estoque >= @Quantidade) e a baixa acontecem no mesmo comando.
        // Se dois vendedores disputarem a última unidade, o segundo UPDATE espera o primeiro,
        // relê a linha já atualizada e não afeta nenhuma. Não existe o intervalo entre
        // "ler o estoque" e "gravar o estoque" em que os dois passariam.
        const string sql = """
            UPDATE dbo.Produto
               SET Estoque = Estoque - @Quantidade
             WHERE CodProduto = @CodProduto
               AND Estoque >= @Quantidade;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        var linhasAfetadas = await conexao.ExecuteAsync(
            sessao.Comando(sql, new { CodProduto = codProduto, Quantidade = quantidade }, ct));

        return linhasAfetadas == 1;
    }

    public async Task DevolverEstoqueAsync(int codProduto, int quantidade, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Produto
               SET Estoque = Estoque + @Quantidade
             WHERE CodProduto = @CodProduto;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        await conexao.ExecuteAsync(sessao.Comando(sql, new { CodProduto = codProduto, Quantidade = quantidade }, ct));
    }
}
