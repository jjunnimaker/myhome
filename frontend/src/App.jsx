import { useEffect, useState } from 'react'
import { REGION_NAMES, CATEGORIES, sampleData, loadTours, loadOverview } from './data/tours'
import CategoryIcon from './CategoryIcon'
import Reviews from './Reviews'
import './App.css'

const STORAGE_KEY = 'favorites'

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    // 예전에 저장한 숫자 번호는 버리고 문자열 contentid만 남깁니다.
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

function Chips({ label, options, value, onPick, className }) {
  return (
    <div className={className} role="group" aria-label={label}>
      {['전체', ...options].map((name) => (
        <button key={name} type="button" aria-pressed={value === name} onClick={() => onPick(name)}>
          {name}
        </button>
      ))}
    </div>
  )
}

// 목록 응답에는 소개가 없어서, 누른 곳만 불러와 하루 호출 한도를 아낍니다.
function Overview({ id }) {
  const [state, setState] = useState({ status: 'idle', text: '' })

  const load = async () => {
    setState({ status: 'loading', text: '' })
    try {
      setState({ status: 'done', text: await loadOverview(id) })
    } catch {
      setState({ status: 'error', text: '' })
    }
  }

  if (state.status === 'done') return <p className="summary">{state.text || '등록된 소개가 없어요.'}</p>

  return (
    <button type="button" className="more" onClick={load} disabled={state.status === 'loading'}>
      {state.status === 'loading' ? '불러오는 중…' : state.status === 'error' ? '소개 다시 불러오기' : '소개 보기'}
    </button>
  )
}

function PlaceCard({ place, live, reviewsEnabled, liked, onToggle }) {
  const [broken, setBroken] = useState(false)
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(place.reviewCount)

  return (
    <li className="card">
      {place.image && !broken ? (
        <img className={place.noCrop ? 'no-crop' : undefined} src={place.image} alt="" onError={() => setBroken(true)} />
      ) : (
        <div className="no-image">
          <CategoryIcon category={place.category} />
        </div>
      )}
      <div className="card-body">
        <div className="card-title">
          <h2>{place.name}</h2>
          <button
            type="button"
            className="heart"
            aria-pressed={liked}
            aria-label={`${place.name} 찜하기`}
            onClick={() => onToggle(place.id)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" />
            </svg>
          </button>
        </div>
        <p className="tags">
          <span className="region">{place.region}</span>
          <span className="category">{place.category}</span>
        </p>
        {place.summary && <p className="summary">{place.summary}</p>}
        {live && <Overview id={place.id} />}
        {place.address && <p className="contact">{place.address}</p>}
        {place.tel && <p className="contact">전화 {place.tel}</p>}
        {place.credit && !broken && (
          <p className="credit">
            사진: <a href={place.credit.source} target="_blank" rel="noreferrer">{place.credit.author}</a>,{' '}
            <a href={place.credit.licenseUrl} target="_blank" rel="noreferrer">{place.credit.license}</a> (잘라서 표시)
          </p>
        )}
        {live && place.image && !broken && (
          <p className="credit">사진: 한국관광공사{place.license && ` (${place.license})`}</p>
        )}
        {reviewsEnabled && (
          <button type="button" className="more" aria-expanded={open} onClick={() => setOpen(!open)}>
            후기 {count}
          </button>
        )}
        {open && <Reviews placeId={place.id} onCountChange={(diff) => setCount((n) => n + diff)} />}
      </div>
    </li>
  )
}

function App() {
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('전체')
  const [category, setCategory] = useState('전체')
  const [onlyLiked, setOnlyLiked] = useState(false)
  const [favorites, setFavorites] = useState(loadFavorites)
  const [data, setData] = useState({ status: 'loading', places: [], popularIds: [] })

  useEffect(() => {
    let ignore = false
    loadTours()
      .then((tours) => !ignore && setData({ status: 'live', ...tours }))
      .catch((error) => !ignore && setData({ status: 'sample', reason: error.message, ...sampleData }))
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites))
    } catch {
      // 저장소를 쓸 수 없으면 새로고침 전까지만 유지됩니다.
    }
  }, [favorites])

  const toggle = (id) =>
    setFavorites((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  const { status, places, popularIds } = data
  const loading = status === 'loading'
  // 지금 목록에 없는 찜(끝난 축제 등)은 저장해 두되 개수에서는 뺍니다.
  const likedCount = places.filter((p) => favorites.includes(p.id)).length

  const word = query.trim().toLowerCase()
  const results = places.filter(
    (p) =>
      (region === '전체' || p.region === region) &&
      (category === '전체' || p.category === category) &&
      (!onlyLiked || favorites.includes(p.id)) &&
      [p.name, p.address].some((text) => text.toLowerCase().includes(word)),
  )
  const empty = !loading && results.length === 0
  const shown = empty ? places.filter((p) => popularIds.includes(p.id)) : results

  return (
    <main>
      <header className="sign">
        <div className="sign-inner">
          <h1>이번 주말 어디 갈까?</h1>
          <Chips className="regions" label="지역" options={REGION_NAMES} value={region} onPick={setRegion} />
        </div>
      </header>

      <input
        className="search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="여행지 이름이나 주소 검색"
        aria-label="여행지 검색"
      />

      <div className="filters">
        <Chips
          className="categories"
          label="카테고리"
          options={Object.values(CATEGORIES)}
          value={category}
          onPick={setCategory}
        />
        <button
          type="button"
          className="only-liked"
          aria-pressed={onlyLiked}
          onClick={() => setOnlyLiked(!onlyLiked)}
        >
          찜한 곳만 보기 {loading ? '' : likedCount}
        </button>
      </div>

      {loading && (
        <p className="notice" role="status">여행지를 불러오는 중…</p>
      )}
      {status === 'sample' && (
        <p className="notice" role="status">
          실제 관광정보를 불러오지 못해 <strong>예시 데이터</strong>를 보여주고 있어요. ({data.reason})
        </p>
      )}

      {empty && (
        <div className="empty" role="status">
          <strong>조건에 맞는 여행지가 없어요</strong>
          {shown.length > 0 && <p>대신 인기 여행지를 둘러보세요.</p>}
        </div>
      )}

      <ul className="cards">
        {shown.map((p) => (
          <PlaceCard
            key={p.id}
            place={p}
            live={status === 'live'}
            reviewsEnabled={status === 'live' && data.reviewsEnabled}
            liked={favorites.includes(p.id)} onToggle={toggle} />
        ))}
      </ul>
    </main>
  )
}

export default App
