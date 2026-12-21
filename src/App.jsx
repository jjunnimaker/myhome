import { useEffect, useState } from 'react'
import { places, REGIONS, CATEGORIES, POPULAR_IDS } from './data/tours'
import CategoryIcon from './CategoryIcon'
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

function PlaceCard({ place, liked, onToggle }) {
  const [broken, setBroken] = useState(false)

  return (
    <li className="card">
      {place.image && !broken ? (
        <img src={place.image} alt="" onError={() => setBroken(true)} />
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
        {place.address && <p className="contact">{place.address}</p>}
        {place.tel && <p className="contact">전화 {place.tel}</p>}
        {place.credit && !broken && (
          <p className="credit">
            사진: <a href={place.credit.source} target="_blank" rel="noreferrer">{place.credit.author}</a>,{' '}
            <a href={place.credit.licenseUrl} target="_blank" rel="noreferrer">{place.credit.license}</a> (잘라서 표시)
          </p>
        )}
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites))
    } catch {
      // 저장소를 쓸 수 없으면 새로고침 전까지만 유지됩니다.
    }
  }, [favorites])

  const toggle = (id) =>
    setFavorites((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  const word = query.trim().toLowerCase()
  const results = places.filter(
    (p) =>
      (region === '전체' || p.region === region) &&
      (category === '전체' || p.category === category) &&
      (!onlyLiked || favorites.includes(p.id)) &&
      [p.name, p.address].some((text) => text.toLowerCase().includes(word)),
  )
  const empty = results.length === 0
  const shown = empty ? places.filter((p) => POPULAR_IDS.includes(p.id)) : results

  return (
    <main>
      <header className="sign">
        <div className="sign-inner">
          <h1>이번 주말 어디 갈까?</h1>
          <Chips className="regions" label="지역" options={Object.values(REGIONS)} value={region} onPick={setRegion} />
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
          찜한 곳만 보기 {favorites.length}
        </button>
      </div>

      {empty && (
        <div className="empty" role="status">
          <strong>조건에 맞는 여행지가 없어요</strong>
          <p>대신 인기 여행지 3곳을 둘러보세요.</p>
        </div>
      )}

      <ul className="cards">
        {shown.map((p) => (
          <PlaceCard key={p.id} place={p} liked={favorites.includes(p.id)} onToggle={toggle} />
        ))}
      </ul>
    </main>
  )
}

export default App
