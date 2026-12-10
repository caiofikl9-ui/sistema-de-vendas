using System.ComponentModel.DataAnnotations;
using System.Globalization;

namespace Loja.Api.Validation;

/// <summary>
/// Texto livre (nomes): mede o tamanho já sem os espaços das pontas, que é o que vai para o banco,
/// e recusa caracteres invisíveis (controle e formatação), que não aparecem na tela.
/// </summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class TextoAttribute(int minimo, int maximo) : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        // Campo ausente é assunto do [Required].
        if (value is not string texto)
        {
            return ValidationResult.Success;
        }

        var limpo = texto.Trim();
        var membros = validationContext.MemberName is { } nome ? new[] { nome } : null;

        if (limpo.Length < minimo || limpo.Length > maximo)
        {
            return new ValidationResult($"Use de {minimo} a {maximo} caracteres.", membros);
        }

        if (limpo.Any(EhInvisivel))
        {
            return new ValidationResult("O texto tem caracteres invisíveis. Digite de novo, sem colar.", membros);
        }

        return ValidationResult.Success;
    }

    private static bool EhInvisivel(char c) =>
        char.IsControl(c) || char.GetUnicodeCategory(c) == UnicodeCategory.Format;
}
