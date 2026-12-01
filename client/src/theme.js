export const LIGHT = Object.freeze({
  mode: 'light',
  primary: '#007AFF',
  secondary: '#FC9B76',
  text: '#000000',
  textSecondary: '#3C3C4399',
  info: '#007AFF',
  error: '#FF3B30',
  warning: '#FF9500',
  success: '#06943D',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  page: '#FFFFFF',
  rail: '#F5F5F5',
  divider: 'rgba(0, 0, 0, 0.08)',
  hover: 'rgba(0, 0, 0, 0.06)',
  selected: 'rgba(0, 0, 0, 0.10)',
  scroller: '#8c8c8c',
});

export const DARK = Object.freeze({
  mode: 'dark',
  primary: '#0A84FF',
  secondary: '#FF9F0A',
  text: '#FFFFFF',
  textSecondary: '#EBEBF599',
  info: '#0A84FF',
  error: '#FF453A',
  warning: '#FF9F0A',
  success: '#30D158',
  background: '#2E303D',
  surface: '#282A36',
  page: '#1e1f27',
  rail: '#2E303D',
  divider: 'rgba(255, 255, 255, 0.10)',
  hover: 'rgba(255, 255, 255, 0.07)',
  selected: 'rgba(255, 255, 255, 0.12)',
  scroller: '#5a5d6b',
});

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", "Microsoft YaHei", Roboto, "Helvetica Neue", Arial, sans-serif, "Apple Color Emoji"';

export function tone(theme) {
  return theme.mode === 'dark' ? DARK : LIGHT;
}

export function cssVariables(theme) {
  return [
    `--cv-primary:${theme.primary}`,
    `--cv-secondary:${theme.secondary}`,
    `--cv-text:${theme.text}`,
    `--cv-text-2:${theme.textSecondary}`,
    `--cv-info:${theme.info}`,
    `--cv-error:${theme.error}`,
    `--cv-warning:${theme.warning}`,
    `--cv-success:${theme.success}`,
    `--cv-background:${theme.background}`,
    `--cv-surface:${theme.surface}`,
    `--cv-page:${theme.page}`,
    `--cv-rail:${theme.rail}`,
    `--cv-divider:${theme.divider}`,
    `--cv-hover:${theme.hover}`,
    `--cv-selected:${theme.selected}`,
    `--cv-scroller:${theme.scroller}`,
    '--cv-radius:8px',
    `--cv-font:${FONT_FAMILY}`,
  ].join(';');
}
