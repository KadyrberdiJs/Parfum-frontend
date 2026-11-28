import { Component, type ErrorInfo, type ReactNode } from 'react'
import { getMessages } from '../i18n'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    const t = getMessages().errors
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f6f4f0] px-6 text-center text-[#1e1b18]">
        <h1 className="ttl text-2xl">{t.pageTitle}</h1>
        <p className="mt-2 max-w-md text-sm text-[#5c554d]">{t.pageBody}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="btn-out"
            onClick={() => {
              this.setState({ hasError: false })
              window.location.reload()
            }}
          >
            {t.reload}
          </button>
          <a href="/" className="btn-out">
            {t.backHome}
          </a>
        </div>
      </div>
    )
  }
}
