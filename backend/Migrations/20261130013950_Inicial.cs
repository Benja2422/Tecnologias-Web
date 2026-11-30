using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <summary>
    /// Migración inicial (línea base). La base "todomart" ya existe: sus tablas, triggers, funciones y datos
    /// los crea el script SQL del proyecto (bd/todomart_script_completo.txt), porque incluye lógica en
    /// PL/pgSQL que EF Core no genera. Por eso Up y Down están vacíos: esta migración solo registra el modelo
    /// inicial (ver TodoMartContextModelSnapshot.cs) para que los cambios futuros se hagan con
    /// "dotnet ef migrations add NombreDelCambio".
    /// </summary>
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Sin cambios: el esquema lo crea bd/todomart_script_completo.txt
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Sin cambios
        }
    }
}
