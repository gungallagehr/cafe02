import type { IncomingMessage, ServerResponse } from 'node:http'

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
  response: ServerResponse,
  statusCode: number,
  data: unknown,
) {
  response.statusCode = statusCode
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.end(JSON.stringify(data))
}

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: '주가 조회는 GET 요청만 지원합니다.' })
    return
  }

  const requestUrl = new URL(request.url ?? '/', 'http://localhost')
  const symbol = requestUrl.searchParams.get('symbol')
  if (!symbol || !['AAPL', 'NVDA', 'INTC', 'MSFT', 'TSLA'].includes(symbol)) {
    sendJson(response, 400, { error: '지원하지 않는 종목입니다.' })
    return
  }

  const apiKey = process.env.VITE_FINNHUB_KEY
  if (!apiKey) {
    sendJson(response, 503, {
      error: 'Vercel 프로젝트 환경 변수에 Finnhub API 키를 설정해 주세요.',
    })
    return
  }

  const quoteUrl = new URL('https://finnhub.io/api/v1/quote')
  quoteUrl.searchParams.set('symbol', symbol)
  quoteUrl.searchParams.set('token', apiKey)

  try {
    const upstream = await fetch(quoteUrl, {
      signal: AbortSignal.timeout(10000),
    })
    if (!upstream.ok) {
      sendJson(response, 502, {
        error: `Finnhub 주가 조회에 실패했습니다. (HTTP ${upstream.status})`,
      })
      return
    }

    let quote: unknown
    try {
      quote = await upstream.json()
    } catch {
      sendJson(response, 502, {
        error: 'Finnhub에서 올바른 시세를 받지 못했습니다.',
      })
      return
    }

    if (!isFinnhubQuote(quote)) {
      sendJson(response, 502, {
        error: 'Finnhub에서 올바른 시세를 받지 못했습니다.',
      })
      return
    }

    sendJson(response, 200, {
      currentPrice: quote.c,
      change: quote.d,
      changePercent: quote.dp,
      previousClose: quote.pc,
    })
  } catch {
    sendJson(response, 502, {
      error: 'Finnhub 서버에 연결할 수 없습니다.',
    })
  }
}
