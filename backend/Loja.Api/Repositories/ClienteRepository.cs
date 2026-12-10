using Dapper;
using Loja.Api.Data;
using Loja.Api.Exceptions;
using Loja.Api.Models;
using Loja.Api.Validation;
using Microsoft.Data.SqlClient;

namespace Loja.Api.Repositories;

public sealed class ClienteRepository(IDbSession sessao) : IClienteRepository
{
    private const string Colunas = "CodCliente, CNPJ, Nome, Email, DataCadastro";

    // Números de erro do SQL Server para violação de UNIQUE (constraint e índice).
    private const int ErroChaveDuplicada = 2627;
    private const int ErroIndiceUnicoDuplicado = 2601;

    public async Task<IReadOnlyList<Cliente>> ListarAsync(CancellationToken ct = default)
    {
        const string sql = $"SELECT {Colunas} FROM dbo.Cliente ORDER BY Nome;";

        var conexao = await sessao.ObterConexaoAsync(ct);
        return (await conexao.QueryAsync<Cliente>(sessao.Comando(sql, ct: ct))).AsList();
    }

    public async Task<Cliente?> ObterPorIdAsync(int codCliente, CancellationToken ct = default)
    {
        const string sql = $"SELECT {Colunas} FROM dbo.Cliente WHERE CodCliente = @CodCliente;";

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleOrDefaultAsync<Cliente>(sessao.Comando(sql, new { CodCliente = codCliente }, ct));
    }

    public async Task<Cliente?> ObterPorCnpjAsync(string cnpj, CancellationToken ct = default)
    {
        const string sql = $"SELECT {Colunas} FROM dbo.Cliente WHERE CNPJ = @Cnpj;";

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleOrDefaultAsync<Cliente>(sessao.Comando(sql, new { Cnpj = ParametroCnpj(cnpj) }, ct));
    }

    public async Task<Cliente> CriarAsync(string cnpj, string nome, string email, CancellationToken ct = default)
    {
        // OUTPUT devolve a linha gravada (código e data gerados pelo banco) sem um segundo SELECT.
        const string sql = """
            INSERT INTO dbo.Cliente (CNPJ, Nome, Email)
            OUTPUT inserted.CodCliente, inserted.CNPJ, inserted.Nome, inserted.Email, inserted.DataCadastro
            VALUES (@Cnpj, @Nome, @Email);
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);

        try
        {
            return await conexao.QuerySingleAsync<Cliente>(
                sessao.Comando(sql, new { Cnpj = ParametroCnpj(cnpj), Nome = nome, Email = email }, ct));
        }
        catch (SqlException ex) when (ex.Number is ErroChaveDuplicada or ErroIndiceUnicoDuplicado)
        {
            // Quem garante a unicidade é a constraint UQ_Cliente_CNPJ. Checar antes com SELECT
            // deixaria uma janela para dois cadastros simultâneos passarem.
            throw new ConflitoException("Já existe um cliente cadastrado com este CNPJ.");
        }
    }

    // Por padrão o Dapper manda string como NVARCHAR. Comparar a coluna CHAR(14) com NVARCHAR
    // obriga o SQL Server a converter a coluna e descartar o índice único. Aqui o parâmetro
    // vai com o mesmo tipo da coluna.
    private static DbString ParametroCnpj(string cnpj)
        => new() { Value = cnpj, IsAnsi = true, IsFixedLength = true, Length = Cnpj.Tamanho };
}
