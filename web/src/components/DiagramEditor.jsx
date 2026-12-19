import { useMemo, useRef, useState } from 'react';

// Shapes match the server grader: nodes {id, kind, name, abstract, attributes[], methods[], x, y, w, h}
// and edges {from, to, type, toMult, fromMult}. Direction conventions:
//   generalization: child -> parent;  aggregation/composition: whole -> part;
//   use case association: actor -> use case;  include: base -> included;  extend: extending -> base.
const W = 900, H = 560;
const CLASS_TYPES = [
  ['association', 'Association'], ['aggregation', 'Aggregation (whole → part)'], ['composition', 'Composition (whole → part)'],
  ['generalization', 'Generalisation (child → parent)'], ['dependency', 'Dependency'],
];
const UC_TYPES = [
  ['association', 'Association (actor → use case)'], ['include', '«include» (base → included)'],
  ['extend', '«extend» (extension → base)'], ['generalization', 'Generalisation (child → parent)'],
];

const textW = (s, px = 7.2) => String(s || '').length * px;

export function nodeBox(n) {
  if (n.kind === 'class') {
    const lines = [n.name, ...(n.attributes || []), ...(n.methods || [])];
    const w = Math.max(130, Math.min(320, Math.max(...lines.map((l) => textW(l))) + 20));
    const h = 28 + Math.max(1, (n.attributes || []).length) * 16 + 8 + Math.max(1, (n.methods || []).length) * 16 + 8;
    return { w, h };
  }
  if (n.kind === 'actor') return { w: Math.max(60, textW(n.name) + 8), h: 78 };
  if (n.kind === 'usecase') return { w: Math.max(120, textW(n.name) + 36), h: 50 };
  if (n.kind === 'system') return { w: n.w || 380, h: n.h || 360 };
  return { w: 100, h: 40 };
}

function anchor(n, toward) {
  const { w, h } = nodeBox(n);
  const cx = n.x + w / 2, cy = n.y + h / 2;
  const dx = toward.x - cx, dy = toward.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  if (n.kind === 'usecase') {
    const a = w / 2, b = h / 2, t = 1 / Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (b * b));
    return { x: cx + dx * t, y: cy + dy * t };
  }
  const sx = dx ? (w / 2) / Math.abs(dx) : Infinity, sy = dy ? (h / 2) / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}
const center = (n) => { const { w, h } = nodeBox(n); return { x: n.x + w / 2, y: n.y + h / 2 }; };

function Edge({ e, nodes, selected, onSelect }) {
  const a = nodes.find((n) => n.id === e.from), b = nodes.find((n) => n.id === e.to);
  if (!a || !b) return null;
  const p1 = anchor(a, center(b)), p2 = anchor(b, center(a));
  const dashed = ['dependency', 'include', 'extend'].includes(e.type);
  const markerEnd = { generalization: 'url(#tri)', dependency: 'url(#arrow)', include: 'url(#arrow)', extend: 'url(#arrow)' }[e.type];
  const markerStart = { aggregation: 'url(#dia-open)', composition: 'url(#dia-fill)' }[e.type];
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
  const ux = (p2.x - p1.x) / len, uy = (p2.y - p1.y) / len;
  const near = (p, d, side) => ({ x: p.x + ux * d - uy * 12 * side, y: p.y + uy * d + ux * 12 * side });
  const tm = near(p2, -26, 1), fm = near(p1, 26, 1);
  return (
    <g className={`dgm-edge${selected ? ' selected' : ''}`} onClick={onSelect}>
      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="transparent" strokeWidth="12" />
      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={selected ? '#B3122E' : '#1B2540'} strokeWidth="1.5" strokeDasharray={dashed ? '6 4' : undefined} markerEnd={markerEnd} markerStart={markerStart} />
      {(e.type === 'include' || e.type === 'extend') && <text x={mid.x} y={mid.y - 6} textAnchor="middle" fontSize="12" fill="#1B2540">«{e.type}»</text>}
      {e.toMult && <text x={tm.x} y={tm.y} textAnchor="middle" fontSize="12" fill="#1B2540">{e.toMult}</text>}
      {e.fromMult && <text x={fm.x} y={fm.y} textAnchor="middle" fontSize="12" fill="#1B2540">{e.fromMult}</text>}
    </g>
  );
}

