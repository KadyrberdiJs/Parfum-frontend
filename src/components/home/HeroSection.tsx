import { useEffect, useState } from 'react'
import { SmartLink } from '../../lib/router'
import type { HomeSection } from '../../lib/types'
import { Icon } from '../Icon'

const SLIDE_MS = 6500

// Boxed hero: slides fade into each other; each slide shows one or two pictures and a caption box.
export function HeroSection({ section, priority }: { section: HomeSection; priority: boolean }) {
  const slides = section.items.filter((item) => item.image)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (paused || slides.length < 2) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [paused, slides.length])

  if (slides.length === 0) return null
  const current = slides[index % slides.length]

  return (
    <section className="ctn hero-ctn" aria-roledescription="carousel" aria-label={section.title ?? 'Featured'}>
      <div className="hero">
        <div className="hero-stage">
          {slides.map((slide, slideIndex) => (
            <div key={slide.id} className={`slide${slideIndex === index ? ' on' : ''}`} aria-hidden={slideIndex !== index}>
              <div className="slide-grid">
                <img
                  className="kb"
                  src={slide.image!.url}
                  alt={slide.title ?? ''}
                  fetchPriority={priority && slideIndex === 0 ? 'high' : undefined}
                  loading={slideIndex === 0 ? undefined : 'lazy'}
                  decoding="async"
                />
                {slide.secondaryImage && <img className="kb" src={slide.secondaryImage.url} alt="" loading="lazy" decoding="async" />}
              </div>
            </div>
          ))}
          {slides.length > 1 && (
            <div className="hero-ctrl">
              <button className="hc-btn" aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} onClick={() => setPaused((value) => !value)}>
                <Icon name={paused ? 'play' : 'pause'} size={12} />
              </button>
              <div className="dashes" role="group" aria-label="Slides">
                {slides.map((slide, slideIndex) => (
                  <button key={slide.id} className={`dash${slideIndex === index ? ' on' : ''}`} aria-label={`Show slide ${slideIndex + 1}`} aria-pressed={slideIndex === index} onClick={() => setIndex(slideIndex)} />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="cap-box" key={current.id}>
          {current.eyebrow && <span className="cap-over">{current.eyebrow}</span>}
          {current.title && (
            <h1 className="ttl cap-title" aria-live="polite">
              {current.title}
            </h1>
          )}
          {current.linkUrl && (
            <SmartLink to={current.linkUrl} className="dlink">
              – {current.linkLabel || 'Discover More'} –
            </SmartLink>
          )}
        </div>
      </div>
    </section>
  )
}
