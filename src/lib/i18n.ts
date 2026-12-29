import { ref, watchEffect } from 'vue'
import { groupOf } from './genres.ts'
import { plural } from './text.ts'

const KEY = 'bookshelf-lang'
const saved = () => {
  try { return localStorage.getItem(KEY) } catch { return null }
}

export const LANGS = ['en', 'ru'] as const
export type Lang = (typeof LANGS)[number]
export const lang = ref<Lang>(LANGS.find((l) => l === saved()) ?? 'en')

export function setLang(value: Lang) {
  lang.value = value
  try { localStorage.setItem(KEY, value) } catch {}
}

const en = {
  appName: 'Bookshelf', pageTitle: 'Bookshelf: personal reading tracker',
  now: 'Reading', want: 'Want to read', read: 'Finished',
  filters: 'Filters', allBooks: 'All books', genres: 'Genres', authors: 'Authors', resetFilter: (v: string) => `Clear: ${v}`,
  find: 'Search', findOnShelf: 'Search the shelf', titleOrAuthor: 'Title or author', closeSearch: 'Close search',
  addBook: 'Add a book', more: 'More', language: 'Language',
  saveFile: 'Save shelf to a file', loadFile: 'Load from a file', removeDemo: 'Remove sample books', viewOnGithub: 'View on GitHub',
  storageNote: 'Your books are stored only in this browser. Use a file for backups or to move to another computer.',
  sync: 'Sync', syncTitle: 'Your shelf on all your devices',
  syncText: 'Confirm with your Google account to see the same books on your other devices. The books in this browser stay with you. We don’t see your email.',
  syncGoogle: 'Continue with Google', syncOn: 'Sync is on', syncStop: 'Turn off on this device',
  syncedAt: (time: string) => `Last updated at ${time}. You can see the same shelf on another device.`, syncBusy: 'Updating',
  syncOffline: 'No connection right now. Changes are saved here and will be sent later.',
  syncStarted: 'Sync is on', syncExpired: 'Sync is off: sign in with Google again. Your books are still here.',
  syncFailed: 'That didn’t work. Your books are safe, please try again.', syncUnavailable: 'Sync isn’t available yet',
  syncNote: 'Your books are stored in this browser and in your sync account. A file is an extra backup.',
  emptyTitle: 'Your shelf is empty', emptyText: 'Find a book by title or author. The cover, description and genre fill in by themselves.',
  addFirst: 'Add your first book', showDemo: 'See an example',
  notOnShelf: 'Not on your shelf', searchCatalogs: (q: string) => `Search catalogs for “${q}”`,
  undo: 'Undo', close: 'Close', back: 'Back', forward: 'Forward', shelf: 'Shelf',
  done: 'Finished', remove: 'Remove from shelf', edit: 'Edit', editBook: 'Edit book', save: 'Save', cancel: 'Cancel',
  newBook: 'New book', putOnShelf: 'Put on shelf', fillMyself: 'Fill in myself',
  query: 'Title, author or ISBN', searching: 'Searching', toShelf: 'Add to shelf', adding: 'Adding',
  nothingFound: 'The catalogs don’t have this book. That happens with rare editions and non-fiction: add it yourself and a cover will be drawn.',
  catalogsDown: 'The catalogs aren’t responding. Check your connection and try again, or fill in the book yourself.',
  noMore: 'That’s everything the catalogs found', moreFailed: 'Couldn’t load more books.', tryAgain: 'Try again',
  reelInvite: 'Not sure what to read next?', reelOpen: 'Try your luck', reelTitle: 'What to read next', reelSource: 'Spin from',
  spin: 'Spin', spinAgain: 'Spin again', startReading: 'Read it', reelSmall: 'The reel needs at least two books',
  reelPool: (n: number) => `${n} books in the reel`,
  title: 'Title', author: 'Author', authorHint: 'Separate several with commas', genre: 'Genre', noGenre: 'Not set', year: 'Year',
  about: 'About the book', coverLink: 'Cover link', pickImage: 'Choose image', noImage: 'Remove image',
  badImage: 'This image couldn’t be opened. Try a JPG, PNG or WebP.',
  needTitle: 'Enter a title so you can find the book later.', badLink: 'The cover link must start with https://',
  alreadyThere: 'This book is already on your shelf',
  moved: (title: string, status: string) => `“${title}” is now in “${status}”`, removed: (title: string) => `“${title}” removed from your shelf`,
  saveFailed: 'Couldn’t save: the browser isn’t allowing it', noStorage: 'The browser isn’t allowing storage. Is this a private window?',
  loaded: (n: number) => `Loaded ${n} ${n === 1 ? 'book' : 'books'} from the file`, loadedNone: 'All books from the file are already on your shelf',
  badFile: 'This isn’t a shelf file: no books found in it',
}