function NodeShape({ n, selected, onPointerDown, onKeyDown, onFocus, readOnly }) {
  const { w, h } = nodeBox(n);
  const stroke = selected ? '#B3122E' : '#1B2540';
  const common = {
    transform: `translate(${n.x},${n.y})`, onPointerDown, onKeyDown, onFocus,
    tabIndex: readOnly ? undefined : 0, role: readOnly ? undefined : 'button',
    'aria-label': readOnly ? undefined : `${n.kind === 'usecase' ? 'Use case' : n.kind[0].toUpperCase() + n.kind.slice(1)} ${n.name}. Arrow keys move it.`,
    className: `dgm-node${selected ? ' selected' : ''}`,
  };
  if (n.kind === 'class') {
    const attrs = n.attributes || [], meths = n.methods || [];
    const y2 = 28 + Math.max(1, attrs.length) * 16 + 8;
    return (
      <g {...common}>
        <rect width={w} height={h} fill="#fff" stroke={stroke} strokeWidth={selected ? 2 : 1.4} />
        <text x={w / 2} y={19} textAnchor="middle" fontWeight="700" fontStyle={n.abstract ? 'italic' : 'normal'} fontSize="13">{n.name}</text>
        {n.abstract && <text x={w - 6} y={12} textAnchor="end" fontSize="9" fill="#5A6478">{'{abstract}'}</text>}
        <line x1="0" y1="28" x2={w} y2="28" stroke={stroke} />
        {attrs.map((a, i) => <text key={i} x="8" y={44 + i * 16} fontSize="12" fontFamily="JetBrains Mono, monospace">{a}</text>)}
        <line x1="0" y1={y2} x2={w} y2={y2} stroke={stroke} />
        {meths.map((m, i) => <text key={i} x="8" y={y2 + 16 + i * 16} fontSize="12" fontFamily="JetBrains Mono, monospace" fontStyle={/\{abstract\}|=\s*0/.test(m) ? 'italic' : 'normal'}>{m}</text>)}
      </g>
    );
  }
  if (n.kind === 'actor') {
    const cx = w / 2;
    return (
      <g {...common}>
        <rect width={w} height={h} fill="transparent" stroke={selected ? stroke : 'none'} strokeDasharray="3 3" />
        <circle cx={cx} cy="10" r="9" fill="#fff" stroke={stroke} strokeWidth="1.5" />
        <line x1={cx} y1="19" x2={cx} y2="44" stroke={stroke} strokeWidth="1.5" />
        <line x1={cx - 16} y1="28" x2={cx + 16} y2="28" stroke={stroke} strokeWidth="1.5" />
        <line x1={cx} y1="44" x2={cx - 12} y2="60" stroke={stroke} strokeWidth="1.5" />
        <line x1={cx} y1="44" x2={cx + 12} y2="60" stroke={stroke} strokeWidth="1.5" />
        <text x={cx} y="74" textAnchor="middle" fontSize="12">{n.name}</text>
      </g>
    );
  }
  if (n.kind === 'usecase') {
    return (
      <g {...common}>
        <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="#fff" stroke={stroke} strokeWidth={selected ? 2 : 1.4} />
        <text x={w / 2} y={h / 2 + 4} textAnchor="middle" fontSize="12">{n.name}</text>
      </g>
    );
  }
  return (
    <g {...common}>
      <rect width={w} height={h} fill="rgba(244,247,245,0.6)" stroke={stroke} strokeWidth={selected ? 2 : 1.4} />
      <text x="10" y="20" fontSize="13" fontWeight="700">{n.name}</text>
      {!readOnly && selected && <rect x={w - 10} y={h - 10} width="10" height="10" fill={stroke} data-resize="1" style={{ cursor: 'nwse-resize' }} />}
    </g>
  );
}

