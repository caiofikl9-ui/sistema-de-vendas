using System.ComponentModel.DataAnnotations;

namespace Loja.Api.DTOs;

public sealed class CriarClienteRequest
{
    /// <summary>Com ou sem máscara. O dígito verificador é conferido no serviço.</summary>
    [Required(ErrorMessage = "Informe o CNPJ.")]
    [StringLength(18, ErrorMessage = "O CNPJ tem 14 caracteres (18 com a máscara).")]
    public string Cnpj { get; set; } = string.Empty;

    [Required(ErrorMessage = "Informe o nome.")]
    [StringLength(150, MinimumLength = 2, ErrorMessage = "O nome deve ter de 2 a 150 caracteres.")]
    public string Nome { get; set; } = string.Empty;

    [Required(ErrorMessage = "Informe o e-mail.")]
    [StringLength(254, ErrorMessage = "O e-mail deve ter no máximo 254 caracteres.")]
    [EmailAddress(ErrorMessage = "Informe um e-mail válido.")]
    public string Email { get; set; } = string.Empty;
}

public sealed record ClienteResponse(int CodCliente, string Cnpj, string Nome, string Email, DateTime DataCadastro);
