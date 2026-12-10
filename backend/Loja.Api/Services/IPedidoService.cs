using Loja.Api.DTOs;

namespace Loja.Api.Services;

public interface IPedidoService
{
    Task<IReadOnlyList<PedidoResumoResponse>> ListarAsync(FiltroPedidosRequest filtro, CancellationToken ct = default);

    Task<PedidoDetalheResponse> ObterAsync(int codPedido, CancellationToken ct = default);

    /// <summary>Abre um pedido vazio para o cliente do CNPJ informado.</summary>
    Task<PedidoDetalheResponse> CriarAsync(CriarPedidoRequest request, CancellationToken ct = default);

    // As três operações de item devolvem o pedido já atualizado (itens e total).

    Task<PedidoDetalheResponse> AdicionarItemAsync(int codPedido, AdicionarItemRequest request, CancellationToken ct = default);

    Task<PedidoDetalheResponse> AtualizarItemAsync(int codPedido, int codProduto, AtualizarItemRequest request, CancellationToken ct = default);

    Task<PedidoDetalheResponse> RemoverItemAsync(int codPedido, int codProduto, CancellationToken ct = default);
}
