import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Maximize2 } from 'lucide-react'
import SafeImage from './SafeImage'
import { isVideoSrc } from './slides'
import { resolveMediaUrl } from '../api/client'

const ease = [0.16, 1, 0.3, 1]
const SWIPE = 60

function MediaItem({ src, alt, active }) {
  const ref = useRef(null)
  const video = isVideoSrc(src)

  useEffect(() => {
    if (!video || !ref.current) return
    if (active) ref.current.play().catch(() => {})
    else ref.current.pause()
  }, [active, video])

  if (video) {
    return <video ref={ref} src={resolveMediaUrl(src)} muted loop playsInline preload="metadata" aria-label={alt} />
  }
  // La imagen se ve completa (sin recortes) sobre un relleno difuminado de sí misma.
  return (
    <>
      <span className="spotlight-fill" style={{ backgroundImage: `url(${resolveMediaUrl(src)})` }} aria-hidden="true" />
      <SafeImage src={src} alt={alt} draggable={false} />
    </>
  )
}

// Posición en el carrusel 3D según la distancia al elemento activo.
function cardPose(offset, compact) {
  const abs = Math.abs(offset)
  const shift = compact ? 86 : 62
  return {
    x: `${offset * shift}%`,
    scale: abs === 0 ? 1 : compact ? 0.84 : 0.74 - (abs - 1) * 0.08,
    rotateY: compact ? 0 : offset * -22,
    opacity: abs === 0 ? 1 : abs === 1 ? (compact ? 0.4 : 0.55) : 0,
    filter: abs === 0 ? 'blur(0px) brightness(1)' : 'blur(3px) brightness(.4)',
    zIndex: 10 - abs,
  }
}

function useCompact() {
  const query = '(max-width: 720px)'
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setCompact(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return compact
}

export default function SpotlightGallery({ items, alt, open, show = true }) {
  const reduced = useReducedMotion()
  const compact = useCompact()
  const [active, setActive] = useState(0)
  const dragged = useRef(false)
  const strip = useRef(null)
  const total = items.length

  function go(direction) {
    setActive((value) => (value + direction + total) % total)
  }

  // Mantener visible la miniatura activa.
  useEffect(() => {
    const row = strip.current
    const thumb = row?.children[active]
    if (!row || !thumb) return
    row.scrollTo({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2, behavior: 'smooth' })
  }, [active])

  function onDragEnd(_, info) {
    if (info.offset.x < -SWIPE || info.velocity.x < -400) go(1)
    else if (info.offset.x > SWIPE || info.velocity.x > 400) go(-1)
    // Evita que soltar el arrastre se interprete como clic para ampliar.
    window.setTimeout(() => { dragged.current = false }, 0)
  }

  function onCardClick(offset, index) {
    if (dragged.current) return
    if (offset === 0) open(items, index)
    else setActive(index)
  }

  const current = items[active]

  return (
    <motion.section
      className="spotlight"
      aria-roledescription="carrusel"
      aria-label={alt}
      initial={reduced ? false : { opacity: 0, y: 24 }}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
      transition={{ duration: show ? 1.1 : 0.3, delay: show ? 0.12 : 0, ease }}
    >
      {/* Fondo ambiental: la imagen activa difuminada tiñe toda la escena. */}
      <div className="spotlight-ambient" aria-hidden="true">
        <AnimatePresence initial={false}>
          {!isVideoSrc(current) && (
            <motion.div
              key={current}
              className="spotlight-ambient-layer"
              style={{ backgroundImage: `url(${resolveMediaUrl(current)})` }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease }}
            />
          )}
        </AnimatePresence>
      </div>

      <motion.div
        className="spotlight-stage"
        drag={total > 1 ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragStart={() => { dragged.current = true }}
        onDragEnd={onDragEnd}
      >
        {items.map((src, index) => {
          let offset = index - active
          // Recorrido circular: el último queda a la izquierda del primero.
          if (total > 2) {
            if (offset > total / 2) offset -= total
            if (offset < -total / 2) offset += total
          }
          if (Math.abs(offset) > 2) return null
          const isActive = offset === 0
          return (
            <motion.button
              type="button"
              key={`${src}-${index}`}
              className={`spotlight-card ${isActive ? 'is-active' : ''}`}
              initial={false}
              animate={cardPose(offset, compact)}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 26, mass: 0.9 }}
              onClick={() => onCardClick(offset, index)}
              aria-label={isActive ? `Ampliar ${alt} ${index + 1}` : `Ver ${alt} ${index + 1}`}
              aria-current={isActive ? 'true' : undefined}
              tabIndex={Math.abs(offset) > 1 ? -1 : 0}
            >
              <MediaItem src={src} alt={`${alt} ${index + 1}`} active={isActive && show} />
              {isActive && (
                <span className="spotlight-expand" aria-hidden="true">
                  <Maximize2 size={15} /> {compact ? 'Ampliar' : 'Clic para ampliar'}
                </span>
              )}
            </motion.button>
          )
        })}
      </motion.div>

      {total > 1 && (
        <div className="spotlight-bar">
          <button type="button" className="spotlight-arrow" onClick={() => go(-1)} aria-label="Anterior">
            <ArrowLeft size={18} />
          </button>
          <div className="spotlight-strip" ref={strip}>
            {items.map((src, index) => (
              <button
                type="button"
                key={`${src}-${index}`}
                className={index === active ? 'is-active' : ''}
                onClick={() => setActive(index)}
                aria-label={`Ir a ${alt} ${index + 1}`}
              >
                {isVideoSrc(src) ? <video src={resolveMediaUrl(src)} muted preload="metadata" /> : <SafeImage src={src} alt="" loading="eager" />}
              </button>
            ))}
          </div>
          <span className="spotlight-count">
            {String(active + 1).padStart(2, '0')}<em>/{String(total).padStart(2, '0')}</em>
          </span>
          <button type="button" className="spotlight-arrow" onClick={() => go(1)} aria-label="Siguiente">
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </motion.section>
  )
}
