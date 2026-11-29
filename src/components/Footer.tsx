import { LangSwitch, useI18n } from '../i18n'
import { Link } from '../lib/router'
import { useSite } from '../state/site'
import { Icon } from './Icon'
import { LogoStack } from './Logo'

const INSTAGRAM = 'https://www.instagram.com/gladius_fragrance/'
// The server copies each new build of the customer app here (perfume-mobile, server/).
const ANDROID_APP = '/downloads/client/gladius-client.apk'

export function Footer() {
  const { categories, collections } = useSite()
  const { t, tr } = useI18n()
  const f = t.footer
  return (
    <footer className="footer">
      <div className="ctn footer-main">
        <LogoStack className="footer-logo" />
        <div className="foot">
          <nav aria-label={f.shop}>
            <span className="ttl foot-title">{f.shop}</span>
            <Link to="/shop">{f.allFragrances}</Link>
            {categories.map((category) => (
              <Link key={category.id} to={`/shop?category=${category.slug}`}>
                {tr(category, 'name')}
              </Link>
            ))}
            {collections.map((collection) => (
              <Link key={collection.id} to={`/shop?collection=${collection.slug}`}>
                {tr(collection, 'name')}
              </Link>
            ))}
          </nav>
          <nav aria-label={f.clientServices}>
            <span className="ttl foot-title">{f.clientServices}</span>
            <Link to="/#gift">{f.giftWrapping}</Link>
            <Link to="/account">{f.orderStatus}</Link>
            <a href={ANDROID_APP} download>
              {f.androidApp}
            </a>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              {t.common.contactUs}
            </a>
          </nav>
          <nav aria-label={f.account}>
            <span className="ttl foot-title">{f.account}</span>
            <Link to="/account">{f.signInOrders}</Link>
            <Link to="/shop?saved=1">{f.savedFragrances}</Link>
            <Link to="/checkout">{f.checkout}</Link>
          </nav>
          <div>
            <span className="ttl foot-title">{f.followUs}</span>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              <Icon name="instagram" size={16} />
              @gladius_fragrance
            </a>
            <p className="ttl foot-quote">{t.meta.quote}</p>
          </div>
        </div>
      </div>
      <div className="ctn footer-bottom">
        <span>© {new Date().getFullYear()} Gladius Fragrance</span>
        <LangSwitch />
        <span>{f.prices}</span>
      </div>
    </footer>
  )
}
