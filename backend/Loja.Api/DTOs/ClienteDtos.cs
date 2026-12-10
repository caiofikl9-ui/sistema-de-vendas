using System.ComponentModel.DataAnnotations;
using Loja.Api.Validation;

namespace Loja.Api.DTOs;

public sealed class CriarClienteRequest
{
    /// <summary>Com ou sem máscara. O dígito verificador é conferido no serviço.</summary>
    [Required(ErrorMessage = "Informe o CNPJ.")]
    [StringLength(18, ErrorMessage = "O CNPJ tem 14 caracteres (18 com a máscara).")]
    public string Cnpj { get; set; } = string.Empty;

    [Required(ErrorMessage = "Informe o nome.")]
    [Texto(2, 150)]
    public string Nome { get; set; } = string.Empty;

    [Required(ErrorMessage = "Informe o e-mail.")]
    [StringLength(254, ErrorMessage = "O e-mail deve ter no máximo 254 caracteres.")]
    // Mesmo formato que a tela confere: algo@dominio.ext, sem espaço nem caractere invisível.
    [RegularExpression(@"^\s*[^\s@\p{C}]+@[^\s@\p{C}]+\.[^\s@\p{C}]+\s*$", ErrorMessage = "Informe um e-mail válido, como nome@empresa.com.br.")]
    public string Email { get; set; } = string.Empty;
}

public sealed record ClienteResponse(int CodCliente, string Cnpj, string Nome, string Email, DateTime DataCadastro);
