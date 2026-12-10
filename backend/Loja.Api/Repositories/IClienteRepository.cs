using Loja.Api.Models;

namespace Loja.Api.Repositories;

public interface IClienteRepository
{
    Task<IReadOnlyList<Cliente>> ListarAsync(CancellationToken ct = default);

    Task<Cliente?> ObterPorIdAsync(int codCliente, CancellationToken ct = default);

    /// <param name="cnpj">Já normalizado: 14 caracteres, sem máscara.</param>
    Task<Cliente?> ObterPorCnpjAsync(string cnpj, CancellationToken ct = default);

    /// <exception cref="Exceptions.ConflitoException">Já existe cliente com o mesmo CNPJ.</exception>
    Task<Cliente> CriarAsync(string cnpj, string nome, string email, CancellationToken ct = default);
}
