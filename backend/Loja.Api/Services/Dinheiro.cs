namespace Loja.Api.Services;

public static class Dinheiro
{
    /// <summary>
    /// Duas casas, arredondando meio centavo para cima (10,005 vira 10,01).
    /// Feito aqui para a regra ser explícita, em vez de deixar o banco arredondar calado.
    /// </summary>
    public static decimal Arredondar(decimal valor) => Math.Round(valor, 2, MidpointRounding.AwayFromZero);
}
