// 이미지가 없을 때 보여주는 카테고리별 아이콘
const PATHS = {
  관광지: 'M3 20 10 7l4 7 2-3 5 9z',
  문화시설: 'M3 9l9-5 9 5zM6 12v6M10 12v6M14 12v6M18 12v6M4 21h16',
  축제공연행사: 'M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M18.4 5.6l-3.5 3.5M9.1 14.9l-3.5 3.5',
  음식점: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-4 6-3 10h3',
}

export default function CategoryIcon({ category }) {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={category}
    >
      <path d={PATHS[category] ?? PATHS.관광지} />
    </svg>
  )
}