export function DiagramCanvas({ diagram, selectedNode, selectedEdge, onSelectNode, onSelectEdge, onMove, onResize, readOnly, label }) {
  const svg = useRef(null);
  const drag = useRef(null);
  const nodes = diagram.nodes || [];
  // Systems are drawn first so they sit behind actors and use cases.
  const ordered = useMemo(() => [...nodes].sort((a, b) => (a.kind === 'system' ? -1 : 0) - (b.kind === 'system' ? -1 : 0)), [nodes]);
  const toSvg = (ev) => {
    const r = svg.current.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  };
  const down = (n) => (ev) => {
    if (readOnly) return;
    ev.stopPropagation();
    onSelectNode?.(n.id);
    const p = toSvg(ev);
    drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y, resize: ev.target.dataset?.resize === '1', ox: n.x, oy: n.y };
    svg.current.setPointerCapture?.(ev.pointerId);
  };
  const move = (ev) => {
    const d = drag.current; if (!d) return;
    const p = toSvg(ev);
    if (d.resize) onResize?.(d.id, Math.max(160, p.x - d.ox), Math.max(120, p.y - d.oy));
    else onMove?.(d.id, Math.round(Math.max(0, Math.min(W - 40, p.x - d.dx))), Math.round(Math.max(0, Math.min(H - 30, p.y - d.dy))));
  };
  const up = () => { drag.current = null; };
  const key = (n) => (ev) => {
    const step = ev.shiftKey ? 20 : 5;
    const dirs = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (dirs[ev.key]) { ev.preventDefault(); onMove?.(n.id, Math.max(0, n.x + dirs[ev.key][0]), Math.max(0, n.y + dirs[ev.key][1])); }
  };
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="dgm-canvas" role="img" aria-label={label || 'Diagram canvas'}
      onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerDown={() => { if (!readOnly) { onSelectNode?.(null); onSelectEdge?.(null); } }}>
      <defs>
        <marker id="tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="14" markerHeight="14" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11 z" fill="#fff" stroke="#1B2540" strokeWidth="1.2" /></marker>
        <marker id="arrow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11" fill="none" stroke="#1B2540" strokeWidth="1.4" /></marker>
        <marker id="dia-open" viewBox="0 0 20 12" refX="1" refY="6" markerWidth="20" markerHeight="12" orient="auto"><path d="M1,6 L10,1 L19,6 L10,11 z" fill="#fff" stroke="#1B2540" strokeWidth="1.2" /></marker>
        <marker id="dia-fill" viewBox="0 0 20 12" refX="1" refY="6" markerWidth="20" markerHeight="12" orient="auto"><path d="M1,6 L10,1 L19,6 L10,11 z" fill="#1B2540" stroke="#1B2540" strokeWidth="1.2" /></marker>
      </defs>
      {ordered.filter((n) => n.kind === 'system').map((n) => <NodeShape key={n.id} n={n} selected={selectedNode === n.id} onPointerDown={down(n)} onKeyDown={key(n)} onFocus={() => onSelectNode?.(n.id)} readOnly={readOnly} />)}
      {(diagram.edges || []).map((e, i) => <Edge key={i} e={e} nodes={nodes} selected={selectedEdge === i} onSelect={(ev) => { ev.stopPropagation(); if (!readOnly) onSelectEdge?.(i); }} />)}
      {ordered.filter((n) => n.kind !== 'system').map((n) => <NodeShape key={n.id} n={n} selected={selectedNode === n.id} onPointerDown={down(n)} onKeyDown={key(n)} onFocus={() => onSelectNode?.(n.id)} readOnly={readOnly} />)}
    </svg>
  );
}

const lines = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);

