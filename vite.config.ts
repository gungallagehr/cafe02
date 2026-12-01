import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'

type FinnhubQuote = {
  c: number
  d: number
  dp: number
  pc: number
}

function isFinnhubQuote(value: unknown): value is FinnhubQuote {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const quote = value as Record<string, unknown>
  return ['c', 'd', 'dp', 'pc'].every(
    (key) => typeof quote[key] === 'number' && Number.isFinite(quote[key]),
  )
}

function sendJson(
  response: Parameters<Connect.NextHandleFunction>[1],
  statusCode: number,
  data: unknown,
) {
  response.statusCode = statusCode
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(data))
}

function stockQuoteProxy(apiKey: string): Plugin {
  const middleware: Connect.NextHandleFunction = (request, response, next) => {
    const requestUrl = new URL(request.url ?? '/', 'http://localhost')
    if (requestUrl.pathname !== '/api/stock-quote') {
      next()
      return
    }

    if (request.method !== 'GET') {
      sendJson(response, 405, { error: '주가 조회는 GET 요청만 지원합니다.' })
      return
    }

    const symbol = requestUrl.searchParams.get('symbol')
    if (
      !symbol ||
      !['AAPL', 'NVDA', 'INTC', 'MSFT', 'TSLA'].includes(symbol)
    ) {
      sendJson(response, 400, { error: '지원하지 않는 종목입니다.' })
      return
    }

    if (!apiKey) {
      sendJson(response, 503, {
        error: '.env.local에 Finnhub API 키가 설정되어 있지 않습니다.',
      })
      return
    }

    const quoteUrl = new URL('https://finnhub.io/api/v1/quote')
    quoteUrl.searchParams.set('symbol', symbol)
    quoteUrl.searchParams.set('token', apiKey)

    void fetch(quoteUrl, { signal: AbortSignal.timeout(10000) })
      .then(async (upstream) => {
        if (!upstream.ok) {
          sendJson(response, 502, {
            error: `Finnhub 주가 조회에 실패했습니다. (HTTP ${upstream.status})`,
          })
          return
        }

        const quote: unknown = await upstream.json()
        if (!isFinnhubQuote(quote)) {
          sendJson(response, 502, { error: 'Finnhub에서 올바른 시세를 받지 못했습니다.' })
          return
        }

        sendJson(response, 200, {
          currentPrice: quote.c,
          change: quote.d,
          changePercent: quote.dp,
          previousClose: quote.pc,
        })
      })
      .catch(() => {
        sendJson(response, 502, { error: 'Finnhub 서버에 연결할 수 없습니다.' })
      })
  }

  return {
    name: 'finnhub-stock-quote-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), stockQuoteProxy(env.VITE_FINNHUB_KEY ?? '')],
  }
})
