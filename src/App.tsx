import { useEffect, useState } from 'react'
import './App.css'

const stockSymbols = ['AAPL', 'NVDA', 'INTC', 'MSFT', 'TSLA'] as const
type StockSymbol = (typeof stockSymbols)[number]

type MarketListing =
  | { kind: 'stock'; symbol: StockSymbol; company: string }
  | { kind: 'private'; company: string }

const marketListings: MarketListing[] = [
  { kind: 'stock', symbol: 'AAPL', company: 'Apple' },
  { kind: 'stock', symbol: 'NVDA', company: 'NVIDIA' },
  { kind: 'stock', symbol: 'INTC', company: 'Intel' },
  { kind: 'stock', symbol: 'MSFT', company: 'Microsoft' },
  { kind: 'stock', symbol: 'TSLA', company: 'Tesla' },
  { kind: 'private', company: '앤트로픽' },
]

type StockQuote = {
  currentPrice: number
  change: number
  changePercent: number
  previousClose: number
}

type MarketState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; quotes: Record<StockSymbol, StockQuote> }

function isStockQuote(value: unknown): value is StockQuote {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const quote = value as Record<string, unknown>
  return ['currentPrice', 'change', 'changePercent', 'previousClose'].every(
    (key) => typeof quote[key] === 'number' && Number.isFinite(quote[key]),
  )
}

function isApiError(value: unknown): value is { error: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof value.error === 'string'
  )
}

async function fetchStockQuote(
  symbol: StockSymbol,
  signal: AbortSignal,
): Promise<StockQuote> {
  const response = await fetch(`/api/stock-quote?symbol=${symbol}`, { signal })
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error(
      response.ok
        ? '주가 API가 JSON이 아닌 응답을 반환했습니다.'
        : `주가 API에 연결할 수 없습니다. (HTTP ${response.status})`,
    )
  }

  const result: unknown = await response.json()

  if (!response.ok) {
    throw new Error(
      isApiError(result) ? result.error : '주가 정보를 불러오지 못했습니다.',
    )
  }

  if (!isStockQuote(result)) {
    throw new Error('주가 정보의 형식이 올바르지 않습니다.')
  }

  return result
}

function formatUsd(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)
}

const signatureMenus = [
  {
    number: '01',
    name: '로즈 크림 라떼',
    englishName: 'Rose Cream Latte',
    description: '장미 향을 머금은 부드러운 크림과 깊은 에스프레소.',
    price: '8,500',
    image:
      'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?auto=format&fit=crop&w=900&q=85',
    alt: '장미빛 크림이 올라간 라떼',
  },
  {
    number: '02',
    name: '다크 초콜릿 모카',
    englishName: 'Dark Chocolate Mocha',
    description: '벨기에 다크 초콜릿과 에스프레소의 우아한 만남.',
    price: '9,000',
    image:
      'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=85',
    alt: '진한 초콜릿 커피',
  },
  {
    number: '03',
    name: '바닐라 빈 밀푀유',
    englishName: 'Vanilla Bean Mille-feuille',
    description: '겹겹이 바삭한 페이스트리에 바닐라 빈을 더했습니다.',
    price: '11,000',
    image:
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=85',
    alt: '바닐라 크림을 곁들인 디저트',
  },
  {
    number: '04',
    name: '시즌 베리 타르트',
    englishName: 'Seasonal Berry Tart',
    description: '제철 베리와 산뜻한 크렘 파티시에의 조화.',
    price: '10,000',
    image:
      'https://images.unsplash.com/photo-1488477304112-4944851de03d?auto=format&fit=crop&w=900&q=85',
    alt: '과일과 크림을 올린 타르트',
  },
]

