import { useEffect, useState } from 'react'
import { listReviews, createReview, updateReview, deleteReview } from './data/api'

const MESSAGES = {
  WRONG_PASSWORD: '비밀번호가 맞지 않아요.',
  BAD_REQUEST: '후기는 1~100자, 비밀번호는 4~20자로 적어 주세요.',
  NOT_FOUND: '이미 지워졌거나 없는 후기예요.',
  DB_UNAVAILABLE: '데이터베이스에 연결할 수 없어요.',
}
const messageOf = (error) => MESSAGES[error.message] ?? `처리하지 못했어요. (${error.message})`

function ReviewForm({ initial = '', submitLabel, onSubmit, onCancel, askContent = true }) {
  const [content, setContent] = useState(initial)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit({ content, password })
      setContent('')
      setPassword('')
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      {askContent && (
        <input
          className="review-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={100}
          required
          placeholder="한 줄 후기 (100자)"
          aria-label="후기 내용"
        />
      )}
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={4}
        maxLength={20}
        required
        autoComplete="new-password"
        placeholder="비밀번호 4~20자"
        aria-label="후기 비밀번호"
      />
      <button type="submit" disabled={busy}>{submitLabel}</button>
      {onCancel && <button type="button" onClick={onCancel}>취소</button>}
      {error && <p className="review-error" role="alert">{error}</p>}
    </form>
  )
}

function ReviewItem({ review, onSaved, onDeleted }) {
  const [mode, setMode] = useState('view')

  const save = async (body) => {
    onSaved(await updateReview(review.id, body))
    setMode('view')
  }
  const remove = async ({ password }) => {
    await deleteReview(review.id, password)
    onDeleted(review.id)
  }

  return (
    <li>
      <p>{review.content}</p>
      <div className="review-meta">
        <span>
          익명 · {new Date(review.createdAt).toLocaleDateString('ko-KR')}
          {review.updatedAt && ' (수정됨)'}
        </span>
        {mode === 'view' && (
          <span>
            <button type="button" onClick={() => setMode('edit')}>수정</button>
            <button type="button" onClick={() => setMode('delete')}>삭제</button>
          </span>
        )}
      </div>
      {mode === 'edit' && (
        <ReviewForm initial={review.content} submitLabel="저장" onSubmit={save} onCancel={() => setMode('view')} />
      )}
      {mode === 'delete' && (
        <ReviewForm askContent={false} submitLabel="삭제하기" onSubmit={remove} onCancel={() => setMode('view')} />
      )}
    </li>
  )
}

export default function Reviews({ placeId, onCountChange }) {
  const [items, setItems] = useState([])
  const [cursor, setCursor] = useState(null)
  const [state, setState] = useState('loading')

  useEffect(() => {
    let ignore = false
    listReviews(placeId)
      .then((page) => {
        if (ignore) return
        setItems(page.items)
        setCursor(page.nextCursor)
        setState('ready')
      })
      .catch(() => !ignore && setState('error'))
    return () => {
      ignore = true
    }
  }, [placeId])

  const more = async () => {
    try {
      const page = await listReviews(placeId, cursor)
      setItems((list) => [...list, ...page.items])
      setCursor(page.nextCursor)
    } catch {
      setState('error')
    }
  }

  const create = async (body) => {
    const review = await createReview(placeId, body)
    setItems((list) => [review, ...list])
    onCountChange(1)
  }
  const saved = (review) => setItems((list) => list.map((r) => (r.id === review.id ? review : r)))
  const deleted = (id) => {
    setItems((list) => list.filter((r) => r.id !== id))
    onCountChange(-1)
  }

  return (
    <div className="reviews">
      <ReviewForm submitLabel="남기기" onSubmit={create} />
      {state === 'loading' && <p>불러오는 중…</p>}
      {state === 'error' && <p className="review-error" role="alert">후기를 불러오지 못했어요.</p>}
      {state === 'ready' && items.length === 0 && <p>첫 후기를 남겨 보세요.</p>}
      <ul>
        {items.map((r) => (
          <ReviewItem key={r.id} review={r} onSaved={saved} onDeleted={deleted} />
        ))}
      </ul>
      {cursor && <button type="button" className="more" onClick={more}>더 보기</button>}
    </div>
  )
}
