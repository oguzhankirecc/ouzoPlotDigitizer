import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp, useAppStore } from '../state/store';
import { TOUR_STEPS } from './tourSteps';

const CARD_WIDTH = 320;
const GAP = 10;
/** Room a card needs below or above its target before it goes beside it instead. */
const ROOM = 220;

function placeCard(r: DOMRect | null): CSSProperties {
  const w = window.innerWidth, h = window.innerHeight;
  if (!r) return { left: Math.max(GAP, (w - CARD_WIDTH) / 2), top: Math.max(GAP, h / 3) };
  const left = Math.min(Math.max(GAP, r.left + r.width / 2 - CARD_WIDTH / 2), Math.max(GAP, w - CARD_WIDTH - GAP));
  if (r.bottom + ROOM < h) return { left, top: r.bottom + GAP };
  if (r.top > ROOM) return { left, bottom: h - r.top + GAP };
  return { left: Math.min(r.right + GAP, Math.max(GAP, w - CARD_WIDTH - GAP)), top: r.top + GAP };
}

/**
 * The optional tutorial: a card that walks through the tools, outlining the control each step is
 * about. It is not modal, so the tools can be tried while it is open.
 */
export function Tour() {
  const { t } = useTranslation();
  const store = useAppStore();
  const step = useApp(s => s.tourStep);
  const setTourStep = useApp(s => s.setTourStep);
  const hasImage = useApp(s => s.decoded !== null);
  const [style, setStyle] = useState<CSSProperties>({});
  const next = useRef<HTMLButtonElement>(null);
  const current = step === null ? null : TOUR_STEPS[step] ?? null;

  // Show the step's tool, so it can be tried right away.
  useEffect(() => {
    if (current?.tool && hasImage) store.getState().setTool(current.tool);
  }, [current, hasImage, store]);

  // Outline the target and keep the card beside it.
  useLayoutEffect(() => {
    if (!current) return;
    const el = current.target ? document.querySelector<HTMLElement>(`[data-tour="${current.target}"]`) : null;
    el?.classList.add('tour-target');
    const place = () => setStyle(placeCard(el?.getBoundingClientRect() ?? null));
    place();
    window.addEventListener('resize', place);
    return () => {
      el?.classList.remove('tour-target');
      window.removeEventListener('resize', place);
    };
  }, [current]);

  useEffect(() => { if (current) next.current?.focus(); }, [current]);

  if (step === null || !current) return null;
  const last = step === TOUR_STEPS.length - 1;
  const close = () => setTourStep(null);
  return (
    <div
      className="tour-card"
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-title"
      data-testid="tour"
      style={{ ...style, width: CARD_WIDTH }}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}
    >
      <div className="tour-head">
        <h2 id="tour-title">{t(`tour.steps.${current.id}.title`)}</h2>
        <span className="muted" data-testid="tour-progress">{t('tour.progress', { n: step + 1, total: TOUR_STEPS.length })}</span>
      </div>
      <p>{t(`tour.steps.${current.id}.text`)}</p>
      <div className="modal-actions">
        <button type="button" onClick={close}>{t('tour.close')}</button>
        <span className="spacer" />
        <button type="button" disabled={step === 0} onClick={() => setTourStep(step - 1)}>{t('tour.back')}</button>
        <button ref={next} type="button" className="primary" onClick={() => setTourStep(last ? null : step + 1)}>
          {t(last ? 'tour.finish' : 'tour.next')}
        </button>
      </div>
    </div>
  );
}
