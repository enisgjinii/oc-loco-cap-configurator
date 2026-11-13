import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import gsap from 'gsap'
import CapViewer from './CapViewer'
import { emblemCanvas } from './emblems'

/**
 * Host-page contract (Shopify theme):
 *   window.OC_LOCO_CONFIG = { productName, basePrice, sidePrice, debug, variant: 'text' | 'tiles', initial: { left, right } }
 *   window 'oc-loco:apply-selections' → detail { price, left, right, properties }
 *   window 'oc-loco:add-to-cart'      → detail { price, properties }
 *   window 'oc-loco:close'
 * Dev URL params: ?screen=A|B opens a modal on load, ?variant=tiles picks mockup B for the "Add" button.
 */
const params = new URLSearchParams(location.search)
const CONFIG = {
  productName: 'Classic Snapback Hat',
  basePrice: 59,
  sidePrice: 10,
  tint: '#141414',
  debug: true, // top bar that jumps between the three mockup screens; set false in production
  variant: params.get('variant') === 'tiles' ? 'tiles' : 'text',
  initial: {},
  ...(window.OC_LOCO_CONFIG ?? {}),
}

const LEFT = [
  ['none', 'None'],
  ['hecho', 'Hecho en México'],
  ['serape', 'Serape Flag'],
  ['oranges', 'Oranges'],
]
const RIGHT = [
  ['none', 'None'],
  ['orange', 'Orange'],
  ['anaheim', 'Anaheim'],
  ['santaana', 'Santa Ana'],
  ['buenapark', 'Buena Park'],
  ['fullerton', 'Fullerton'],
]
const GALLERY = [
  { id: 'front', label: 'Front', angle: 0, view: 'front' },
  { id: 'back', label: 'Back', angle: Math.PI, view: 'back' },
  { id: 'side', label: 'Side', angle: -Math.PI / 2, view: 'right' },
]

const labelOf = (list, id) => (list.find(([k]) => k === id) ?? list[0])[1]
const validId = (list, id) => (list.some(([k]) => k === id) ? id : 'none')
const money = (n) => `$${n}`
const spring = { type: 'spring', stiffness: 520, damping: 40 }
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }))

const picks = (sel) => [['Left', LEFT, sel.left], ['Right', RIGHT, sel.right]].filter(([, , id]) => id !== 'none')
const priceOf = (sel) => CONFIG.basePrice + picks(sel).length * CONFIG.sidePrice
const propsOf = (sel) => ({ 'Left side': labelOf(LEFT, sel.left), 'Right side': labelOf(RIGHT, sel.right) })

/* ---------- small pieces ---------- */

function Thumb({ id }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    const ctx = cv.getContext('2d')
    ctx.drawImage(emblemCanvas(id, cv.width, '#141414'), 0, 0)
    if (id === 'none') {
      const s = cv.width
      ctx.strokeStyle = 'rgba(255,255,255,.4)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(s / 2, s / 2, s * 0.16, 0, Math.PI * 2)
      ctx.moveTo(s * 0.39, s * 0.61)
      ctx.lineTo(s * 0.61, s * 0.39)
      ctx.stroke()
    }
  }, [id])
  return <canvas ref={ref} width={160} height={160} className="thumb" aria-hidden="true" />
}

/** Counts to the new value so a total never just jumps. */
function Price({ value }) {
  const ref = useRef(null)
  const shown = useRef(value)
  useEffect(() => {
    const state = { v: shown.current }
    const tween = gsap.to(state, {
      v: value,
      duration: 0.5,
      ease: 'power3.out',
      onUpdate: () => {
        shown.current = state.v
        if (ref.current) ref.current.textContent = money(Math.round(state.v))
      },
    })
    return () => tween.kill()
  }, [value])
  return <span ref={ref}>{money(value)}</span>
}

