export interface GoogleBook {
  id: string
  title: string
  authors: string[]
  year: string
  about: string
  categories: string[]
  cover: string
}

export interface GoogleAnswer {
  items: GoogleBook[]
  disabled?: boolean
  error?: number | string
}

interface Volumes {
  items?: {
    id: string
    volumeInfo: {
      title?: string
      authors?: string[]
      publishedDate?: string
      description?: string
      categories?: string[]
      imageLinks?: { thumbnail?: string }
    }
  }[]
}

const PAGE = 20

const json = (data: GoogleAnswer, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': data.items?.length ? 'public, max-age=86400' : 'no-store',
    },
  })

export async function googleSearch(request: Request, key?: string): Promise<Response> {
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') return json({ items: [] }, 403)

  const params = new URL(request.url).searchParams
  const q = params.get('q')?.trim().slice(0, 200)
  const page = Math.min(Math.max(Math.trunc(Number(params.get('page'))) || 0, 0), 20)
  if (!key || !q) return json({ items: [], disabled: !key })

  const url = new URL('https://www.googleapis.com/books/v1/volumes')
  url.search = new URLSearchParams({
    q, maxResults: `${PAGE}`, startIndex: `${page * PAGE}`, printType: 'books', key,
  }).toString()

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return json({ items: [], error: res.status }, 502)
    const data = (await res.json()) as Volumes
    return json({
      items: (data.items ?? []).map(({ id, volumeInfo: v }) => ({
        id,
        title: v.title ?? '',
        authors: v.authors ?? [],
        year: v.publishedDate?.slice(0, 4) ?? '',
        about: v.description ?? '',
        categories: v.categories ?? [],
        cover: v.imageLinks?.thumbnail ?? '',
      })),
    })
  } catch {
    return json({ items: [], error: 'network' }, 502)
  }
}
