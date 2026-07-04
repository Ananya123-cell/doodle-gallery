import { useRef, useState, useEffect } from 'react';

const COLORS = ['#232120', '#D85A30', '#2F6B5C', '#378ADD', '#BA7517', '#993556'];
const PAPER = '#FFFDF8';

export default function DoodleCanvas({ onSave, saving }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const ctxRef = useRef(null);
  const historyRef = useRef([]);
  const drawingRef = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  const [color, setColor] = useState(COLORS[0]);
  const [brushSize, setBrushSize] = useState(5);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ratio = window.devicePixelRatio || 1;
    const rect = wrap.getBoundingClientRect();

    canvas.width = rect.width * ratio;
    canvas.height = 360 * ratio;
    canvas.style.height = '360px';

    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctxRef.current = ctx;
  }, []);

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const point = e.touches ? e.touches[0] : e;
    return { x: point.clientX - rect.left, y: point.clientY - rect.top };
  };

  const snapshot = () => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (historyRef.current.length > 30) historyRef.current.shift();
  };

  const startDraw = (e) => {
    e.preventDefault();
    snapshot();
    drawingRef.current = true;
    lastPos.current = getPos(e);
  };

  const draw = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const ctx = ctxRef.current;
    const p = getPos(e);
    ctx.strokeStyle = erasing ? PAPER : color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastPos.current = p;
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const undo = () => {
    if (historyRef.current.length === 0) return;
    ctxRef.current.putImageData(historyRef.current.pop(), 0, 0);
  };

  const clear = () => {
    snapshot();
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const handleSave = () => {
    const dataUrl = canvasRef.current.toDataURL('image/png');
    onSave(dataUrl);
  };

  return (
    <section className="notebook">
      <div className="spiral">
        {Array.from({ length: 10 }).map((_, i) => (
          <span key={i} />
        ))}
      </div>

      <div className="canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
        />
      </div>

      <div className="tools">
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              className={`swatch ${!erasing && color === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => {
                setColor(c);
                setErasing(false);
              }}
              aria-label={`Choose color ${c}`}
            />
          ))}
        </div>

        <div className="brush-row">
          <label htmlFor="brush">brush</label>
          <input
            id="brush"
            type="range"
            min="2"
            max="24"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
          />
        </div>

        <button
          type="button"
          className={`btn eraser-btn ${erasing ? 'active' : ''}`}
          onClick={() => setErasing((v) => !v)}
        >
          Eraser
        </button>
      </div>

      <div className="btn-row">
        <button type="button" className="btn primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Pinning…' : 'Pin to board'}
        </button>
        <button type="button" className="btn" onClick={undo}>
          Undo
        </button>
        <button type="button" className="btn" onClick={clear}>
          Clear
        </button>
      </div>
    </section>
  );
}
