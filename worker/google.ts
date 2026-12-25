// Google Books search. The key lives only here, on the server, and never reaches the browser.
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

/** The part of the Google Books answer used here. */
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

  const q = new URL(request.url).searchParams.get('q')?.trim().slice(0, 200)
  if (!key || !q) return json({ items: [], disabled: !key })

  const url = new URL('https://www.googleapis.com/books/v1/volumes')
  url.search = new URLSearchParams({ q, maxResults: '12', printType: 'books', key }).toString()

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
