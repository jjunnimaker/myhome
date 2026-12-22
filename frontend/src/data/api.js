// FastAPI 백엔드 호출. 개발 중에는 Vite 프록시를 쓰고, 배포 때는 VITE_API_BASE_URL을 씁니다.
const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? `HTTP_${res.status}`)
  return data
}

export const listReviews = (placeId, cursor) =>
  request(`/api/places/${encodeURIComponent(placeId)}/reviews${cursor ? `?cursor=${cursor}` : ''}`)
export const createReview = (placeId, body) =>
  request(`/api/places/${encodeURIComponent(placeId)}/reviews`, { method: 'POST', body })
export const updateReview = (id, body) => request(`/api/reviews/${id}`, { method: 'PATCH', body })
export const deleteReview = (id, password) => request(`/api/reviews/${id}`, { method: 'DELETE', body: { password } })
