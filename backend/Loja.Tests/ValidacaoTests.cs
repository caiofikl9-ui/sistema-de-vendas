using System.ComponentModel.DataAnnotations;
using Loja.Api.DTOs;

namespace Loja.Tests;

/// <summary>As regras de entrada dos DTOs, como o [ApiController] as aplica antes de chegar ao serviço.</summary>
public class ValidacaoTests
{
    private static List<string> Erros(object dto)
    {
        var resultados = new List<ValidationResult>();
        Validator.TryValidateObject(dto, new ValidationContext(dto), resultados, validateAllProperties: true);
        return resultados.SelectMany(r => r.MemberNames).ToList();
    }

    private static CriarClienteRequest Cliente(string nome = "Loja Exemplo", string email = "contato@example.com") =>
        new() { Cnpj = "11222333000181", Nome = nome, Email = email };

    [Fact]
    public void Cliente_valido_passa() => Assert.Empty(Erros(Cliente()));

    [Theory]
    [InlineData(" a")]          // 2 caracteres com o espaço, 1 depois do Trim
    [InlineData("A\u0000B")]    // caractere de controle
    [InlineData("Loja\u200B")]  // espaço de largura zero
    [InlineData("Loja\u202E")]  // inversão de direção do texto
    public void Nome_curto_depois_do_trim_ou_com_caractere_invisivel_e_recusado(string nome) =>
        Assert.Contains("Nome", Erros(Cliente(nome: nome)));

    [Theory]
    [InlineData("a@b")]
    [InlineData(" @x.com")]
    [InlineData("a b@example.com")]
    [InlineData("a@@example.com")]
    [InlineData("a@exa\u0001mple.com")]
    public void Email_fora_do_formato_e_recusado(string email) =>
        Assert.Contains("Email", Erros(Cliente(email: email)));

    [Theory]
    [InlineData("nome@empresa.com.br")]
    [InlineData("  nome.sobrenome+vendas@empresa.com  ")]
    public void Email_valido_passa(string email) => Assert.Empty(Erros(Cliente(email: email)));

    [Theory]
    [InlineData("10.555")]
    [InlineData("0.001")]
    public void Preco_com_mais_de_duas_casas_e_recusado(string preco)
    {
        var valor = decimal.Parse(preco, System.Globalization.CultureInfo.InvariantCulture);

        Assert.Contains("Preco", Erros(new CriarProdutoRequest { Nome = "Produto", Preco = valor, Estoque = 1 }));
        Assert.Contains("PrecoUnitario", Erros(new AtualizarItemRequest { Quantidade = 1, PrecoUnitario = valor }));
    }

    [Fact]
    public void Preco_com_duas_casas_ou_zeros_a_direita_passa()
    {
        Assert.Empty(Erros(new CriarProdutoRequest { Nome = "Produto", Preco = 10.50m, Estoque = 1 }));
        Assert.Empty(Erros(new CriarProdutoRequest { Nome = "Produto", Preco = 10.500m, Estoque = 1 }));
    }
}
