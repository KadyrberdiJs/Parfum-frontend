import { useI18n } from '../i18n'
import { Link } from '../lib/router'

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <section className="ctn sec intro">
      <h1 className="ttl page-title">{t.notFound.title}</h1>
      <p className="intro-p">{t.notFound.body}</p>
      <Link to="/" className="dlink mt-s">
        – {t.notFound.back} –
      </Link>
    </section>
  )
}
