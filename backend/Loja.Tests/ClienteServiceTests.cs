using Loja.Api.DTOs;
using Loja.Api.Exceptions;

namespace Loja.Tests;

[Collection(ColecaoBanco.Nome)]
public class ClienteServiceTests(BancoFixture banco) : IAsyncLifetime
{
    public Task InitializeAsync() => banco.LimparAsync();

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Cadastra_com_mascara_e_grava_sem_mascara()
    {
        await using var escopo = banco.NovoEscopo();

        var criado = await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "11.222.333/0001-81",
            Nome = "  João da Silva  ",
            Email = "joao.silva@example.com",
        });

        Assert.True(criado.CodCliente > 0);
        Assert.Equal("11222333000181", criado.Cnpj);
        Assert.Equal("João da Silva", criado.Nome);

        var gravado = await banco.ConsultarAsync<string>(
            "SELECT CNPJ FROM dbo.Cliente WHERE CodCliente = @Cod", new { Cod = criado.CodCliente });
        Assert.Equal("11222333000181", gravado);
    }

    [Fact]
    public async Task Recusa_cnpj_repetido_mesmo_com_mascara_diferente()
    {
        await using var escopo = banco.NovoEscopo();

        await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "11222333000181",
            Nome = "João da Silva",
            Email = "joao.silva@example.com",
        });

        var erro = await Assert.ThrowsAsync<ConflitoException>(() => escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "11.222.333/0001-81",
            Nome = "Outra Empresa",
            Email = "outra@example.com",
        }));

        Assert.Equal(409, erro.StatusCode);
        Assert.Equal(1, await banco.ConsultarAsync<int>("SELECT COUNT(*) FROM dbo.Cliente"));
    }

    [Fact]
    public async Task Recusa_cnpj_com_digito_verificador_errado()
    {
        await using var escopo = banco.NovoEscopo();

        await Assert.ThrowsAsync<ValidacaoException>(() => escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "11222333000182",
            Nome = "João da Silva",
            Email = "joao.silva@example.com",
        }));

        Assert.Equal(0, await banco.ConsultarAsync<int>("SELECT COUNT(*) FROM dbo.Cliente"));
    }

    [Fact]
    public async Task Busca_por_cnpj_aceita_mascara()
    {
        await using var escopo = banco.NovoEscopo();

        await escopo.Clientes.CriarAsync(new CriarClienteRequest
        {
            Cnpj = "12ABC34501DE35",
            Nome = "Empresa com CNPJ alfanumérico",
            Email = "contato@example.com",
        });

        var encontrados = await escopo.Clientes.ListarAsync("12.abc.345/01de-35");
        var naoEncontrados = await escopo.Clientes.ListarAsync("11.222.333/0001-81");

        Assert.Single(encontrados);
        Assert.Empty(naoEncontrados);
    }
}
