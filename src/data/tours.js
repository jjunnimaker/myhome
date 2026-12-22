// TourAPI 구조의 데이터를 화면에서 쓰는 모양으로 바꿉니다.
// 실제 데이터는 /api/tours에서 받고, 받지 못하면 예시 데이터(mockTours.json)를 씁니다.
import mockData from './mockTours.json'

export const REGIONS = { 11: '서울', 26: '부산', 51: '강원', 50: '제주' }
// 숫자 키는 순서가 바뀌므로 버튼 순서를 따로 정합니다.
export const REGION_NAMES = ['서울', '부산', '강원', '제주']
export const CATEGORIES = { 12: '관광지', 14: '문화시설', 15: '축제공연행사', 39: '음식점' }

// 예시 데이터에서 결과가 0건일 때 추천할 곳 (경복궁, 해운대해수욕장, 성산일출봉)
const SAMPLE_POPULAR_IDS = ['126508', '900004', '900010']

// 직접 넣은 사진의 출처. 라이선스 조건이라 화면에 꼭 표시해야 합니다.
const PHOTO_CREDITS = {
  '/images/gyeongbokgung.jpg': {
    author: 'Mario Sánchez Prada',
    source: 'https://commons.wikimedia.org/wiki/File:2012-05-11_Geunjeongjeon.jpg',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
  },
}

// 공공누리 유형. Type3은 변경금지라 사진을 자르지 않고 보여줍니다.
const LICENSES = { Type1: '공공누리 제1유형', Type3: '공공누리 제3유형' }

function toPlace(item) {
  return {
    id: String(item.contentid),
    name: item.title,
    region: REGIONS[item.lDongRegnCd] ?? '기타',
    category: CATEGORIES[item.contenttypeid] ?? '기타',
    address: item.addr1 ?? '',
    tel: item.tel ?? '',
    image: (item.firstimage ?? '').replace(/^http:/, 'https:'),
    summary: item.overview ?? '',
    credit: PHOTO_CREDITS[item.firstimage],
    license: LICENSES[item.cpyrhtDivCd],
    noCrop: item.cpyrhtDivCd === 'Type3',
  }
}

export const sampleData = {
  places: mockData.items.map(toPlace),
  popularIds: SAMPLE_POPULAR_IDS,
}

async function getJson(url) {
  const res = await fetch(url)
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? `HTTP_${res.status}`)
  return data
}

export async function loadTours() {
  const data = await getJson('/api/tours')
  return { places: data.items.map(toPlace), popularIds: data.popularIds }
}

export async function loadOverview(id) {
  return (await getJson(`/api/overview?contentId=${encodeURIComponent(id)}`)).overview
}
