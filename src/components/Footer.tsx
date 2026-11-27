import { Link } from '../lib/router'
import { useSite } from '../state/site'
import { Icon } from './Icon'
import { LogoStack } from './Logo'

const INSTAGRAM = 'https://www.instagram.com/gladius_fragrance/'

export function Footer() {
  const { categories, collections } = useSite()
  return (
    <footer className="footer">
      <div className="ctn footer-main">
        <LogoStack className="footer-logo" />
        <div className="foot">
          <nav aria-label="Shop">
            <span className="ttl foot-title">Shop</span>
            <Link to="/shop">All fragrances</Link>
            {categories.map((category) => (
              <Link key={category.id} to={`/shop?category=${category.slug}`}>
                {category.name}
              </Link>
            ))}
            {collections.map((collection) => (
              <Link key={collection.id} to={`/shop?collection=${collection.slug}`}>
                {collection.name}
              </Link>
            ))}
          </nav>
          <nav aria-label="Client services">
            <span className="ttl foot-title">Client Services</span>
            <Link to="/#gift">Gift wrapping</Link>
            <Link to="/account">Order status</Link>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              Contact us
            </a>
          </nav>
          <nav aria-label="Account">
            <span className="ttl foot-title">Account</span>
            <Link to="/account">Sign in / My orders</Link>
            <Link to="/shop?saved=1">Saved fragrances</Link>
            <Link to="/checkout">Checkout</Link>
          </nav>
          <div>
            <span className="ttl foot-title">Follow Us</span>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
              <Icon name="instagram" size={16} />
              @gladius_fragrance
            </a>
            <p className="ttl foot-quote">Silent elegance, unforgettable presence.</p>
          </div>
        </div>
      </div>
      <div className="ctn footer-bottom">
        <span>© {new Date().getFullYear()} Gladius Fragrance</span>
        <span>Prices in TMT</span>
      </div>
    </footer>
  )
}
