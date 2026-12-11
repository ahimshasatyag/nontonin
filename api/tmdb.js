const ALLOWED_ENDPOINT_PATTERN = /^\/movie\/(now_playing|upcoming|\d+)$/
const ALLOWED_QUERY_KEYS = new Set([
  'language',
  'region',
  'page',
  'append_to_response',
])

function readQueryParams(req) {
  const url = new URL(req.url || '/api/tmdb', 'http://localhost')
  return url.searchParams
}

function sendJson(res, status, payload, cacheControl) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl)
    if (cacheControl.includes('s-maxage')) {
      res.setHeader('CDN-Cache-Control', cacheControl)
      res.setHeader('Vercel-CDN-Cache-Control', cacheControl)
    }
  }
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(status).json(payload)
    return
  }
  res.statusCode = status
  res.end(JSON.stringify(payload))
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    sendJson(res, 405, {
      code: 'METHOD_NOT_ALLOWED',
      message: 'Hanya metode GET yang diizinkan.',
    })
    return
  }

  const searchParams = readQueryParams(req)
  const endpoint = (searchParams.get('endpoint') || '').trim()

  if (!ALLOWED_ENDPOINT_PATTERN.test(endpoint)) {
    sendJson(res, 400, {
      code: 'INVALID_ENDPOINT',
      message: 'Endpoint TMDB tidak valid.',
    })
    return
  }

  const baseUrl = (
    process.env.TMDB_BASE_URL ||
    process.env.VITE_TMDB_BASE_URL ||
    'https://api.themoviedb.org/3'
  )
    .trim()
    .replace(/\/+$/, '')

  const readAccessToken = (
    process.env.TMDB_READ_ACCESS_TOKEN ||
    process.env.VITE_TMDB_READ_ACCESS_TOKEN ||
    ''
  ).trim()

  const apiKey = (
    process.env.TMDB_API_KEY ||
    process.env.VITE_TMDB_API_KEY ||
    ''
  ).trim()

  if (!readAccessToken && !apiKey) {
    sendJson(
      res,
      500,
      {
        code: 'MISSING_CREDENTIALS',
        message:
          'Kredensial TMDB belum dikonfigurasi di Environment Variables Vercel.',
      },
      'no-store',
    )
    return
  }

  const buildUpstreamUrl = (withApiKey) => {
    const upstream = new URL(`${baseUrl}${endpoint}`)
    for (const [key, value] of searchParams.entries()) {
      if (ALLOWED_QUERY_KEYS.has(key) && value) {
        upstream.searchParams.set(key, value)
      }
    }
    if (withApiKey && apiKey) {
      upstream.searchParams.set('api_key', apiKey)
    }
    return upstream.toString()
  }

  try {
    const headers = { Accept: 'application/json' }
    if (readAccessToken) {
      headers.Authorization = `Bearer ${readAccessToken}`
    }

    let upstreamRes = await fetch(buildUpstreamUrl(!readAccessToken), {
      headers,
    })

    if (upstreamRes.status === 401 && apiKey && readAccessToken) {
      upstreamRes = await fetch(buildUpstreamUrl(true), {
        headers: { Accept: 'application/json' },
      })
    }

    const bodyText = await upstreamRes.text()
    let parsedBody
    try {
      parsedBody = JSON.parse(bodyText)
    } catch {
      parsedBody = {
        code: 'UPSTREAM_ERROR',
        message: `Respons TMDB tidak valid (status ${upstreamRes.status}).`,
      }
    }

    if (!upstreamRes.ok) {
      sendJson(
        res,
        upstreamRes.status,
        {
          code: 'HTTP_ERROR',
          message:
            parsedBody?.status_message ||
            `Permintaan TMDB gagal dengan status ${upstreamRes.status}.`,
        },
        'no-store',
      )
      return
    }

    sendJson(
      res,
      200,
      parsedBody,
      'public, max-age=120, s-maxage=600, stale-while-revalidate=3600',
    )
  } catch {
    sendJson(
      res,
      502,
      {
        code: 'NETWORK_ERROR',
        message: 'Tidak dapat terhubung ke server TMDB dari server proxy.',
      },
      'no-store',
    )
  }
}
