namespace Loja.Api.Models;

public sealed class Cliente
{
    public int CodCliente { get; set; }

    /// <summary>14 caracteres, sem máscara.</summary>
    public string Cnpj { get; set; } = string.Empty;

    public string Nome { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public DateTime DataCadastro { get; set; }
}
