using System.Data.Common;
using Dapper;
using Microsoft.Data.SqlClient;

namespace Loja.Api.Data;

public sealed class DbSession(string connectionString) : IDbSession, IAsyncDisposable
{
    private SqlConnection? _conexao;
    private DbTransaction? _transacao;

    public async Task<DbConnection> ObterConexaoAsync(CancellationToken ct = default)
    {
        if (_conexao is null)
        {
            // Abre só quando alguém precisa. O pool do driver reaproveita a conexão física.
            _conexao = new SqlConnection(connectionString);
            await _conexao.OpenAsync(ct);
        }

        return _conexao;
    }

    public CommandDefinition Comando(string sql, object? parametros = null, CancellationToken ct = default)
        => new(sql, parametros, _transacao, cancellationToken: ct);

    public async Task<T> EmTransacaoAsync<T>(Func<Task<T>> operacao, CancellationToken ct = default)
    {
        if (_transacao is not null)
        {
            throw new InvalidOperationException("Já existe uma transação aberta nesta sessão.");
        }

        var conexao = await ObterConexaoAsync(ct);
        _transacao = await conexao.BeginTransactionAsync(ct);

        try
        {
            var resultado = await operacao();
            await _transacao.CommitAsync(ct);
            return resultado;
        }
        catch
        {
            await DesfazerSemMascararErroAsync();
            throw;
        }
        finally
        {
            await _transacao.DisposeAsync();
            _transacao = null;
        }
    }

    private async Task DesfazerSemMascararErroAsync()
    {
        try
        {
            await _transacao!.RollbackAsync(CancellationToken.None);
        }
        catch (Exception)
        {
            // O servidor já pode ter desfeito a transação (ex.: vítima de deadlock)
            // ou a conexão caiu. O erro que importa é o original, relançado por quem chamou.
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_transacao is not null)
        {
            await _transacao.DisposeAsync();
        }

        if (_conexao is not null)
        {
            await _conexao.DisposeAsync();
        }
    }
}