function App() {
  const [marketState, setMarketState] = useState<MarketState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchStockQuote('AAPL', controller.signal),
      fetchStockQuote('NVDA', controller.signal),
      fetchStockQuote('INTC', controller.signal),
      fetchStockQuote('MSFT', controller.signal),
      fetchStockQuote('TSLA', controller.signal),
    ])
      .then(([apple, nvidia, intel, microsoft, tesla]) => {
        setMarketState({
          status: 'success',
          quotes: {
            AAPL: apple,
            NVDA: nvidia,
            INTC: intel,
            MSFT: microsoft,
            TSLA: tesla,
          },
        })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setMarketState({
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : '주가 정보를 불러오지 못했습니다.',
          })
        }
      })

    return () => controller.abort()
  }, [])

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#home" aria-label="메종 벨루어 홈">
          <span className="brand-mark" aria-hidden="true">✳</span>
          <span className="brand-name">MAISON VELOURS</span>
          <span className="brand-caption">SEOUL · EST. 1924</span>
        </a>
        <nav className="main-nav" aria-label="주요 메뉴">
          <a href="#story">우리의 이야기</a>
          <a href="#menu">시그니처 메뉴</a>
          <a href="#visit">오시는 길</a>
        </nav>
        <a className="header-cta" href="#visit">방문 예약 <span aria-hidden="true">↗</span></a>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span /> A LITTLE PARIS IN SEOUL <span /></p>
          <h1>시간이 머무는 곳,<br /><em>메종 벨루어</em></h1>
          <p className="hero-description">
            오래된 파리의 살롱처럼, 한 잔의 커피와 느린 오후를
            정성스럽게 준비합니다.
          </p>
          <a className="gold-button" href="#menu">메뉴 둘러보기 <span aria-hidden="true">→</span></a>
          <div className="hero-note">
            <span className="note-line" />
            <span>매일 구워내는 디저트와<br />천천히 내리는 커피</span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-frame">
            <img
              src="https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1500&q=90"
              alt="따뜻한 빛이 감도는 클래식한 카페 내부"
            />
          </div>
          <div className="image-seal" aria-label="정성으로 내린 커피">
            <span>BREWED</span>
            <strong>WITH<br />LOVE</strong>
            <span>✳ · ✳</span>
          </div>
          <span className="hero-side-caption">THE ART OF SLOW LIVING — 37°33' N</span>
        </div>
        <div className="hero-index"><span>01</span><i /> 03</div>
      </section>

      <section className="intro" id="story">
        <span className="ornament" aria-hidden="true">❧</span>
        <p>GOOD COFFEE, BEAUTIFUL MOMENTS</p>
        <h2>오늘의 한 잔이<br className="mobile-break" /> 오래도록 기억되도록.</h2>
        <span className="intro-rule" />
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading">
          <div>
            <p className="eyebrow"><span /> FROM OUR SALON <span /></p>
            <h2>시그니처 메뉴</h2>
          </div>
          <p className="section-description">
            계절의 재료와 작은 정성을 담아<br />
            메종 벨루어만의 방식으로 완성했습니다.
          </p>
        </div>
        <div className="menu-grid">
          {signatureMenus.map((menu) => (
            <article className="menu-card" key={menu.number}>
              <div className="menu-image">
                <img src={menu.image} alt={menu.alt} loading="lazy" />
                <span className="menu-number">{menu.number}</span>
              </div>
              <div className="menu-card-heading">
                <div>
                  <h3>{menu.name}</h3>
                  <p className="menu-english">{menu.englishName}</p>
                </div>
                <span className="menu-price">{menu.price}<small>원</small></span>
              </div>
              <p className="menu-description">{menu.description}</p>
            </article>
          ))}
        </div>
        <section className="market-board" aria-labelledby="market-title">
          <div className="market-intro">
            <p className="market-kicker">MARKET WATCH · NASDAQ</p>
            <h3 id="market-title">오늘의 주가</h3>
            <p>미국 시장 시세 · USD · Anthropic 비상장</p>
          </div>
          <div className="market-quotes" aria-live="polite">
            {marketState.status === 'loading' && (
              <p className="market-message">주가 정보를 불러오는 중입니다…</p>
            )}
            {marketState.status === 'error' && (
              <p className="market-message market-error" role="status">
                {marketState.message}
              </p>
            )}
            {marketState.status === 'success' &&
              marketListings.map((listing) => {
                if (listing.kind === 'private') {
                  return (
                    <article
                      className="stock-quote private-quote"
                      key={listing.company}
                      aria-label={`${listing.company}: 비상장사, 공개 주가 없음`}
                    >
                      <span className="stock-company">{listing.company}</span>
                      <span className="stock-symbol">PRIVATE COMPANY</span>
                      <strong>비상장</strong>
                      <span className="private-note">공개 주가 없음</span>
                    </article>
                  )
                }

                const { symbol, company } = listing
                const quote = marketState.quotes[symbol]
                const isPositive = quote.change >= 0

                return (
                  <article className="stock-quote" key={symbol} aria-label={`${company} 주가`}>
                    <span className="stock-company">{company}</span>
                    <span className="stock-symbol">{symbol}</span>
                    <strong>{formatUsd(quote.currentPrice)}</strong>
                    <span className={isPositive ? 'stock-change is-positive' : 'stock-change is-negative'}>
                      {isPositive ? '▲' : '▼'} {formatUsd(Math.abs(quote.change))} (
                      {Math.abs(quote.changePercent).toFixed(2)}%)
                    </span>
                  </article>
                )
              })}
          </div>
        </section>
      </section>

      <section className="visit-section" id="visit">
        <div className="visit-ornament" aria-hidden="true">✳</div>
        <p className="eyebrow"><span /> YOUR TABLE IS WAITING <span /></p>
        <h2>느긋한 오후를<br /><em>예약하세요.</em></h2>
        <p className="visit-copy">서울 종로구 서순라길 28 · 매일 10:00–21:00</p>
        <a className="gold-button" href="mailto:hello@maisonvelours.kr">방문 문의하기 <span aria-hidden="true">↗</span></a>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="#home">MAISON VELOURS<span>✳</span></a>
        <p>오래도록 머물고 싶은, 당신만의 작은 살롱.</p>
        <div className="footer-bottom">
          <span>© 2025 MAISON VELOURS. ALL RIGHTS RESERVED.</span>
          <div><a href="#visit">INSTAGRAM</a><a href="#visit">CONTACT</a></div>
          <a href="#home" className="back-top">BACK TO TOP ↑</a>
        </div>
      </footer>
    </main>
  )
}

export default App
