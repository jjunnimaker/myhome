// TourAPI 구조의 데이터를 화면에서 쓰는 모양으로 바꿉니다.
// 내일 실제 API를 연결할 때는 mockData를 읽는 부분만 바꾸면 됩니다.
import mockData from './mockTours.json'

export const REGIONS = { 1: '서울', 6: '부산', 32: '강원', 39: '제주' }
export const CATEGORIES = { 12: '관광지', 14: '문화시설', 15: '축제공연행사', 39: '음식점' }

// 결과가 0건일 때 추천할 곳 (경복궁, 해운대해수욕장, 성산일출봉)
export const POPULAR_IDS = ['126508', '900004', '900010']

// 직접 넣은 사진의 출처. 라이선스 조건이라 화면에 꼭 표시해야 합니다.
const PHOTO_CREDITS = {
  '/images/gyeongbokgung.jpg': {
    author: 'Mario Sánchez Prada',
    source: 'https://commons.wikimedia.org/wiki/File:2012-05-11_Geunjeongjeon.jpg',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
  },
}

export function toPlace(item) {
  return {
    id: String(item.contentid),
    name: item.title,
    region: REGIONS[item.areacode] ?? '기타',
    category: CATEGORIES[item.contenttypeid] ?? '기타',
    address: item.addr1 ?? '',
    tel: item.tel ?? '',
    image: (item.firstimage ?? '').replace(/^http:/, 'https:'),
    summary: item.overview ?? '',
    credit: PHOTO_CREDITS[item.firstimage],
  }
}

export const places = mockData.items.map(toPlace)
