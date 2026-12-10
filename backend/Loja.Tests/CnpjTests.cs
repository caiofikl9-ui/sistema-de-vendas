using Loja.Api.Validation;

namespace Loja.Tests;

public class CnpjTests
{
    [Theory]
    [InlineData("11222333000181")]
    [InlineData("11.222.333/0001-81")]
    [InlineData(" 11.222.333/0001-81 ")]
    public void Aceita_cnpj_numerico_valido_com_ou_sem_mascara(string cnpj)
        => Assert.True(Cnpj.EhValido(cnpj));

    [Theory]
    [InlineData("12ABC34501DE35")]      // exemplo do material da Receita Federal
    [InlineData("12.ABC.345/01DE-35")]
    [InlineData("12.abc.345/01de-35")]  // minúsculas são aceitas e viram maiúsculas
    public void Aceita_cnpj_alfanumerico_valido(string cnpj)
        => Assert.True(Cnpj.EhValido(cnpj));

    [Theory]
    [InlineData("11222333000182")]      // segundo dígito errado
    [InlineData("11222333000191")]      // primeiro dígito errado
    [InlineData("12ABC34501DE36")]      // alfanumérico com dígito errado
    [InlineData("00000000000000")]      // todos iguais
    [InlineData("1122233300018")]       // 13 caracteres
    [InlineData("112223330001811")]     // 15 caracteres
    [InlineData("112223330001A1")]      // letra na posição do dígito verificador
    [InlineData("11222333000#81")]      // caractere que não é da máscara
    [InlineData("")]
    [InlineData(null)]
    public void Recusa_cnpj_invalido(string? cnpj)
        => Assert.False(Cnpj.EhValido(cnpj));

    [Fact]
    public void Normalizar_tira_a_mascara_e_poe_maiusculas()
        => Assert.Equal("12ABC34501DE35", Cnpj.Normalizar(" 12.abc.345/01de-35 "));
}
