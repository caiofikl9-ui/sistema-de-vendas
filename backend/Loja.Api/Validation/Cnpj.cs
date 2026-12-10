namespace Loja.Api.Validation;

/// <summary>
/// Regras do CNPJ, já no formato alfanumérico (IN RFB 2.229/2024, em vigor desde julho de 2026):
/// 12 posições com letras ou números e 2 dígitos verificadores numéricos.
/// O cálculo é o módulo 11 de sempre; cada caractere vale o código ASCII menos 48.
/// Assim o CNPJ só numérico continua válido com os mesmos dígitos.
/// </summary>
public static class Cnpj
{
    public const int Tamanho = 14;

    // Pesos do segundo dígito (13 posições). O primeiro usa os 12 últimos.
    private static readonly int[] Pesos = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    /// <summary>Tira a máscara (ponto, barra, traço e espaço) e põe as letras em maiúsculas.</summary>
    public static string Normalizar(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor))
        {
            return string.Empty;
        }

        var semMascara = valor.Where(c => c is not ('.' or '/' or '-') && !char.IsWhiteSpace(c));
        return string.Concat(semMascara).ToUpperInvariant();
    }

    public static bool EhValido(string? valor)
    {
        var cnpj = Normalizar(valor);

        if (cnpj.Length != Tamanho)
        {
            return false;
        }

        for (var i = 0; i < 12; i++)
        {
            if (!char.IsAsciiDigit(cnpj[i]) && !char.IsAsciiLetterUpper(cnpj[i]))
            {
                return false;
            }
        }

        if (!char.IsAsciiDigit(cnpj[12]) || !char.IsAsciiDigit(cnpj[13]))
        {
            return false;
        }

        // "00000000000000" passa na conta do módulo 11, mas não é um CNPJ.
        if (cnpj.All(c => c == cnpj[0]))
        {
            return false;
        }

        return CalcularDigito(cnpj.AsSpan(0, 12)) == cnpj[12] - '0'
            && CalcularDigito(cnpj.AsSpan(0, 13)) == cnpj[13] - '0';
    }

    private static int CalcularDigito(ReadOnlySpan<char> posicoes)
    {
        var deslocamento = Pesos.Length - posicoes.Length;
        var soma = 0;

        for (var i = 0; i < posicoes.Length; i++)
        {
            soma += (posicoes[i] - '0') * Pesos[i + deslocamento];
        }

        var resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    }
}
