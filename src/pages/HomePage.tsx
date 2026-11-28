import { HeroSection } from '../components/home/HeroSection'
import { EditorialSection, FeaturedSection, GiftsSection, ProductTabsSection, ServicesSection, TilesSection } from '../components/home/Sections'
import { useI18n } from '../i18n'
import { useSite } from '../state/site'

// The landing page is entirely driven by the API (/home): sections, their order, texts and images.
export function HomePage() {
  const { home, homeError, reloadHome } = useSite()
  const { t } = useI18n()

  if (homeError)
    return (
      <section className="ctn sec intro">
        <h1 className="ttl sec-title">{t.home.unavailableTitle}</h1>
        <p className="intro-p">{t.home.unavailableBody}</p>
        <button type="button" className="btn-out mt-m" onClick={reloadHome}>
          {t.common.tryAgain}
        </button>
      </section>
    )
  if (!home) return <div className="ctn hero-ctn" aria-busy="true"><div className="hero skeleton" /></div>

  return (
    <>
      {home.sections.map((section, index) => {
        switch (section.type) {
          case 'HERO':
            return <HeroSection key={section.id} section={section} priority={index === 0} />
          case 'PRODUCT_TABS':
            return <ProductTabsSection key={section.id} section={section} />
          case 'TILES':
            return <TilesSection key={section.id} section={section} />
          case 'FEATURED':
            return <FeaturedSection key={section.id} section={section} />
          case 'EDITORIAL':
            return <EditorialSection key={section.id} section={section} />
          case 'GIFTS':
            return <GiftsSection key={section.id} section={section} packages={home.giftPackages} />
          case 'SERVICES':
            return <ServicesSection key={section.id} section={section} />
          default:
            return null
        }
      })}
    </>
  )
}
