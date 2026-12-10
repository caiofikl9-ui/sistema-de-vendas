using System.Data.Common;
using Dapper;

namespace Loja.Api.Data;

/// <summary>
/// Uma conexão com o banco por requisição HTTP, com a transação em curso (se houver).
/// Os repositórios usam a sessão; os serviços decidem onde a transação começa e termina.
/// </summary>
public interface IDbSession
{
    Task<DbConnection> ObterConexaoAsync(CancellationToken ct = default);

    /// <summary>Monta o comando do Dapper já preso à transação em curso.</summary>
    CommandDefinition Comando(string sql, object? parametros = null, CancellationToken ct = default);

    /// <summary>
    /// Roda a operação dentro de uma transação: confirma se terminar bem,
    /// desfaz tudo se lançar exceção.
    /// </summary>
    Task<T> EmTransacaoAsync<T>(Func<Task<T>> operacao, CancellationToken ct = default);
}
