// 한국관광공사 TourAPI(KorService2) 중계. 서버에서만 실행합니다. (Cloudflare Pages Functions, Vite 개발 서버)
// 인증키는 환경변수 TOUR_API_KEY에서만 읽고, 응답과 로그에 넣지 않습니다.
const BASE = 'https://apis.data.go.kr/B551011/KorService2'
const REGION_CODES = ['11', '26', '51', '50'] // 서울, 부산, 강원, 제주 (법정동 시도코드)
const TYPES = ['12', '14', '15', '39'] // 관광지, 문화시설, 축제공연행사, 음식점
const POPULAR = ['경복궁', '해운대해수욕장', '성산일출봉']
const PER_GROUP = '6'
const BATCH = 4 // 초당 호출 한도를 넘지 않게 나눠서 부릅니다.

class ApiError extends Error {}

async function call(path, params, key, fetchImpl) {
  const query = new URLSearchParams({ serviceKey: key, MobileOS: 'WEB', MobileApp: 'WeekendTrip', _type: 'json', ...params })
  let data
  try {
    const res = await fetchImpl(`${BASE}/${path}?${query}`, { signal: AbortSignal.timeout(10000) })
    data = await res.json()
  } catch {
    throw new ApiError('API_UNREACHABLE')
  }
  if (data.response?.header?.resultCode !== '0000') {
    throw new ApiError(
      data.OpenAPI_ServiceResponse?.cmmMsgHeader?.errMsg ?? data.response?.header?.resultMsg ?? data.resultMsg ?? 'API_ERROR',
    )
  }
  const item = data.response.body.items?.item ?? [] // 결과가 없으면 items가 ""입니다.
  return Array.isArray(item) ? item : [item]
}

// 화면에 필요한 값만 내보냅니다.
const pick = ({ contentid, contenttypeid, lDongRegnCd, title, addr1, tel, firstimage, cpyrhtDivCd }) => ({
  contentid, contenttypeid, lDongRegnCd, title, addr1, tel, firstimage, cpyrhtDivCd,
})

const todayInKorea = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10).replaceAll('-', '')

async function getTours(key, fetchImpl) {
  const popularJobs = POPULAR.map((keyword) => async () => {
    const found = await call('searchKeyword2', { keyword, contentTypeId: '12', numOfRows: '10' }, key, fetchImpl)
    const hit = found.find((i) => i.title === keyword) ?? found.find((i) => i.title.startsWith(keyword))
    return { popular: true, items: hit ? [hit] : [] }
  })
  const groupJobs = REGION_CODES.flatMap((lDongRegnCd) =>
    TYPES.map((contentTypeId) => async () => {
      const common = { lDongRegnCd, numOfRows: PER_GROUP, arrange: 'O' } // O: 대표이미지가 있는 곳, 제목순
      const items =
        contentTypeId === '15'
          ? await call('searchFestival2', { ...common, eventStartDate: todayInKorea() }, key, fetchImpl) // 지난 축제 제외
          : await call('areaBasedList2', { ...common, contentTypeId }, key, fetchImpl)
      return { items: items.map((i) => ({ ...i, contenttypeid: i.contenttypeid || contentTypeId })) }
    }),
  )

  const jobs = [...popularJobs, ...groupJobs]
  const done = []
  for (let i = 0; i < jobs.length; i += BATCH) {
    done.push(...(await Promise.allSettled(jobs.slice(i, i + BATCH).map((job) => job()))))
    // 처음 묶음이 모두 실패하면(키 오류 등) 남은 호출로 한도를 쓰지 않습니다.
    if (done.every((r) => r.status === 'rejected')) throw done[0].reason
  }

  const ok = done.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  const items = new Map()
  const popularIds = []
  for (const group of ok) {
    for (const item of group.items) {
      if (!items.has(item.contentid)) items.set(item.contentid, pick(item))
      if (group.popular) popularIds.push(item.contentid)
    }
  }
  if (items.size === 0) throw new ApiError('NO_DATA')
  return { items: [...items.values()], popularIds, partial: ok.length < jobs.length }
}

async function getOverview(key, contentId, fetchImpl) {
  const [item] = await call('detailCommon2', { contentId }, key, fetchImpl)
  const overview = (item?.overview ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').trim()
  return { overview }
}

export async function handleApi(url, env, fetchImpl = fetch) {
  const { pathname, searchParams } = new URL(url)
  let key = (env.TOUR_API_KEY ?? '').trim()
  if (!key) return { status: 503, body: { error: 'NO_KEY' } }
  // Encoding 키를 넣어도 두 번 인코딩되지 않게 합니다.
  if (key.includes('%')) key = decodeURIComponent(key)

  try {
    if (pathname === '/api/tours') {
      const body = await getTours(key, fetchImpl)
      return { status: 200, body, maxAge: body.partial ? 0 : 6 * 3600 }
    }
    if (pathname === '/api/overview') {
      const contentId = searchParams.get('contentId') ?? ''
      if (!/^\d{1,10}$/.test(contentId)) return { status: 400, body: { error: 'BAD_CONTENT_ID' } }
      return { status: 200, body: await getOverview(key, contentId, fetchImpl), maxAge: 24 * 3600 }
    }
    return { status: 404, body: { error: 'NOT_FOUND' } }
  } catch (error) {
    return { status: 502, body: { error: error instanceof ApiError ? error.message : 'SERVER_ERROR' } }
  }
}

// Cloudflare Pages Functions용. 성공한 응답은 캐시해서 하루 호출 한도를 아낍니다.
export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url)
  const contentId = url.searchParams.get('contentId')
  // 쓰지 않는 쿼리를 붙여 캐시를 건너뛰지 못하게 합니다.
  const cacheKey = new Request(`${url.origin}${url.pathname}${contentId ? `?contentId=${encodeURIComponent(contentId)}` : ''}`)
  const cache = globalThis.caches?.default
  const hit = await cache?.match(cacheKey)
  if (hit) return hit

  const { status, body, maxAge } = await handleApi(request.url, env)
  const response = Response.json(body, {
    status,
    headers: { 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
  })
  if (cache && maxAge) waitUntil(cache.put(cacheKey, response.clone()))
  return response
}
