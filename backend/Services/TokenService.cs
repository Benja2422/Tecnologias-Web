using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using backend.Helpers;
using backend.Models;
using Microsoft.IdentityModel.Tokens;

namespace backend.Services;

public interface ITokenService
{
    (string Token, DateTime ExpiraEn) Generar(Usuario usuario);
}

/// <summary>Genera el JWT con el RUN (NameIdentifier) y el rol del usuario. Clave y duración en appsettings "Jwt".</summary>
public class TokenService(IConfiguration config) : ITokenService
{
    public (string Token, DateTime ExpiraEn) Generar(Usuario usuario)
    {
        var jwt = config.GetSection("Jwt");
        var clave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!));
        var expira = DateTime.UtcNow.AddMinutes(jwt.GetValue("ExpireMinutes", 120));

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, usuario.Run),
            new Claim(ClaimTypes.Name, $"{usuario.Nombre} {usuario.Apellido}"),
            new Claim(ClaimTypes.Role, Roles.DesdeTipo(usuario.Tipo)),
        };

        var token = new JwtSecurityToken(
            issuer: jwt["Issuer"],
            audience: jwt["Audience"],
            claims: claims,
            expires: expira,
            signingCredentials: new SigningCredentials(clave, SecurityAlgorithms.HmacSha256));

        return (new JwtSecurityTokenHandler().WriteToken(token), expira);
    }
}
