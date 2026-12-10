using Loja.Api.Models;

namespace Loja.Api.Repositories;

public interface IPedidoRepository
{
    /// <param name="inicio">Inclusive. Nulo = sem limite.</param>
    /// <param name="fimExclusivo">Exclusive. Nulo = sem limite.</param>
    /// <param name="cliente">Trecho do nome ou começo do CNPJ. Nulo = todos.</param>
    Task<IReadOnlyList<PedidoResumo>> ListarAsync(
        DateTime? inicio, DateTime? fimExclusivo, string? cliente, CancellationToken ct = default);

    /// <summary>Pedido com cliente e itens, em uma ida ao banco.</summary>
    Task<Pedido?> ObterDetalheAsync(int codPedido, CancellationToken ct = default);

    /// <returns>O código do pedido criado.</returns>
    Task<int> CriarAsync(int codCliente, CancellationToken ct = default);

    /// <summary>
    /// Bloqueia a linha do pedido até o fim da transação. Duas alterações no mesmo
    /// pedido passam uma de cada vez. Precisa de transação aberta.
    /// </summary>
    /// <returns><c>false</c> se o pedido não existe.</returns>
    Task<bool> BloquearParaAlteracaoAsync(int codPedido, CancellationToken ct = default);

    /// <summary>Inclui o item ou, se o produto já está no pedido, soma a quantidade.</summary>
    Task AdicionarOuSomarItemAsync(
        int codPedido, int codProduto, int quantidade, decimal precoUnitario, CancellationToken ct = default);

    /// <returns>A quantidade que o item tinha antes, ou nulo se o item não existe.</returns>
    Task<int?> AtualizarItemAsync(
        int codPedido, int codProduto, int quantidade, decimal precoUnitario, CancellationToken ct = default);

    /// <returns>A quantidade que o item tinha, ou nulo se o item não existe.</returns>
    Task<int?> RemoverItemAsync(int codPedido, int codProduto, CancellationToken ct = default);

    /// <summary>Regrava ValorTotal com a soma de quantidade x preço unitário dos itens.</summary>
    Task RecalcularTotalAsync(int codPedido, CancellationToken ct = default);
}
