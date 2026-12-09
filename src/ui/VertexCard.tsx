import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createTransform } from '../core/calibration';
import { vertexPosition } from '../core/vertices';
import { useApp } from '../state/store';
import { formatValue } from './format';

/** x/y of the one selected vertex: data coordinates when calibrated, image pixels otherwise. */
export function VertexCard() {
  const { t } = useTranslation();
  const project = useApp(s => s.history.present);
  const selection = useApp(s => s.selection);
  const tool = useApp(s => s.tool);
  const setVertexData = useApp(s => s.setVertexData);
  const transform = useMemo(() => (project.calibration ? createTransform(project.calibration) : null), [project.calibration]);
  if (tool === 'calibrate' || selection.parts.length > 0 || selection.vertices.length !== 1) return null;
  const ref = selection.vertices[0];
  const pos = vertexPosition(project, ref);
  if (!pos) return null;
  const shown = transform ? transform.toData(pos) : pos;

  return (
    <section className="part-card" data-testid="vertex-card" aria-label={t('vertex.title')}>
      <h2>{t('vertex.title')}</h2>
      {(['x', 'y'] as const).map(f => (
        // Keyed by the value so the box restarts from the vertex after every change.
        <ValueInput
          key={`${ref.partId}:${ref.kind}:${ref.index}:${f}:${shown[f]}`}
          value={formatValue(shown[f])}
          label={t(`vertex.${f}`)}
          onCommit={text => setVertexData(ref, f, text)}
        />
      ))}
    </section>
  );
}

function ValueInput(props: { value: string; label: string; onCommit: (text: string) => void }) {
  const [text, setText] = useState(props.value);
  const commit = () => {
    if (text.trim() !== props.value) props.onCommit(text);
    setText(props.value);
  };
  return (
    <label className="value-row">
      <span>{props.label}</span>
      <input
        type="text"
        aria-label={props.label}
        value={text}
        onChange={e => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') commit(); }}
      />
    </label>
  );
}
