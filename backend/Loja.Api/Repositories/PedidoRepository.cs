using Dapper;
using Loja.Api.Data;
using Loja.Api.Models;
using Loja.Api.Validation;

namespace Loja.Api.Repositories;

public sealed class PedidoRepository(IDbSession sessao) : IPedidoRepository
{
    public async Task<IReadOnlyList<PedidoResumo>> ListarAsync(
        DateTime? inicio, DateTime? fimExclusivo, string? cliente, CancellationToken ct = default)
    {
        // Filtros opcionais no padrão "@Param IS NULL OR ...". OPTION (RECOMPILE) faz o SQL Server
        // montar o plano para os filtros realmente usados, em vez de reaproveitar um plano genérico.
        const string sql = """
            SELECT p.CodPedido,
                   p.DataPedido,
                   p.ValorTotal,
                   c.CodCliente,
                   c.Nome AS NomeCliente,
                   c.CNPJ AS CnpjCliente,
                   (SELECT COUNT(*) FROM dbo.ItensPedido i WHERE i.CodPedido = p.CodPedido) AS QuantidadeItens
              FROM dbo.Pedido p
              JOIN dbo.Cliente c ON c.CodCliente = p.CodCliente
             WHERE (@Inicio IS NULL OR p.DataPedido >= @Inicio)
               AND (@FimExclusivo IS NULL OR p.DataPedido < @FimExclusivo)
               AND (@Nome IS NULL
                    OR c.Nome LIKE @Nome ESCAPE '\'
                    OR (@Cnpj IS NOT NULL AND c.CNPJ LIKE @Cnpj ESCAPE '\'))
             ORDER BY p.DataPedido DESC, p.CodPedido DESC
            OPTION (RECOMPILE);
            """;

        string? nome = null;
        string? cnpj = null;

        if (!string.IsNullOrWhiteSpace(cliente))
        {
            nome = $"%{EscaparLike(cliente.Trim())}%";

            // "11.222" digitado no filtro encontra o CNPJ gravado sem máscara.
            // Só vale como CNPJ se tiver algum dígito: o CNPJ alfanumérico pode começar com
            // letras, e sem essa regra "ab" (pedaço de nome) casaria com o CNPJ "AB...".
            var cnpjSemMascara = Cnpj.Normalizar(cliente);
            if (cnpjSemMascara.Any(char.IsAsciiDigit))
            {
                cnpj = $"{EscaparLike(cnpjSemMascara)}%";
            }
        }

        var parametros = new { Inicio = inicio, FimExclusivo = fimExclusivo, Nome = nome, Cnpj = cnpj };

        var conexao = await sessao.ObterConexaoAsync(ct);
        return (await conexao.QueryAsync<PedidoResumo>(sessao.Comando(sql, parametros, ct))).AsList();
    }

    public async Task<Pedido?> ObterDetalheAsync(int codPedido, CancellationToken ct = default)
    {
        // Três consultas em um só envio ao banco.
        const string sql = """
            SELECT CodPedido, CodCliente, DataPedido, ValorTotal
              FROM dbo.Pedido
             WHERE CodPedido = @CodPedido;

            SELECT c.CodCliente, c.CNPJ, c.Nome, c.Email, c.DataCadastro
              FROM dbo.Cliente c
              JOIN dbo.Pedido p ON p.CodCliente = c.CodCliente
             WHERE p.CodPedido = @CodPedido;

            SELECT i.CodPedido, i.CodProduto, i.Quantidade, i.PrecoUnitario, pr.Nome AS NomeProduto
              FROM dbo.ItensPedido i
              JOIN dbo.Produto pr ON pr.CodProduto = i.CodProduto
             WHERE i.CodPedido = @CodPedido
             ORDER BY pr.Nome;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        using var resultados = await conexao.QueryMultipleAsync(sessao.Comando(sql, new { CodPedido = codPedido }, ct));

        var pedido = await resultados.ReadSingleOrDefaultAsync<Pedido>();
        if (pedido is null)
        {
            return null;
        }

        pedido.Cliente = await resultados.ReadSingleAsync<Cliente>();
        pedido.Itens = (await resultados.ReadAsync<ItemPedido>()).AsList();
        return pedido;
    }

    public async Task<int> CriarAsync(int codCliente, CancellationToken ct = default)
    {
        // DataPedido e ValorTotal (0) vêm dos valores padrão da tabela.
        const string sql = """
            INSERT INTO dbo.Pedido (CodCliente)
            OUTPUT inserted.CodPedido
            VALUES (@CodCliente);
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleAsync<int>(sessao.Comando(sql, new { CodCliente = codCliente }, ct));
    }