export default function DiagramEditor({ type = 'class', value, onChange, readOnly = false }) {
  const diagram = value && Array.isArray(value.nodes) ? value : { nodes: [], edges: [] };
  const [sel, setSel] = useState(null);
  const [selEdge, setSelEdge] = useState(null);
  const types = type === 'usecase' ? UC_TYPES : CLASS_TYPES;
  const [rel, setRel] = useState({ from: '', to: '', type: types[0][0], fromMult: '', toMult: '' });
  const nodes = diagram.nodes, edges = diagram.edges;
  const node = nodes.find((n) => n.id === sel);
  const set = (next) => onChange?.({ nodes: next.nodes ?? nodes, edges: next.edges ?? edges });
  const updateNode = (id, patch) => set({ nodes: nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
  const nextId = (p) => { let i = 1; while (nodes.some((n) => n.id === `${p}${i}`)) i++; return `${p}${i}`; };
  const add = (kind) => {
    const count = nodes.filter((n) => n.kind === kind).length;
    const base = { class: { name: `Class${count + 1}`, attributes: [], methods: [], abstract: false }, actor: { name: `Actor${count + 1}` }, usecase: { name: `Use case ${count + 1}` }, system: { name: 'System', w: 420, h: 400 } }[kind];
    const pos = kind === 'system' ? { x: 200, y: 40 } : kind === 'actor' ? { x: 40 + (count % 2) * 760, y: 80 + Math.floor(count / 2) * 140 } : { x: 60 + (count % 3) * 280, y: 40 + Math.floor(count / 3) * 170 };
    if (kind === 'usecase') Object.assign(pos, { x: 260 + (count % 2) * 190, y: 80 + Math.floor(count / 2) * 80 });
    const n = { id: nextId(kind[0]), kind, ...base, ...pos };
    set({ nodes: [...nodes, n] });
    setSel(n.id); setSelEdge(null);
  };
  const removeNode = (id) => { set({ nodes: nodes.filter((n) => n.id !== id), edges: edges.filter((e) => e.from !== id && e.to !== id) }); setSel(null); };
  const linkable = nodes.filter((n) => n.kind !== 'system');
  const addEdge = () => {
    if (!rel.from || !rel.to || rel.from === rel.to) return;
    const e = { from: rel.from, to: rel.to, type: rel.type };
    if (rel.toMult.trim()) e.toMult = rel.toMult.trim();
    if (rel.fromMult.trim()) e.fromMult = rel.fromMult.trim();
    set({ edges: [...edges, e] });
    setRel({ ...rel, fromMult: '', toMult: '' });
  };
  const nameOf = (id) => nodes.find((n) => n.id === id)?.name || id;

  if (readOnly) return <div className="dgm readonly"><DiagramCanvas diagram={diagram} readOnly label="Diagram (read only)" /></div>;

  return (
    <div className="dgm">
      <DiagramCanvas diagram={diagram} selectedNode={sel} selectedEdge={selEdge}
        onSelectNode={(id) => { setSel(id); if (id) setSelEdge(null); }} onSelectEdge={(i) => { setSelEdge(i); if (i != null) setSel(null); }}
        onMove={(id, x, y) => updateNode(id, { x, y })} onResize={(id, w, h) => updateNode(id, { w: Math.round(w), h: Math.round(h) })}
        label={`${type === 'usecase' ? 'Use case' : 'Class'} diagram editor. Select an element to edit it in the side panel; arrow keys move it.`} />
      <div className="dgm-side">
        <div>
          <h4>Add element</h4>
          <div className="row wrap">
            {type === 'usecase' ? (<>
              <button type="button" className="btn small secondary" onClick={() => add('actor')}>Actor</button>
              <button type="button" className="btn small secondary" onClick={() => add('usecase')}>Use case</button>
              <button type="button" className="btn small secondary" onClick={() => add('system')} disabled={nodes.some((n) => n.kind === 'system')}>System boundary</button>
            </>) : <button type="button" className="btn small secondary" onClick={() => add('class')}>Class</button>}
          </div>
        </div>

        {node ? (
          <div>
            <h4>Selected {node.kind === 'usecase' ? 'use case' : node.kind}</h4>
            <label className="field"><span>Name</span><input type="text" value={node.name} maxLength={60} onChange={(e) => updateNode(node.id, { name: e.target.value })} /></label>
            {node.kind === 'class' && (<>
              <label className="row" style={{ gap: 8, margin: '6px 0 10px' }}><input type="checkbox" checked={!!node.abstract} onChange={(e) => updateNode(node.id, { abstract: e.target.checked })} /> Abstract class</label>
              <label className="field"><span>Attributes, one per line (e.g. <code>- balance : double</code>)</span>
                <textarea rows={4} className="mono" value={(node.attributes || []).join('\n')} onChange={(e) => updateNode(node.id, { attributes: e.target.value.split('\n') })} onBlur={(e) => updateNode(node.id, { attributes: lines(e.target.value) })} /></label>
              <label className="field"><span>Operations, one per line (e.g. <code>+ deposit(a : double) : void</code>)</span>
                <textarea rows={4} className="mono" value={(node.methods || []).join('\n')} onChange={(e) => updateNode(node.id, { methods: e.target.value.split('\n') })} onBlur={(e) => updateNode(node.id, { methods: lines(e.target.value) })} /></label>
            </>)}
            <button type="button" className="btn small danger" onClick={() => removeNode(node.id)}>Delete {node.kind === 'usecase' ? 'use case' : node.kind}</button>
          </div>
        ) : <p className="small muted">Select an element on the canvas to rename or edit it. Drag elements, or focus one and use the arrow keys, to arrange them.</p>}

        <div>
          <h4>Add relationship</h4>
          {linkable.length < 2 ? <p className="small muted">Add at least two elements first.</p> : (<>
            <label className="field"><span>From</span>
              <select value={rel.from} onChange={(e) => setRel({ ...rel, from: e.target.value })}><option value="">Choose…</option>{linkable.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
            <label className="field"><span>Type</span>
              <select value={rel.type} onChange={(e) => setRel({ ...rel, type: e.target.value })}>{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="field"><span>To</span>
              <select value={rel.to} onChange={(e) => setRel({ ...rel, to: e.target.value })}><option value="">Choose…</option>{linkable.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
            {type === 'class' && rel.type !== 'generalization' && rel.type !== 'dependency' && (
              <div className="row">
                <label className="field" style={{ flex: 1 }}><span>Multiplicity at “from”</span><input type="text" value={rel.fromMult} placeholder="e.g. 1" maxLength={10} onChange={(e) => setRel({ ...rel, fromMult: e.target.value })} /></label>
                <label className="field" style={{ flex: 1 }}><span>Multiplicity at “to”</span><input type="text" value={rel.toMult} placeholder="e.g. 0..*" maxLength={10} onChange={(e) => setRel({ ...rel, toMult: e.target.value })} /></label>
              </div>
            )}
            <button type="button" className="btn small" onClick={addEdge} disabled={!rel.from || !rel.to || rel.from === rel.to}>Add relationship</button>
          </>)}
        </div>

        {edges.length > 0 && (
          <div>
            <h4>Relationships</h4>
            <ul className="edge-list">
              {edges.map((e, i) => (
                <li key={i} className={selEdge === i ? 'selected' : ''}>
                  <button type="button" className="linklike" onClick={() => { setSelEdge(i); setSel(null); }}>
                    {nameOf(e.from)} <span className="muted">{e.type === 'include' || e.type === 'extend' ? `«${e.type}»` : e.type}</span> {nameOf(e.to)}{e.toMult ? ` [${e.fromMult ? e.fromMult + ' – ' : ''}${e.toMult}]` : e.fromMult ? ` [${e.fromMult}]` : ''}
                  </button>
                  <button type="button" className="btn small ghost" aria-label={`Delete relationship ${nameOf(e.from)} to ${nameOf(e.to)}`} onClick={() => { set({ edges: edges.filter((_, k) => k !== i) }); setSelEdge(null); }}>Remove</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
