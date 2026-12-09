import { Component, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** What the user sees after an unexpected error: the work is in the autosave, a reload brings it back. */
function Fallback(props: { onReload: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="crash" role="alert">
      <h1>{t('crash.title')}</h1>
      <p>{t('crash.body')}</p>
      <button type="button" className="primary" onClick={props.onReload}>{t('crash.reload')}</button>
    </div>
  );
}

interface Props { children: ReactNode; onReload?: () => void }

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <Fallback onReload={this.props.onReload ?? (() => window.location.reload())} />;
  }
}
