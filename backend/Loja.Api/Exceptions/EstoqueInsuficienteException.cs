namespace Loja.Api.Exceptions;

/// <summary>A quantidade pedida não está disponível em estoque. Vira 422.</summary>
public sealed class EstoqueInsuficienteException(string nomeProduto, int solicitado, int disponivel)
    : RegraNegocioException(
        "Estoque insuficiente",
        $"Estoque insuficiente de \"{nomeProduto}\": solicitado {solicitado}, disponível {disponivel}.")
{
    public int Solicitado { get; } = solicitado;

    public int Disponivel { get; } = disponivel;
}