/** Real radio inputs: arrow keys, focus and screen readers work without extra code. */
function OptionGroup({ name, title, options, value, onChange, variant }) {
  return (
    <fieldset className="group">
      <legend>{title}</legend>
      <div className="options" data-count={options.length}>
        {options.map(([id, label]) => (
          <label key={id} className="option">
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            <span className="face">
              {variant === 'tiles' && <Thumb id={id} />}
              <span className="label">{label}</span>
              {value === id && <motion.span layoutId={`ring-${name}`} className="ring" transition={spring} />}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const Chevron = ({ dir }) => (
  <svg width="9" height="14" viewBox="0 0 9 14" aria-hidden="true">
    <path d={dir === 'left' ? 'M7.5 1L1.5 7l6 6' : 'M1.5 1l6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* ---------- screen 1: product page ---------- */

function ProductPage({ applied, onOpen }) {
  const [active, setActive] = useState('front')
  const [hero, setHero] = useState({ angle: 0, n: 0 })
  const [added, setAdded] = useState(false)
  const chosen = picks(applied)
  const total = priceOf(applied)

  const go = (g) => {
    setActive(g.id)
    setHero((h) => ({ angle: g.angle, n: h.n + 1 }))
  }
  const step = (d) => {
    const i = Math.max(0, GALLERY.findIndex((g) => g.id === active))
    go(GALLERY[(i + d + GALLERY.length) % GALLERY.length])
  }
  const addToCart = () => {
    emit('oc-loco:add-to-cart', { price: total, properties: propsOf(applied) })
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  return (
    <main className="pdp">
      <CapViewer className="gallery" left={applied.left} right={applied.right} tint={CONFIG.tint} hero={hero} onGrab={() => setActive(null)}>
        <div className="thumbs" role="tablist" aria-label="Cap views">
          {GALLERY.map((g) => (
            <button key={g.id} role="tab" aria-selected={active === g.id} aria-label={g.label} className={`thumb-btn ${active === g.id ? 'on' : ''}`} onClick={() => go(g)}>
              <span className="thumb-cell" data-angle={g.view} />
            </button>
          ))}
        </div>
        <div className="hero-cell" data-angle="hero" aria-label="Cap preview. Drag to rotate." />
        <button className="arrow prev" onClick={() => step(-1)} aria-label="Previous view"><Chevron dir="left" /></button>
        <button className="arrow next" onClick={() => step(1)} aria-label="Next view"><Chevron dir="right" /></button>
      </CapViewer>

      <section className="info">
        <h1>{CONFIG.productName}</h1>
        <p className="price">{money(CONFIG.basePrice)}</p>
        <p className="desc">
          A classic snapback with bold OC lettering, signature color accents, and a flat brim. Rooted in timeless streetwear style, this cap brings a clean, confident finish to any everyday fit.
        </p>

        <div className="card">
          <h2>Make it yours</h2>
          <p>Rep your city or choose a side design. Customize one side or both.</p>
          <div className="card-row">
            <div>
              <b>Add Side Embroidery</b>
              <span>
                {chosen.length ? chosen.map(([side, list, id]) => `${side}: ${labelOf(list, id)}`).join(' · ') : `From ${money(CONFIG.sidePrice)}`}
              </span>
            </div>
            <button className="pill" onClick={onOpen}>{chosen.length ? 'Edit' : 'Add'}</button>
          </div>
        </div>

        <button className="cart" onClick={addToCart}>
          {added ? 'Added to cart' : <>Add to cart <i>·</i> <Price value={total} /></>}
        </button>
      </section>
    </main>
  )
}

/* ---------- screens 2 and 3: modal ---------- */

function Configurator({ variant, draft, setDraft, onClose, onApply }) {
  const tiles = variant === 'tiles'
  const total = priceOf(draft)
  const chosen = picks(draft)
  const [applied, setApplied] = useState(false)

  const apply = () => {
    onApply()
    setApplied(true)
    setTimeout(() => setApplied(false), 1200)
  }

  return (
    <motion.div
      className={`modal ${tiles ? 'is-tiles' : 'is-text'}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${CONFIG.productName}`}
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
    >
      <header className="bar">
        <button className="close" onClick={onClose}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Close
        </button>
        <span className="product">{CONFIG.productName}</span>
      </header>

      <div className="body">
        <CapViewer className="views" left={draft.left} right={draft.right} tint={CONFIG.tint}>
          <figure className="cell" data-angle="left"><figcaption>LEFT SIDE</figcaption></figure>
          <figure className="cell" data-angle="right"><figcaption>RIGHT SIDE</figcaption></figure>
        </CapViewer>

        <aside className="config">
          <div className="config-scroll">
            <h2>Make it yours</h2>
            <p className="sub">{tiles ? 'Rep your city or choose a side design. Customize one side or both.' : 'Customize one side or both.'}</p>
            <OptionGroup name="left" title={tiles ? 'LEFT SIDE' : 'Left side'} options={LEFT} value={draft.left} onChange={(left) => setDraft((d) => ({ ...d, left }))} variant={variant} />
            {tiles && <hr className="rule" />}
            <OptionGroup name="right" title={tiles ? 'RIGHT SIDE' : 'Right side'} options={RIGHT} value={draft.right} onChange={(right) => setDraft((d) => ({ ...d, right }))} variant={variant} />
          </div>

          <div className="config-foot">
            <div className="summary">
              <div className="row"><span>{CONFIG.productName}</span><span>{money(CONFIG.basePrice)}</span></div>
              <AnimatePresence initial={false}>
                {chosen.map(([side, list, id]) => (
                  <motion.div key={side} className="row" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }}>
                    <span>{side}: {labelOf(list, id)}</span>
                    <span>+{money(CONFIG.sidePrice)}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
              <div className="row total"><span>Total</span><Price value={total} /></div>
            </div>
            <motion.button className="apply" whileTap={{ scale: 0.985 }} onClick={apply}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={applied ? 'done' : 'idle'} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.16 }}>
                  {applied ? 'Selections applied' : 'Apply selections'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </aside>
      </div>
    </motion.div>
  )
}

/* ---------- app ---------- */

const SCREENS = [
  ['page', '1  Product page'],
  ['A', '2  Modal A'],
  ['B', '3  Modal B'],
]

export default function App() {
  const initial = { left: validId(LEFT, CONFIG.initial.left), right: validId(RIGHT, CONFIG.initial.right) }
  const [applied, setApplied] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [screen, setScreen] = useState(['A', 'B'].includes(params.get('screen')) ? params.get('screen') : 'page')
  const open = screen !== 'page'

  const show = (next) => {
    if (next !== 'page' && !open) setDraft(applied) // a fresh modal starts from what is applied
    setScreen(next)
  }
  const openModal = () => show(CONFIG.variant === 'tiles' ? 'B' : 'A')
  const close = () => {
    setScreen('page')
    emit('oc-loco:close')
  }
  const apply = () => {
    setApplied(draft)
    setScreen('page')
    emit('oc-loco:apply-selections', {
      price: priceOf(draft),
      left: { id: draft.left, name: labelOf(LEFT, draft.left) },
      right: { id: draft.right, name: labelOf(RIGHT, draft.right) },
      properties: propsOf(draft),
    })
  }

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && open && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <MotionConfig reducedMotion="user">
      <div className={`app ${CONFIG.debug ? 'has-debug' : ''}`}>
        {CONFIG.debug && (
          <div className="debug" role="toolbar" aria-label="Debug: switch screen">
            <span>Debug view</span>
            {SCREENS.map(([id, label]) => (
              <button key={id} className={screen === id ? 'on' : ''} onClick={() => (id === 'page' ? setScreen('page') : show(id))}>
                {label}
              </button>
            ))}
          </div>
        )}

        <ProductPage applied={applied} onOpen={openModal} />

        <AnimatePresence>
          {open && (
            <motion.div
              key="overlay"
              className="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onMouseDown={(e) => e.target === e.currentTarget && close()}
            >
              <Configurator variant={screen === 'B' ? 'tiles' : 'text'} draft={draft} setDraft={setDraft} onClose={close} onApply={apply} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
