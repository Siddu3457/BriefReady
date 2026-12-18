import { useEffect, useRef } from 'react'

// A quiet, moving 3D scene behind the app: a slowly turning globe of points and a few wireframe shapes that drift
// and spin at different depths. The camera follows the pointer and the page scroll a little, for depth.
// Drawn with the browser's 2D canvas and a small perspective projection, so there is no 3D library to download.
//
// It never gets in the way:
//  - decorative only: aria-hidden, no pointer events, painted behind every card and line of text, in faint indigo;
//  - reduced motion: one still frame, no animation and no pointer or scroll tracking;
//  - stops drawing while the tab is hidden, caps the frame rate and the pixel ratio, and uses fewer points on small screens;
//  - redraws in the right colours when the theme changes; if a canvas cannot be made, nothing is shown.

type V3 = [number, number, number]
type Shape = { verts: V3[]; edges: [number, number][]; pos: V3; size: number; spin: V3; phase: number }

const PHI = (1 + Math.sqrt(5)) / 2

function edgesByLength(verts: V3[], len: number): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) {
    const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2])
    if (Math.abs(d - len) < 1e-3) out.push([i, j])
  }
  return out
}
function normalise(verts: V3[]): V3[] { return verts.map(v => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }) }

const ICOSA = normalise([[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]])
const OCTA: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
const CUBE = normalise([[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]])
const SOLIDS = [
  { verts: ICOSA, edges: edgesByLength(ICOSA, Math.hypot(...[ICOSA[0][0] - ICOSA[1][0], ICOSA[0][1] - ICOSA[1][1], ICOSA[0][2] - ICOSA[1][2]] as V3)) },
  { verts: OCTA, edges: edgesByLength(OCTA, Math.SQRT2) },
  { verts: CUBE, edges: edgesByLength(CUBE, 2 / Math.sqrt(3)) },
]

// Points spread evenly over a sphere, joined to their nearest neighbours.
function globe(n: number): { pts: V3[]; links: [number, number][] } {
  const pts: V3[] = []
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5))
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r])
  }
  const near = 2.1 * Math.sqrt(4 / n), links: [number, number][] = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]) < near) links.push([i, j])
  }
  return { pts, links }
}

function rotate([x, y, z]: V3, ax: number, ay: number, az: number): V3 {
  let c = Math.cos(ax), s = Math.sin(ax); [y, z] = [y * c - z * s, y * s + z * c]
  c = Math.cos(ay); s = Math.sin(ay); [x, z] = [x * c + z * s, -x * s + z * c]
  c = Math.cos(az); s = Math.sin(az); [x, y] = [x * c - y * s, x * s + y * c]
  return [x, y, z]
}

// Shapes sit near the edges of the screen (x and y from -1 to 1), away from the centre column where the text is.
function makeShapes(small: boolean): Shape[] {
  const spots: [number, number, number, number][] = [
    [-0.86, -0.62, 0.2, 0.09], [0.9, -0.78, -0.2, 0.06], [-0.92, 0.5, -0.3, 0.07], [0.6, 0.78, 0.3, 0.05],
    [-0.62, -0.05, 0.6, 0.045], [0.94, 0.12, 0.5, 0.05], [-0.25, 0.92, 0.1, 0.04], [0.32, -0.9, 0.4, 0.04],
  ]
  return spots.slice(0, small ? 4 : spots.length).map(([x, y, z, size], i) => ({
    ...SOLIDS[i % SOLIDS.length], pos: [x, y, z], size: size * (small ? 1.5 : 1),
    spin: [0.11 + (i % 3) * 0.05, 0.17 - (i % 2) * 0.06, 0.05 + (i % 4) * 0.02], phase: i * 1.7,
  }))
}

