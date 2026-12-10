using System.Text.RegularExpressions;
using Dapper;
using Microsoft.Data.SqlClient;

namespace Loja.Api.Data;

/// <summary>
/// Cria o banco (se não existir) e roda os scripts da pasta /database em ordem de nome.
/// Os scripts podem rodar várias vezes. Serve para subir o projeto do zero em
/// desenvolvimento e para preparar o banco de testes.
/// </summary>
public sealed partial class DatabaseInitializer(string connectionString, ILogger<DatabaseInitializer> logger)
{
    private const string SufixoSeed = "_seed.sql";

    [GeneratedRegex(@"^[A-Za-z0-9_]{1,100}$")]
    private static partial Regex NomeDeBancoValido();

    // "GO" não é SQL: é o separador de lotes do sqlcmd e do SSMS.
    [GeneratedRegex(@"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)]
    private static partial Regex SeparadorDeLote();

    // Só os scripts numerados (001_, 002_...) montam o banco. Os outros, como o demo.sql, são de consulta.
    [GeneratedRegex(@"^\d{3}_.+\.sql$", RegexOptions.IgnoreCase)]
    private static partial Regex ScriptNumerado();

    public async Task InicializarAsync(bool aplicarSeed, CancellationToken ct = default)
    {
        await CriarBancoSeNaoExistirAsync(ct);

        var pasta = Path.Combine(AppContext.BaseDirectory, "database");
        var scripts = Directory.Exists(pasta)
            ? Directory.GetFiles(pasta, "*.sql")
                .Where(caminho => ScriptNumerado().IsMatch(Path.GetFileName(caminho)))
                .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase)
                .ToList()
            : [];

        if (scripts.Count == 0)
        {
            throw new InvalidOperationException($"Nenhum script SQL encontrado em '{pasta}'.");
        }

        await using var conexao = new SqlConnection(connectionString);
        await conexao.OpenAsync(ct);

        foreach (var caminho in scripts)
        {
            var nome = Path.GetFileName(caminho);

            if (!aplicarSeed && nome.EndsWith(SufixoSeed, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var conteudo = await File.ReadAllTextAsync(caminho, ct);

            foreach (var lote in SeparadorDeLote().Split(conteudo).Where(l => !string.IsNullOrWhiteSpace(l)))
            {
                await conexao.ExecuteAsync(new CommandDefinition(lote, cancellationToken: ct));
            }

            logger.LogInformation("Script de banco aplicado: {Script}", nome);
        }
    }

    private async Task CriarBancoSeNaoExistirAsync(CancellationToken ct)
    {
        var builder = new SqlConnectionStringBuilder(connectionString);
        var banco = builder.InitialCatalog;

        // O nome do banco entra em SQL dinâmico (CREATE DATABASE não aceita parâmetro),
        // então só passam letras, números e sublinhado. QUOTENAME é a segunda barreira.
        if (!NomeDeBancoValido().IsMatch(banco))
        {
            throw new InvalidOperationException(
                "A connection string precisa informar um banco com nome simples (letras, números e _).");
        }

        builder.InitialCatalog = "master";

        await using var master = new SqlConnection(builder.ConnectionString);
        await master.OpenAsync(ct);

        const string sql = """
            IF DB_ID(@Banco) IS NULL
            BEGIN
                DECLARE @Sql NVARCHAR(300) = N'CREATE DATABASE ' + QUOTENAME(@Banco);
                EXEC (@Sql);
            END;
            """;

        await master.ExecuteAsync(new CommandDefinition(sql, new { Banco = banco }, cancellationToken: ct));
    }
}
