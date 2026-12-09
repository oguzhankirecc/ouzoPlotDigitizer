import { useEffect, useRef } from 'react';
import { useApp } from '../state/store';
import { LOUPE_MARGIN, LOUPE_SIZE, loupeCorner, loupeScale, loupeSource } from './loupeMath';
import { imageToScreen } from './viewport';

/** Magnified view around the cursor (or the point just nudged), shown while that is over the image. */
export function Loupe() {
  const pointer = useApp(s => s.cursor);
  const focus = useApp(s => s.focus);
  /** An arrow-key nudge shows the nudged point; moving the mouse brings back the cursor. */
  const cursor = focus ?? pointer;
  const decoded = useApp(s => s.decoded);
  const viewport = useApp(s => s.viewport);
  const viewHeight = useApp(s => s.viewSize.height);
  const scale = viewport.scale;
  const ref = useRef<HTMLCanvasElement>(null);
  const inside = !!cursor && !!decoded
    && cursor.x >= 0 && cursor.y >= 0 && cursor.x < decoded.width && cursor.y < decoded.height;

  useEffect(() => {
    const canvas = ref.current;
    if (!inside || !canvas || !cursor || !decoded) return;
    const dpr = window.devicePixelRatio || 1;
    const px = Math.round(LOUPE_SIZE * dpr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { sx, sy, sw, sh } = loupeSource(cursor, loupeScale(scale));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, LOUPE_SIZE, LOUPE_SIZE);
    const c = LOUPE_SIZE / 2;
    ctx.strokeStyle = 'rgba(29,36,51,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c, 0); ctx.lineTo(c, LOUPE_SIZE);
    ctx.moveTo(0, c); ctx.lineTo(LOUPE_SIZE, c);
    ctx.stroke();
  }, [inside, cursor, decoded, scale]);

  if (!inside || !cursor) return null;
  const corner = loupeCorner(imageToScreen(viewport, cursor), viewHeight);
  return (
    <div className="loupe-slot" data-corner={corner} style={{ bottom: LOUPE_MARGIN, [corner]: LOUPE_MARGIN }}>
      <canvas
        ref={ref}
        data-testid="loupe"
        className="loupe"
        style={{ width: LOUPE_SIZE, height: LOUPE_SIZE }}
        aria-hidden="true"
      />
    </div>
  );
}
