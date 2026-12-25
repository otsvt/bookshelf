// Catalogs know hundreds of genres. Here they are reduced to a short list.
export const GENRES = [
  'Фантастика', 'Фэнтези', 'Детективы', 'Ужасы', 'Проза', 'Поэзия', 'Детские',
  'Экономика', 'Политика', 'Философия', 'История', 'Биографии', 'Психология', 'Наука', 'Нон-фикшн',
]

// Order matters: the more specific rules come first.
const RULES = [
  ['Фэнтези', /фэнтези|fantasy/i],
  ['Фантастика', /фантастик|science fiction|sci-fi|киберпанк|антиутопи|dystopia/i],
  ['Ужасы', /хоррор|ужас|мистик|horror/i],
  ['Детективы', /детектив|триллер|detective|mystery|thriller|crime fiction/i],
  ['Поэзия', /поэзи|стих|поэма|poetry/i],
  ['Детские', /детск|сказк|juvenile|children/i],
  ['Биографии', /биограф|мемуар|biograph|memoir/i],
  ['Экономика', /эконом|бизнес|финанс|econom|business|finance/i],
  ['Политика', /полит|либерт|либерал|государств|politic|libert|liberalism|government/i],
  ['Философия', /философ|этика|philosoph|ethics/i],
  ['Психология', /психолог|self-help|psycholog/i],
  ['Проза', /реализм|проза|роман|повест|fiction|novel|short stories|literary collections/i],
  ['История', /истори|history/i],
  ['Наука', /наук|физик|биолог|математик|science|physics|biology|mathematics|computers/i],
]

const match = (text) => RULES.find(([, re]) => re.test(text))?.[0]

/** Google and Open Library: a list of categories. */
export function genreFromCategories(categories, title = '') {
  for (const c of categories) {
    if (/non-?fiction/i.test(c)) continue
    const g = match(c)
    if (g) return g
  }
  return categories.length ? genreFromText(title) || 'Нон-фикшн' : genreFromText(title)
}

const genreFromText = (text) =>
  RULES.filter(([g]) => ['Экономика', 'Политика', 'Философия', 'Психология'].includes(g))
    .find(([, re]) => re.test(text))?.[0] ?? ''

const FACTUAL = /документальн|эссе|монограф|публицист|очерк|учебн|энциклопед/i

/** FantLab: genre by reader votes or, without votes, by the kind of work. */
export function genreFromFantlab(work) {
  const votes = work.classificatory?.genre_group?.find((g) => g.genre_group_id === 1)?.genre ?? []
  for (const { label } of [...votes].sort((a, b) => b.percent - a.percent)) {
    const g = match(label)
    if (g) return g
  }
  const type = work.work_type ?? ''
  if (FACTUAL.test(type)) return genreFromText(`${work.work_name} ${work.work_description ?? ''}`) || 'Нон-фикшн'
  return match(type) ?? 'Проза'
}
