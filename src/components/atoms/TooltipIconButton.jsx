import { forwardRef } from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';

/**
 * Botón de solo ícono con descripción al pasar el puntero. Usa `tooltip` o, si no se indica, su `aria-label`.
 * Acepta las mismas props que IconButton de MUI.
 */
const TooltipIconButton = forwardRef(function TooltipIconButton({ tooltip, tooltipPlacement = 'bottom', ...props }, ref) {
  const title = tooltip ?? props['aria-label'];
  const button = <IconButton ref={ref} {...props} />;
  if (!title) return button;
  return (
    <Tooltip title={title} placement={tooltipPlacement} describeChild={Boolean(tooltip)} enterDelay={300}>
      {/* Un botón deshabilitado no recibe eventos del puntero: el span muestra igual la descripción */}
      {props.disabled ? <Box component="span" sx={{ display: 'inline-flex' }}>{button}</Box> : button}
    </Tooltip>
  );
});

export default TooltipIconButton;
