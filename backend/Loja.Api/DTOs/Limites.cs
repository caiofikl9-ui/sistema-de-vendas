namespace Loja.Api.DTOs;

/// <summary>
/// Tetos de entrada. Mantêm quantidade x preço bem abaixo do que cabe em DECIMAL(18,2).
/// </summary>
public static class Limites
{
    public const double PrecoMaximo = 9_999_999.99;

    public const int QuantidadeMaxima = 1_000_000;
}
