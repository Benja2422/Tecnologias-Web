import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { formatCell, isNumericType } from '../../utils/queryFormat';
import { colors } from '../../utils/theme';

/** Tabla de resultados de una consulta. columns: [{ id, label, type }]; rows: [{ ...valores, _total? }]. */
export default function QueryResultTable({ columns, rows, dense = false, ariaLabel, minWidth = 640 }) {
  const py = dense ? 0.75 : 1.25;
  return (
    <TableContainer>
      <Table size="small" aria-label={ariaLabel} sx={{ minWidth }}>
        <TableHead>
          <TableRow sx={{ bgcolor: '#F9FAFB' }}>
            {columns.map((c) => (
              <TableCell key={c.id} align={isNumericType(c.type) ? 'right' : 'left'} sx={{ py: 1.25, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.03em', textTransform: 'uppercase', color: '#4B5563', borderBottom: '1px solid #E5E7EB', whiteSpace: 'nowrap' }}>
                {c.label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={columns.length} sx={{ py: 5, textAlign: 'center', color: colors.muted }}>La consulta no devolvió resultados con estos parámetros.</TableCell></TableRow>
          )}
          {rows.map((r, i) => (
            <TableRow key={i} sx={{ bgcolor: r._total ? '#F9FAFB' : undefined }}>
              {columns.map((c) => (
                <TableCell key={c.id} align={isNumericType(c.type) ? 'right' : 'left'}
                  sx={{ py, fontSize: 13.5, color: colors.ink, fontWeight: r._total ? 700 : 400, borderBottom: '1px solid #F0F1F3', fontVariantNumeric: 'tabular-nums', whiteSpace: isNumericType(c.type) || c.type === 'date' ? 'nowrap' : 'normal', maxWidth: 360, overflowWrap: 'anywhere' }}>
                  {formatCell(r[c.id], c.type)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
