import { Link } from '../lib/router'

export function NotFoundPage() {
  return (
    <section className="ctn sec intro">
      <h1 className="ttl page-title">This page does not exist</h1>
      <p className="intro-p">The link may be old, or the page may have moved.</p>
      <Link to="/" className="dlink mt-s">
        – Back to the home page –
      </Link>
    </section>
  )
}