const ru: typeof en = {
  appName: 'Книжная полка', pageTitle: 'Книжная полка: личный список чтения',
  now: 'Читаю', want: 'Хочу прочитать', read: 'Прочитано',
  filters: 'Фильтры', allBooks: 'Все книги', genres: 'Жанры', authors: 'Авторы', resetFilter: (v: string) => `Сбросить: ${v}`,
  find: 'Найти', findOnShelf: 'Найти на полке', titleOrAuthor: 'Название или автор', closeSearch: 'Закрыть поиск',
  addBook: 'Добавить книгу', more: 'Ещё', language: 'Язык',
  saveFile: 'Сохранить полку в файл', loadFile: 'Загрузить из файла', removeDemo: 'Убрать примеры', viewOnGithub: 'Смотреть на GitHub',
  storageNote: 'Книги хранятся только в этом браузере. Файл нужен для копии и переноса на другой компьютер.',
  sync: 'Синхронизация', syncTitle: 'Полка на всех ваших устройствах',
  syncText: 'Подтвердите аккаунт Google, и эти же книги будут видны на других устройствах. Книги из этого браузера никуда не денутся. Почту мы не видим.',
  syncGoogle: 'Продолжить с Google', syncOn: 'Синхронизация включена', syncStop: 'Выключить на этом устройстве',
  syncedAt: (time: string) => `Последнее обновление в ${time}. Ту же полку можно смотреть на другом устройстве.`, syncBusy: 'Обновляю',
  syncOffline: 'Сейчас нет связи. Изменения сохранены здесь и отправятся позже.',
  syncStarted: 'Синхронизация включена', syncExpired: 'Синхронизация выключилась: войдите через Google ещё раз. Книги на месте.',
  syncFailed: 'Не получилось. Книги на месте, попробуйте ещё раз.', syncUnavailable: 'Синхронизация пока недоступна',
  syncNote: 'Книги хранятся в этом браузере и в вашем аккаунте синхронизации. Файл нужен для запасной копии.',
  emptyTitle: 'Полка пока пустая', emptyText: 'Найдите книгу по названию или автору. Обложка, описание и жанр подтянутся сами.',
  addFirst: 'Добавить первую книгу', showDemo: 'Посмотреть на примере',
  notOnShelf: 'На полке такой нет', searchCatalogs: (q: string) => `Искать «${q}» в каталогах`,
  undo: 'Вернуть', close: 'Закрыть', back: 'Назад', forward: 'Дальше', shelf: 'Полка',
  done: 'Прочитано', remove: 'Убрать с полки', edit: 'Изменить', editBook: 'Изменить книгу', save: 'Сохранить', cancel: 'Отмена',
  newBook: 'Новая книга', putOnShelf: 'Поставить на полку', fillMyself: 'Заполнить вручную',
  query: 'Название, автор или ISBN', searching: 'Ищу', toShelf: 'На полку', adding: 'Ставлю',
  nothingFound: 'В каталогах такой книги нет. Так бывает с редкими изданиями и нон-фикшном: заведите карточку вручную, обложка нарисуется.',
  catalogsDown: 'Каталоги не отвечают. Проверьте интернет и попробуйте ещё раз или заполните карточку вручную.',
  noMore: 'Это всё, что нашлось в каталогах', moreFailed: 'Не получилось загрузить ещё.', tryAgain: 'Попробовать снова',
  reelInvite: 'Не знаете, что читать дальше?', reelOpen: 'Испытать удачу', reelTitle: 'Что читать дальше', reelSource: 'Из чего крутить',
  spin: 'Крутить', spinAgain: 'Крутить ещё', startReading: 'Читать', reelSmall: 'Для барабана нужны хотя бы две книги',
  reelPool: (n: number) => `В барабане ${n} ${plural(n, 'книга', 'книги', 'книг')}`,
  title: 'Название', author: 'Автор', authorHint: 'Нескольких через запятую', genre: 'Жанр', noGenre: 'Не указан', year: 'Год',
  about: 'О книге', coverLink: 'Ссылка на обложку', pickImage: 'Выбрать картинку', noImage: 'Без картинки',
  badImage: 'Эту картинку не получилось открыть. Подойдёт JPG, PNG или WebP.',
  needTitle: 'Без названия книгу потом не найти. Впишите его.', badLink: 'Ссылка на обложку должна начинаться с https://',
  alreadyThere: 'Такая книга уже стоит на полке',
  moved: (title: string, status: string) => `«${title}» теперь в «${status}»`, removed: (title: string) => `«${title}» больше не на полке`,
  saveFailed: 'Не получилось сохранить: браузер не даёт записать данные', noStorage: 'Браузер не даёт хранить данные. Возможно, это приватное окно',
  loaded: (n: number) => `Из файла: ${n} ${plural(n, 'книга', 'книги', 'книг')}`, loadedNone: 'Все книги из файла уже на полке',
  badFile: 'Это не файл полки: книг в нём не нашлось',
}

export const messages = { en, ru }

type Messages = typeof en
export type MessageKey = keyof Messages
type Args<K extends MessageKey> = Messages[K] extends (...args: infer A) => string ? A : []

export function t<K extends MessageKey>(key: K, ...args: Args<K>): string {
  const m = messages[lang.value][key] as string | ((...args: Args<K>) => string)
  return typeof m === 'function' ? m(...args) : m
}

export const GENRES_EN: Record<string, string> = {
  Фантастика: 'Sci-fi and fantasy', Детективы: 'Crime', Ужасы: 'Horror', Проза: 'Fiction', Поэзия: 'Poetry',
  Детские: 'Children’s', Экономика: 'Economics', Политика: 'Politics', Философия: 'Philosophy', История: 'History',
  Биографии: 'Biography', Психология: 'Psychology', Наука: 'Science', 'Нон-фикшн': 'Non-fiction',
}
const GENRES_RU: Record<string, string> = { Фантастика: 'Фантастика и фэнтези' }
export function genreName(genre: string) {
  const g = groupOf(genre)
  return (lang.value === 'en' ? GENRES_EN : GENRES_RU)[g] ?? g
}

if (typeof document !== 'undefined') {
  watchEffect(() => {
    document.documentElement.lang = lang.value
    document.title = t('pageTitle')
  })
}
