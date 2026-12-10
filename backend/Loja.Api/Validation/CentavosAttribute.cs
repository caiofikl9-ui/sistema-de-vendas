using System.ComponentModel.DataAnnotations;

namespace Loja.Api.Validation;

/// <summary>
/// Valor em dinheiro com no máximo 2 casas decimais. Recusar é melhor que arredondar calado:
/// quem mandou 10,555 errou alguma coisa e precisa saber.
/// </summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class CentavosAttribute() : ValidationAttribute("Use no máximo 2 casas decimais.")
{
    public override bool IsValid(object? value) =>
        value is not decimal valor || decimal.Round(valor, 2) == valor;
}
