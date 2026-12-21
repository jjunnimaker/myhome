import { useEffect, useState } from 'react'
import { places, REGIONS, CATEGORIES } from './data/places'
import './App.css'

const STORAGE_KEY = 'favorites'

function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function PlaceCard({ place, liked, onToggle }) {
  const [broken, setBroken] = useState(false)

  return (
    <li className="card">
      {place.image && !broken ? (
        <img src={place.image} alt="" onError={() => setBroken(true)} />
      ) : (
        <div className="no-image" aria-hidden="true">{CATEGORIES[place.category]}</div>
      )}
      <div className="card-body">
        <div className="card-title">
          <h3>{place.name}</h3>
          <button
            type="button"
            className="heart"
            aria-pressed={liked}
            aria-label={`${place.name} 찜하기`}
            onClick={() => onToggle(place.id)}
          >
            {liked ? '♥' : '♡'}
          </button>
        </div>
        <p className="tags">{place.region} · {place.category}</p>
        <p>{place.summary}</p>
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
      [p.name, ...p.keywords].some((text) => text.toLowerCase().includes(word)),
  )

  const renderList = (list) => (
    <ul className="cards">
      {list.map((p) => (
        <PlaceCard key={p.id} place={p} liked={favorites.includes(p.id)} onToggle={toggle} />
      ))}
    </ul>
  )

  return (
    <main>
      <h1>이번 주말 어디 갈까?</h1>

      <div className="controls">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="여행지 이름이나 키워드 검색"
          aria-label="검색"
        />
        <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="지역">
          <option value="전체">지역 전체</option>
          {REGIONS.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="카테고리">
          <option value="전체">카테고리 전체</option>
          {Object.keys(CATEGORIES).map((c) => <option key={c}>{c}</option>)}
        </select>
        <label>
          <input type="checkbox" checked={onlyLiked} onChange={(e) => setOnlyLiked(e.target.checked)} />
          찜한 곳만 보기 ({favorites.length})
        </label>
      </div>

      {results.length > 0 ? (
        renderList(results)
      ) : (
        <>
          <p className="empty">조건에 맞는 여행지가 없어요. 대신 인기 여행지를 둘러보세요.</p>
          {renderList(places.filter((p) => p.popular).slice(0, 3))}
        </>
      )}
    </main>
  )
}

export default App
