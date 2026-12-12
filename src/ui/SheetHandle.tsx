import { useTranslation } from 'react-i18next';
import { useApp } from '../state/store';

/** Narrow screens only (hidden by CSS elsewhere): folds the bottom cards down to their titles and back. */
export function SheetHandle() {
  const { t } = useTranslation();
  const collapsed = useApp(s => s.sheetsCollapsed);
  const setCollapsed = useApp(s => s.setSheetsCollapsed);
  return (
    <button
      type="button"
      className="sheet-handle"
      aria-expanded={!collapsed}
      aria-label={t(collapsed ? 'sheet.expand' : 'sheet.collapse')}
      onClick={() => setCollapsed(!collapsed)}
    >
      {collapsed ? '▴' : '▾'} {t(collapsed ? 'sheet.expand' : 'sheet.collapse')}
    </button>
  );
}