    public async Task<bool> BloquearParaAlteracaoAsync(int codPedido, CancellationToken ct = default)
    {
        // UPDLOCK: quem chegar depois, para o mesmo pedido, espera esta transação terminar.
        // Como toda alteração de itens começa por aqui, os bloqueios seguem sempre a mesma
        // ordem (Pedido, ItensPedido, Produto). A leitura do pedido completo, que junta outros
        // produtos, roda depois do commit (ver PedidoService), para não fechar ciclo de espera.
        const string sql = """
            SELECT CodPedido
              FROM dbo.Pedido WITH (UPDLOCK, ROWLOCK)
             WHERE CodPedido = @CodPedido;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        var encontrado = await conexao.QuerySingleOrDefaultAsync<int?>(sessao.Comando(sql, new { CodPedido = codPedido }, ct));
        return encontrado.HasValue;
    }

    public async Task AdicionarOuSomarItemAsync(
        int codPedido, int codProduto, int quantidade, decimal precoUnitario, CancellationToken ct = default)
    {
        // O produto já no pedido só ganha quantidade e mantém o preço negociado.
        // Não há disputa entre o UPDATE e o INSERT: o pedido está bloqueado por esta transação.
        const string sql = """
            UPDATE dbo.ItensPedido
               SET Quantidade = Quantidade + @Quantidade
             WHERE CodPedido = @CodPedido
               AND CodProduto = @CodProduto;

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.ItensPedido (CodPedido, CodProduto, Quantidade, PrecoUnitario)
                VALUES (@CodPedido, @CodProduto, @Quantidade, @PrecoUnitario);
            """;

        var parametros = new
        {
            CodPedido = codPedido,
            CodProduto = codProduto,
            Quantidade = quantidade,
            PrecoUnitario = precoUnitario,
        };

        var conexao = await sessao.ObterConexaoAsync(ct);
        await conexao.ExecuteAsync(sessao.Comando(sql, parametros, ct));
    }

    public async Task<int?> AtualizarItemAsync(
        int codPedido, int codProduto, int quantidade, decimal precoUnitario, CancellationToken ct = default)
    {
        // OUTPUT deleted.Quantidade devolve o valor antigo no mesmo comando que grava o novo.
        const string sql = """
            UPDATE dbo.ItensPedido
               SET Quantidade = @Quantidade,
                   PrecoUnitario = @PrecoUnitario
            OUTPUT deleted.Quantidade
             WHERE CodPedido = @CodPedido
               AND CodProduto = @CodProduto;
            """;

        var parametros = new
        {
            CodPedido = codPedido,
            CodProduto = codProduto,
            Quantidade = quantidade,
            PrecoUnitario = precoUnitario,
        };

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleOrDefaultAsync<int?>(sessao.Comando(sql, parametros, ct));
    }

    public async Task<int?> RemoverItemAsync(int codPedido, int codProduto, CancellationToken ct = default)
    {
        const string sql = """
            DELETE FROM dbo.ItensPedido
            OUTPUT deleted.Quantidade
             WHERE CodPedido = @CodPedido
               AND CodProduto = @CodProduto;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        return await conexao.QuerySingleOrDefaultAsync<int?>(
            sessao.Comando(sql, new { CodPedido = codPedido, CodProduto = codProduto }, ct));
    }

    public async Task RecalcularTotalAsync(int codPedido, CancellationToken ct = default)
    {
        // O total sai sempre da soma dos itens gravados, nunca de uma conta feita fora do banco.
        const string sql = """
            UPDATE dbo.Pedido
               SET ValorTotal = COALESCE(
                       (SELECT SUM(i.Quantidade * i.PrecoUnitario)
                          FROM dbo.ItensPedido i
                         WHERE i.CodPedido = @CodPedido), 0)
             WHERE CodPedido = @CodPedido;
            """;

        var conexao = await sessao.ObterConexaoAsync(ct);
        await conexao.ExecuteAsync(sessao.Comando(sql, new { CodPedido = codPedido }, ct));
    }

    // No LIKE, % _ e [ são curingas. Se o usuário digitar um deles, vale como texto comum.
    private static string EscaparLike(string texto)
        => texto
            .Replace(@"\", @"\\")
            .Replace("%", @"\%")
            .Replace("_", @"\_")
            .Replace("[", @"\[");
}
