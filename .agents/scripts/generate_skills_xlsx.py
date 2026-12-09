#!/usr/bin/env python3
"""
Gera .agents/skills-matrix.xlsx a partir de .agents/skills-catalog.json
seguindo o padrão oficial de anthropics/skills (skills/xlsx):
- 3 Worksheets: 'Matriz de Skills', 'Módulos & Contratos', 'KPIs & Governança'
- Código de cores: Azul (#0000FF) para inputs/parâmetros, Preto (#000000) para fórmulas dinâmicas (=COUNTA, =COUNTIF, =SUM)
- Cabeçalhos formatados, freeze panes e validação de fórmulas em 2 passos.
"""

import json
from pathlib import Path
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


def build_workbook(catalog_path: Path, output_xlsx: Path) -> None:
    data = json.loads(catalog_path.read_text(encoding="utf-8"))
    wb = openpyxl.Workbook()

    # Estilos padrão Anthropic xlsx + Sartorial Palette
    header_fill = PatternFill(start_color="121316", end_color="121316", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="F8FAFC")
    input_font = Font(name="Calibri", size=10, bold=False, color="0000FF")  # Blue hardcoded inputs
    text_font = Font(name="Calibri", size=10, bold=False, color="111827")
    bold_font = Font(name="Calibri", size=10, bold=True, color="111827")
    formula_font = Font(name="Calibri", size=10, bold=True, color="000000")  # Black dynamic formulas
    core_fill = PatternFill(start_color="EFF6FF", end_color="EFF6FF", fill_type="solid")
    kpi_fill = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")

    thin_side = Side(style="thin", color="D1D5DB")
    cell_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    # =========================================================================
    # ABA 1: Matriz de Skills
    # =========================================================================
    ws1 = wb.active
    ws1.title = "Matriz de Skills"
    ws1.freeze_panes = "A2"

    headers1 = [
        "ID",
        "Comando / Skill",
        "Tríade",
        "Prioridade",
        "Quando Usar (Gatilho Positivo)",
        "Quando NÃO Usar (Fronteira Negativa)",
        "Arquivos-Alvo no Elite-Bot",
        "Verificação Automatizada",
    ]
    ws1.append(headers1)

    for col_idx in range(1, len(headers1) + 1):
        cell = ws1.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

    for row_idx, item in enumerate(data["sheets"]["skillsRouting"], start=2):
        ws1.append([
            item["id"],
            item["command"],
            item["triad"],
            item["priority"],
            item["whenToUse"],
            item["whenNotToUse"],
            item["targetFiles"],
            item["verification"],
        ])
        for col_idx in range(1, len(headers1) + 1):
            c = ws1.cell(row=row_idx, column=col_idx)
            c.border = cell_border
            c.alignment = Alignment(vertical="top", wrap_text=True)
            if col_idx in (1, 2):
                c.font = bold_font
            elif col_idx == 4:
                c.font = input_font
                if item["priority"] == "Core":
                    c.fill = core_fill
            else:
                c.font = text_font

    col_widths1 = [10, 34, 28, 15, 52, 46, 42, 46]
    for idx, width in enumerate(col_widths1, start=1):
        ws1.column_dimensions[get_column_letter(idx)].width = width

    # =========================================================================
    # ABA 2: Módulos & Contratos
    # =========================================================================
    ws2 = wb.create_sheet(title="Módulos & Contratos")
    ws2.freeze_panes = "A2"

    headers2 = [
        "Camada Arquitetural",
        "Módulo / Arquivo",
        "Contrato / Evento Principal",
        "Skill Primária",
        "Skill de Auditoria",
        "Suíte de Teste Associada",
        "Nº de Testes",
    ]
    ws2.append(headers2)

    for col_idx in range(1, len(headers2) + 1):
        cell = ws2.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

    contracts = data["sheets"]["architectureContracts"]
    for row_idx, item in enumerate(contracts, start=2):
        ws2.append([
            item["layer"],
            item["module"],
            item["contract"],
            item["primarySkill"],
            item["auditSkill"],
            item["testSuite"],
            int(item["testCount"]),
        ])
        for col_idx in range(1, len(headers2) + 1):
            c = ws2.cell(row=row_idx, column=col_idx)
            c.border = cell_border
            c.alignment = Alignment(vertical="top", wrap_text=True)
            if col_idx == 7:
                c.font = input_font
                c.number_format = "#,##0"
                c.alignment = Alignment(horizontal="right", vertical="top")
            elif col_idx in (1, 2):
                c.font = bold_font
            else:
                c.font = text_font

    # Linha de Total com Fórmula Dinâmica =SUM(G2:G11)
    total_row = len(contracts) + 2
    ws2.cell(row=total_row, column=1, value="TOTAL DE ASSERÇÕES AUTOMATIZADAS").font = formula_font
    sum_cell = ws2.cell(row=total_row, column=7, value=f"=SUM(G2:G{total_row - 1})")
    sum_cell.font = formula_font
    sum_cell.number_format = "#,##0"
    sum_cell.fill = kpi_fill
    sum_cell.border = cell_border

    col_widths2 = [30, 42, 48, 28, 28, 36, 16]
    for idx, width in enumerate(col_widths2, start=1):
        ws2.column_dimensions[get_column_letter(idx)].width = width

    # =========================================================================
    # ABA 3: KPIs & Governança (Fórmulas Dinâmicas =COUNTA, =COUNTIF, =SUM)
    # =========================================================================
    ws3 = wb.create_sheet(title="KPIs & Governança")
    ws3.freeze_panes = "A2"

    headers3 = [
        "Métrica de Governança",
        "Fórmula Dinâmica (Excel / Univer)",
        "Meta do Contrato",
        "Status",
    ]
    ws3.append(headers3)

    for col_idx in range(1, len(headers3) + 1):
        cell = ws3.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

    for row_idx, kpi in enumerate(data["sheets"]["kpisGovernance"], start=2):
        ws3.append([
            kpi["metric"],
            kpi["formula"],
            kpi["target"],
            kpi["status"],
        ])
        for col_idx in range(1, len(headers3) + 1):
            c = ws3.cell(row=row_idx, column=col_idx)
            c.border = cell_border
            c.alignment = Alignment(vertical="center", wrap_text=True)
            if col_idx == 2:
                c.font = formula_font
                c.fill = kpi_fill
                if isinstance(kpi["cachedValue"], int):
                    c.number_format = "#,##0"
            elif col_idx == 1:
                c.font = bold_font
            else:
                c.font = text_font

    col_widths3 = [50, 26, 48, 18]
    for idx, width in enumerate(col_widths3, start=1):
        ws3.column_dimensions[get_column_letter(idx)].width = width

    wb.save(output_xlsx)

    # Verificação de Integridade em 2 Passos (padrão anthropics/skills/xlsx)
    wb_check = openpyxl.load_workbook(output_xlsx, data_only=False)
    assert wb_check.sheetnames == ["Matriz de Skills", "Módulos & Contratos", "KPIs & Governança"]
    assert wb_check["Módulos & Contratos"][f"G{total_row}"].value == f"=SUM(G2:G{total_row - 1})"
    assert wb_check["KPIs & Governança"]["B2"].value == "=COUNTA('Matriz de Skills'!A2:A12)"
    assert wb_check["KPIs & Governança"]["B3"].value == '=COUNTIF(\'Matriz de Skills\'!D2:D12, "Core")'
    assert wb_check["KPIs & Governança"]["B5"].value == "=SUM('Módulos & Contratos'!G2:G11)"
    print(f"OK: {output_xlsx} gerado e validado com 3 abas e fórmulas dinâmicas.")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    build_workbook(
        root / ".agents" / "skills-catalog.json",
        root / ".agents" / "skills-matrix.xlsx",
    )
