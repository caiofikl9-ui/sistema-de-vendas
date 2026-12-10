using Loja.Api.Models;

namespace Loja.Api.Repositories;

public interface IProdutoRepository
{
    Task<IReadOnlyList<Produto>> ListarAsync(CancellationToken ct = default);

    Task<Produto?> ObterPorIdAsync(int codProduto, CancellationToken ct = default);

    Task<Produto> CriarAsync(string nome, decimal preco, int estoque, CancellationToken ct = default);

    /// <summary>
    /// Tira a quantidade do estoque, se houver. Checa e baixa em um único comando.
    /// </summary>
    /// <returns><c>false</c> se o estoque não cobre a quantidade (nada é alterado).</returns>
    Task<bool> BaixarEstoqueAsync(int codProduto, int quantidade, CancellationToken ct = default);

    Task DevolverEstoqueAsync(int codProduto, int quantidade, CancellationToken ct = default);
}