export default function Background3D({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const darkRef = useRef(dark)
  const redraw = useRef<() => void>(() => {})

  useEffect(() => { darkRef.current = dark; redraw.current() }, [dark])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let still = !!reduce?.matches
    let small = window.innerWidth < 768
    let g = globe(small ? 110 : 190), shapes = makeShapes(small)
    let w = 0, h = 0, raf = 0, last = 0, t = 0
    const pointer = { x: 0, y: 0 }, cam = { x: 0, y: 0, s: 0 }

    function resize() {
      const r = canvas!.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5)
      w = r.width; h = r.height
      canvas!.width = Math.max(1, Math.round(w * ratio)); canvas!.height = Math.max(1, Math.round(h * ratio))
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
      const nowSmall = window.innerWidth < 768
      if (nowSmall !== small) { small = nowSmall; g = globe(small ? 110 : 190); shapes = makeShapes(small) }
    }

    function draw() {
      const dk = darkRef.current
      const rgb = dk ? '157,163,255' : '51,58,177'
      const strength = dk ? 1.7 : 1.6
      ctx!.clearRect(0, 0, w, h)
      const unit = Math.min(w, h), fov = 2.6
      const px = cam.x * 0.06, py = cam.y * 0.04 - cam.s * 0.0002

      // The globe: lower right on wide screens, lower centre on phones, partly off the edge.
      const gx = small ? w * 0.62 : w * 0.8, gy = small ? h * 0.86 : h * 0.72, gr = unit * (small ? 0.48 : 0.42)
      const ay = t * 0.06 + cam.x * 0.25, ax = -0.35 + cam.y * 0.15
      const proj = g.pts.map(p => {
        const [x, y, z] = rotate(p, ax, ay, 0.18)
        const k = fov / (fov + z)
        return [gx + (x * gr + px * unit) * k, gy - cam.s * 0.08 + (y * gr + py * unit) * k, z] as V3
      })
      ctx!.lineWidth = 1
      for (const [a, b] of g.links) {
        const depth = (2 - proj[a][2] - proj[b][2]) / 4 // 1 = front, 0 = back
        ctx!.strokeStyle = `rgba(${rgb},${(0.03 + depth * 0.12) * strength})`
        ctx!.beginPath(); ctx!.moveTo(proj[a][0], proj[a][1]); ctx!.lineTo(proj[b][0], proj[b][1]); ctx!.stroke()
      }
      for (const [x, y, z] of proj) {
        const depth = (1 - z) / 2
        ctx!.fillStyle = `rgba(${rgb},${(0.08 + depth * 0.3) * strength})`
        ctx!.beginPath(); ctx!.arc(x, y, 0.8 + depth * 1.6, 0, Math.PI * 2); ctx!.fill()
      }

      // Floating wireframe shapes: nearer ones move more with the pointer and look stronger.
      for (const s of shapes) {
        const bob = Math.sin(t * 0.35 + s.phase) * 0.03
        const near = 1 + s.pos[2]
        const cx = w / 2 + (s.pos[0] + px * near * 1.6) * w / 2
        const cy = h / 2 + (s.pos[1] + bob + py * near * 1.6) * h / 2 - cam.s * 0.04 * near
        const r = s.size * unit * (0.8 + near * 0.4)
        const pts = s.verts.map(v => {
          const [x, y, z] = rotate(v, t * s.spin[0] + s.phase, t * s.spin[1], t * s.spin[2])
          const k = fov / (fov + z)
          return [cx + x * r * k, cy + y * r * k, z] as V3
        })
        ctx!.lineWidth = 1.2
        for (const [a, b] of s.edges) {
          const depth = (2 - pts[a][2] - pts[b][2]) / 4
          ctx!.strokeStyle = `rgba(${rgb},${(0.06 + depth * 0.16 + s.pos[2] * 0.04) * strength})`
          ctx!.beginPath(); ctx!.moveTo(pts[a][0], pts[a][1]); ctx!.lineTo(pts[b][0], pts[b][1]); ctx!.stroke()
        }
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame)
      const minGap = small ? 33 : 16 // about 30 fps on phones
      if (now - last < minGap) return
      const dt = last ? Math.min(now - last, 100) / 1000 : 0
      last = now; t += dt
      cam.x += (pointer.x - cam.x) * 0.04; cam.y += (pointer.y - cam.y) * 0.04
      cam.s += (window.scrollY - cam.s) * 0.08
      draw()
    }
    function start() { if (!still && !raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame) } }
    function stop() { cancelAnimationFrame(raf); raf = 0 }

    const onMove = (e: PointerEvent) => { pointer.x = e.clientX / window.innerWidth * 2 - 1; pointer.y = e.clientY / window.innerHeight * 2 - 1 }
    const onVis = () => { if (document.hidden) stop(); else start() }
    const onResize = () => { resize(); draw() }
    const onReduce = () => { still = !!reduce?.matches; if (still) { stop(); draw() } else start() }

    redraw.current = () => { if (still || !raf) draw() }
    resize(); t = 8; draw()
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    reduce?.addEventListener?.('change', onReduce)
    start()
    return () => {
      stop()
      redraw.current = () => {}
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
      reduce?.removeEventListener?.('change', onReduce)
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" data-testid="bg-3d" className="bg-3d pointer-events-none fixed inset-0 -z-10 h-full w-full print:hidden" />
}
