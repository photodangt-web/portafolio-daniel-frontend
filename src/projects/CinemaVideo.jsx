import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Play } from 'lucide-react'
import { embedUrl, isVideoSrc } from './slides'
import { resolveMediaUrl } from '../api/client'

const ease = [0.16, 1, 0.3, 1]

// Datos del proveedor: id, URL de reproducción limpia (sin título, autor ni avatar) y miniatura.
function videoSource(url = '') {
  const value = url.trim()
  if (!value) return null
  if (isVideoSrc(value)) return { kind: 'file', src: resolveMediaUrl(value) }
  const embed = embedUrl(value)
  try {
    const parsed = new URL(embed)
    if (parsed.hostname.includes('player.vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop()
      // quality=1080p: arranca en Full HD en lugar de "Auto" (si el video tiene esa resolución).
      const params = new URLSearchParams({ autoplay: '1', quality: '1080p', title: '0', byline: '0', portrait: '0', badge: '0', dnt: '1', color: 'ffffff' })
      const hash = parsed.searchParams.get('h')
      if (hash) params.set('h', hash)
      return { kind: 'vimeo', id, play: `https://player.vimeo.com/video/${id}?${params}`, original: value }
    }
    if (parsed.hostname.includes('youtube.com')) {
      const id = parsed.pathname.split('/').pop()
      return {
        kind: 'youtube',
        id,
        play: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
        poster: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
      }
    }
  } catch {
    return null
  }
  return { kind: 'embed', play: embed }
}

// Vimeo no expone la miniatura en la URL: se pide a su oEmbed público.
function useVimeoPoster(source) {
  const [poster, setPoster] = useState('')
  useEffect(() => {
    if (source?.kind !== 'vimeo') return undefined
    let alive = true
    fetch(`https://vimeo.com/api/oembed.json?width=1920&url=${encodeURIComponent(source.original)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!alive || !data?.thumbnail_url) return
        // Pedir la miniatura en alta resolución en lugar de la de 640px.
        setPoster(data.thumbnail_url.replace(/_\d+x\d+/, '_1920x1080').replace(/-d_\d+x\d+/, '-d_1920x1080'))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [source?.kind, source?.original])
  return poster
}

export default function CinemaVideo({ url, title, show = true }) {
  const reduced = useReducedMotion()
  const source = videoSource(url)
  const vimeoPoster = useVimeoPoster(source)
  const [playing, setPlaying] = useState(false)
  const fileRef = useRef(null)
  const poster = source?.poster || vimeoPoster

  // Al salir del slide se detiene la reproducción.
  useEffect(() => {
    if (show) return
    setPlaying(false)
    fileRef.current?.pause()
  }, [show])

  if (!source) return null

  function start() {
    setPlaying(true)
    if (source.kind === 'file') fileRef.current?.play().catch(() => {})
  }

  return (
    <motion.div
      className={`cinema ${playing ? 'is-playing' : ''}`}
      initial={reduced ? false : { opacity: 0, y: 28, scale: 0.96 }}
      animate={show ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.98 }}
      transition={{ duration: show ? 1.2 : 0.35, delay: show ? 0.15 : 0, ease }}
    >
      {/* Halo de luz detrás del reproductor, tomado de la propia miniatura. */}
      <div className="cinema-glow" aria-hidden="true" style={poster ? { backgroundImage: `url(${poster})` } : undefined} />

      <div className="cinema-screen">
        {source.kind === 'file' ? (
          <video
            ref={fileRef}
            src={source.src}
            controls={playing}
            playsInline
            preload="metadata"
            onPlay={() => setPlaying(true)}
          />
        ) : (
          playing && (
            <iframe
              src={source.play}
              title={title}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
            />
          )
        )}

        <AnimatePresence>
          {!playing && (
            <motion.button
              type="button"
              className="cinema-poster"
              onClick={start}
              aria-label={`Reproducir video: ${title}`}
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.5, ease }}
            >
              {poster && <img src={poster} alt="" loading="lazy" decoding="async" />}
              <span className="cinema-shade" />
              <span className="cinema-play">
                <span className="cinema-play-ring" />
                <Play size={30} fill="currentColor" strokeWidth={0} />
              </span>
              <span className="cinema-label">Ver demo</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
