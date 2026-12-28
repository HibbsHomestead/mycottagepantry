import { useState, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'

export function PublicPhotoHero({
  children,
  home = false,
}: {
  children: ReactNode
  home?: boolean
}) {
  return (
    <>
      <section
        className={
          home ? 'home-hero-backdrop' : 'home-hero-backdrop public-compact-hero'
        }
        aria-labelledby={home ? 'home-heading' : undefined}
      >
        <div className="public-hero public-width">
          {home ? children : <div className="hero-copy">{children}</div>}
        </div>
      </section>
      <PublicMarquee />
    </>
  )
}

const marqueeText =
  'Know Your Costs · Organize Your Kitchen · Build Your Business · Made for Cottage Bakers'

function PublicMarquee() {
  const [paused, setPaused] = useState(false)

  return (
    <div className="home-marquee">
      <div className="home-marquee-window">
        <div className="home-marquee-track" data-paused={paused}>
          <span>{marqueeText}</span>
          <span aria-hidden="true">{marqueeText}</span>
        </div>
      </div>
      <button type="button" onClick={() => setPaused(!paused)}>
        {paused ? (
          <Play size={16} aria-hidden="true" />
        ) : (
          <Pause size={16} aria-hidden="true" />
        )}
        {paused ? 'Resume motion' : 'Pause motion'}
      </button>
    </div>
  )
}
