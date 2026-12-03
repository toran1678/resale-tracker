import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js'
import { Doughnut, Bar } from 'react-chartjs-2'
import './index.css'

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title)

// ── 타입 ──────────────────────────────────────────────────────────────────────

interface ProjectSummary {
  id: number
  name: string
  keyword: string
  platform_count: number
  product_count: number
  last_collected: string | null
  created_at: string
  updated_at: string
}

interface PlatformStat {
  platform: string
  count: number
  avg_price: number
}

interface ProjectStats {
  platform_distribution: PlatformStat[]
  sales_7d: number
  sales_30d: number
  sales_90d: number
  size_distribution: {
    overall: Record<string, number>
    by_platform: Record<string, Record<string, number>>
  }
  trend_stats: {
    sales: Record<string, Record<string, number>>
    listings: Record<string, Record<string, number>>
    avg_prices?: Record<string, Record<string, number>>
  }
}

type Timeframe = '7d' | '30d' | '90d'
type CollectiblePlatform = 'bunjang' | 'joonggonara' | 'kream' | 'gugus' | 'fruits'

interface ProjectItemResult {
  platform: string
  product_id: string
  product_name: string | null
  translated_name: string | null
  image_url: string | null
  sale_date: string | null
  price: number | null
  url: string | null
  condition: string | null
  components: string | null
  size: string | null
  fast_delivery: number | null
  sale_id: number
  user_condition: string | null
  user_components: string | null
  user_size: string | null
  list_date: string | null
  is_favorite?: number
}

interface Toast { id: number; message: string; type: 'success' | 'error' | 'info' }

interface SalePreview {
  platform: string
  product_id: string
  name?: string
  price: number
  sale_date?: string
  list_date?: string
  url?: string
  image_url?: string
  size?: string
  condition?: string
  components?: string
}

interface ProductPreview {
  platform: string
  product_id: string
  name: string
  translated_name?: string
  brand?: string
  image_url?: string
  sales: SalePreview[]
  extra_info?: unknown
}

const API = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || !window.location.hostname
  ? 'http://127.0.0.1:8000'
  : `http://${window.location.hostname}:8000`

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    const error = new Error(err.detail ?? `HTTP ${res.status}`) as Error & { status?: number }
    error.status = res.status
    throw error
  }
  return res.json()
}

const fmt = (n: number | null | undefined) => n != null ? Math.round(n).toLocaleString('ko-KR') + '원' : '-'
const fmtNum = (n: number | null | undefined) => n != null ? n.toLocaleString('ko-KR') : '-'

const PLATFORM_LABELS: Record<string, string> = {
  kream: 'KREAM',
  bunjang: '번개장터',
  joonggonara: '중고나라',
  gugus: '구구스',
  fruits: '후르츠',
}

// Frost & Slate 조화 컬러맵 (바이올렛 계열 배제)
const PLATFORM_COLORS: Record<string, string> = {
  kream: '#0d7480',
  bunjang: '#dc2626',
  joonggonara: '#0f7d45',
  gugus: '#8b5a2b',
  fruits: '#d97706',
  overall: '#5d6b72',
}

const COLLECTIBLE_PLATFORMS: CollectiblePlatform[] = ['bunjang', 'joonggonara', 'kream', 'gugus', 'fruits']

function isCollectiblePlatform(p: string): p is CollectiblePlatform {
  return (COLLECTIBLE_PLATFORMS as string[]).includes(p)
}

// ── SVG 아이콘 ─────────────────────────────────────────────────────────────

const BrandMark = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 16.5L9.5 11L13.5 15L20 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="20" cy="7.5" r="2" fill="#0d7480" />
  </svg>
)

const IconSettings = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const IconFilter = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
  </svg>
)

const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const IconTrash = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

const IconChevronLeft = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="15 18 9 12 15 6" />
  </svg>
)

const IconExternal = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, opacity: 0.55 }} aria-hidden="true">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
)

const IconSearch = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

const IconStar = ({ fill }: { fill?: boolean }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
)

const IconDownload = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
)

const IconRefresh = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
)

const IconSort = ({ active, direction }: { active?: boolean; direction?: 'asc' | 'desc' }) => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4, opacity: active ? 1 : 0.35 }} aria-hidden="true">
    {!active ? (
      <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
    ) : direction === 'asc' ? (
      <path d="m18 15-6-6-6 6" />
    ) : (
      <path d="m6 9 6 6 6-6" />
    )}
  </svg>
)

// ── 공통 컴포넌트 ─────────────────────────────────────────────────────────────

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
      ))}
    </div>
  )
}

function ConfirmModal({
  message,
  title = '확인',
  confirmText = '삭제',
  onConfirm,
  onCancel,
}: {
  message: string
  title?: string
  confirmText?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  useEscapeClose(onCancel)
  return (
    <div className="modal-overlay" onClick={onCancel} style={{ zIndex: 1100 }}>
      <div className="modal-content modal-content--sm" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
        <div className="modal-header">
          <h2 id="confirm-modal-title" className="modal-header__title">{title}</h2>
          <button className="btn-icon" onClick={onCancel} aria-label="닫기"><IconX /></button>
        </div>
        <div className="modal-body">
          <p style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.6 }}>{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn--secondary" onClick={onCancel}>취소</button>
          <button className="btn btn--danger-fill" onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </div>
  )
}

function PlatformBadge({ platform }: { platform: string }) {
  return (
    <span className={`platform-badge platform-badge--${platform}`}>
      <span className="platform-badge__dot" aria-hidden="true" />
      {PLATFORM_LABELS[platform] || platform}
    </span>
  )
}

// ── 수집 미리보기 모달 ──────────────────────────────────────────────────

function CollectionPreviewModal({
  data,
  onConfirm,
  onCancel,
  projectKeyword,
}: {
  data: ProductPreview
  onConfirm: (selectedSales: SalePreview[]) => void
  onCancel: () => void
  projectKeyword: string
}) {
  useEscapeClose(onCancel)
  const [selectedIdxs, setSelectedIdxs] = useState<Set<number>>(new Set(data.sales.map((_, i) => i)))
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 50

  const toggleOne = (idx: number) => {
    const next = new Set(selectedIdxs)
    if (next.has(idx)) next.delete(idx)
    else next.add(idx)
    setSelectedIdxs(next)
  }

  const toggleAll = () => {
    if (selectedIdxs.size === data.sales.length) setSelectedIdxs(new Set())
    else setSelectedIdxs(new Set(data.sales.map((_, i) => i)))
  }

  const totalPages = Math.ceil(data.sales.length / pageSize)
  const paginatedSales = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return data.sales.slice(start, start + pageSize).map((s, i) => ({ sale: s, originalIdx: start + i }))
  }, [data.sales, currentPage])

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="preview-modal-title">
        <div className="modal-header">
          <h2 id="preview-modal-title" className="modal-header__title">
            <PlatformBadge platform={data.platform} />
            <span>"{projectKeyword}" 수집 결과 미리보기</span>
            <span className="count-pill">{fmtNum(data.sales.length)}건</span>
          </h2>
          <button className="btn-icon" onClick={onCancel} aria-label="닫기"><IconX /></button>
        </div>

        <div className="modal-body">
          <div style={{ marginBottom: 14, padding: '12px 14px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)' }}>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 2 }}>대상 상품 정보</div>
            <div style={{ fontWeight: 500, color: 'var(--ink)' }}>{data.name || '알 수 없는 상품'}</div>
            {data.brand && <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 2 }}>{data.brand}</div>}
          </div>

          <div className="table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 44, textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        className="m-check"
                        aria-label="전체 선택"
                        checked={selectedIdxs.size === data.sales.length && data.sales.length > 0}
                        onChange={toggleAll}
                      />
                    </th>
                    <th style={{ width: 64 }}>이미지</th>
                    <th>상품명</th>
                    <th style={{ width: 130, textAlign: 'right' }}>가격</th>
                    <th style={{ width: 100, textAlign: 'center' }}>등록일</th>
                    <th style={{ width: 100, textAlign: 'center' }}>체결일</th>
                    {data.platform === 'kream' && <th style={{ width: 84, textAlign: 'center' }}>사이즈</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginatedSales.map(({ sale: s, originalIdx: i }) => (
                    <tr
                      key={i}
                      className={`clickable-row ${selectedIdxs.has(i) ? 'selected-row' : ''}`}
                      onClick={() => toggleOne(i)}
                    >
                      <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="m-check"
                          aria-label={`${s.name || data.name} 선택`}
                          checked={selectedIdxs.has(i)}
                          onChange={() => toggleOne(i)}
                        />
                      </td>
                      <td>
                        <div className="product-thumb-wrap" style={{ width: 38, height: 38 }}>
                          {s.image_url ? (
                            <img src={s.image_url} alt="" className="product-image" referrerPolicy="no-referrer" />
                          ) : (
                            <span className="product-no-img">-</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="product-name-kr" style={{ maxWidth: 420 }}>{s.name || data.name}</div>
                        {s.url && (
                          <div className="product-id-meta" style={{ maxWidth: 420 }}>{s.url}</div>
                        )}
                      </td>
                      <td className="tnum" style={{ textAlign: 'right', fontWeight: 500 }}>{fmt(s.price)}</td>
                      <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>{s.list_date?.substring(2, 10) || '-'}</td>
                      <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>{s.sale_date?.substring(2, 10) || '-'}</td>
                      {data.platform === 'kream' && <td className="tnum" style={{ textAlign: 'center' }}>{s.size || '-'}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="table-footer">
                <div className="table-footer__meta">페이지 {currentPage} / {totalPages}</div>
                <div className="table-footer__nav">
                  <button className="btn btn--secondary btn--sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>이전</button>
                  <button className="btn btn--secondary btn--sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>다음</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <div className="modal-footer__meta">
            {fmtNum(selectedIdxs.size)} / {fmtNum(data.sales.length)}건 선택됨
          </div>
          <button className="btn btn--secondary" onClick={onCancel}>취소</button>
          <button
            className="btn btn--primary"
            disabled={selectedIdxs.size === 0}
            onClick={() => onConfirm(data.sales.filter((_, i) => selectedIdxs.has(i)))}
          >
            선택 항목 저장하기
          </button>
        </div>
      </div>
    </div>
  )
}

// ── KREAM 토큰 설정 모달 ──────────────────────────────────────────────

function KreamTokenModal({
  onSave,
  onCancel,
  addToast,
}: {
  onSave: (token: string, deviceId?: string) => void
  onCancel: () => void
  addToast: (msg: string, type: Toast['type']) => void
}) {
  useEscapeClose(onCancel)
  const [token, setToken] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    let finalToken = token.trim()

    // Authorization: Bearer <TOKEN> 또는 Bearer <TOKEN> 형식에서 토큰만 추출
    const match = finalToken.match(/(?:Authorization:\s*)?Bearer\s+([a-zA-Z0-9\-_.]+(?:\.[a-zA-Z0-9\-_.]+(?:\.[a-zA-Z0-9\-_.]+)?)?)/i)
    if (match) {
      finalToken = match[1]
    }

    if (!finalToken) return
    setSaving(true)
    try {
      await apiFetch('/api/settings/kream-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: finalToken, device_id: deviceId.trim() || undefined }),
      })
      onSave(finalToken, deviceId.trim())
      addToast('KREAM 인증 정보가 저장되었습니다.', 'success')
      onCancel()
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '토큰 저장 실패'
      addToast(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content modal-content--md" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="kream-modal-title">
        <div className="modal-header">
          <h2 id="kream-modal-title" className="modal-header__title">KREAM 인증 토큰 설정</h2>
          <button className="btn-icon" onClick={onCancel} aria-label="닫기"><IconX /></button>
        </div>
        <div className="modal-body">
          <div className="settings-guide">
            <strong>토큰 획득 방법</strong>
            <br />
            1. 브라우저에서 KREAM 로그인 후 개발자 도구(<code>F12</code>) 열기
            <br />
            2. Network 탭에서 <code>items</code> 검색 후 <code>items?screen...</code> 요청 클릭
            <br />
            3. Request Headers의 <code>Authorization: Bearer ...</code> 값 복사
            <br />
            4. 필요 시 <code>X-Kream-Device-Id: web;...</code> 값도 아래에 입력
          </div>

          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="kream-token-input" className="field__label">Bearer 토큰 또는 Authorization 헤더</label>
            <textarea
              id="kream-token-input"
              className="input mono"
              style={{ height: 112, padding: '10px 12px', fontSize: 12, resize: 'vertical' }}
              placeholder={'Authorization: Bearer eyJhbGciOiJIUzI1...\n또는 토큰 문자열만 입력'}
              value={token}
              onChange={e => setToken(e.target.value)}
            />
            <span className="field__hint">헤더 전체를 붙여넣어도 토큰 문자열만 자동으로 추출합니다.</span>
          </div>

          <div className="field">
            <label htmlFor="kream-device-input" className="field__label">디바이스 ID (선택)</label>
            <input
              id="kream-device-input"
              className="input mono"
              style={{ fontSize: 12 }}
              placeholder="예: web;340c907e-fb6c-4c19-b547-..."
              value={deviceId}
              onChange={e => setDeviceId(e.target.value)}
            />
            <span className="field__hint">미입력 시 기본 디바이스 ID가 사용됩니다.</span>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn--secondary" onClick={onCancel}>취소</button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving || !token.trim()}>
            {saving ? '저장 중...' : '토큰 저장하기'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── 허위/조건 매물 대량 정리 모달 ──────────────────────────────────────────

function BulkDeleteModal({
  items,
  onConfirm,
  onCancel,
  isDeleting,
  title,
}: {
  items: ProjectItemResult[]
  onConfirm: (ids: number[]) => void
  onCancel: () => void
  isDeleting: boolean
  title?: string
}) {
  useEscapeClose(onCancel)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set(items.map(p => p.sale_id)))
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 50

  const totalPages = Math.ceil(items.length / itemsPerPage)
  const paginatedItems = items.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  const toggleOne = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(items.map(p => p.sale_id)))
    }
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" style={{ maxWidth: 860 }} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="bulk-modal-title">
        <div className="modal-header">
          <h2 id="bulk-modal-title" className="modal-header__title">
            <span>{title || '매물 일괄 정리'}</span>
            <span className="count-pill">{fmtNum(items.length)}건</span>
          </h2>
          <button className="btn-icon" onClick={onCancel} aria-label="닫기"><IconX /></button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, padding: '10px 14px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
              <input
                type="checkbox"
                className="m-check"
                checked={selectedIds.size === items.length && items.length > 0}
                onChange={toggleAll}
              />
              <span className="tnum">전체 선택 ({fmtNum(selectedIds.size)} / {fmtNum(items.length)}건)</span>
            </label>
            <button
              className="btn btn--danger-fill btn--sm"
              onClick={() => onConfirm(Array.from(selectedIds))}
              disabled={selectedIds.size === 0 || isDeleting}
            >
              {isDeleting ? <span className="spinner-small" /> : <IconTrash />}
              {fmtNum(selectedIds.size)}건 삭제하기
            </button>
          </div>

          <div className="table-card">
            <div className="table-scroll">
              <table style={{ tableLayout: 'fixed', minWidth: 700 }}>
                <thead>
                  <tr>
                    <th style={{ width: 48, textAlign: 'center' }}>선택</th>
                    <th style={{ width: 60, textAlign: 'center' }}>이미지</th>
                    <th style={{ width: 100, textAlign: 'center' }}>플랫폼</th>
                    <th>상품명</th>
                    <th style={{ width: 140, textAlign: 'right' }}>가격 · 일자</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.map(p => (
                    <tr
                      key={p.sale_id}
                      className={`clickable-row ${selectedIds.has(p.sale_id) ? 'selected-row' : ''}`}
                      onClick={() => toggleOne(p.sale_id)}
                    >
                      <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="m-check"
                          aria-label={`${p.product_name || p.product_id} 선택`}
                          checked={selectedIds.has(p.sale_id)}
                          onChange={() => toggleOne(p.sale_id)}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="product-thumb-wrap" style={{ width: 36, height: 36, margin: '0 auto' }}>
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt=""
                              className="product-image"
                              referrerPolicy="no-referrer"
                              onClick={e => {
                                e.stopPropagation()
                                if (p.url) window.open(p.url, '_blank')
                              }}
                            />
                          ) : (
                            <span className="product-no-img">-</span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}><PlatformBadge platform={p.platform} /></td>
                      <td>
                        <div className="product-info">
                          <div className="product-name-row">
                            <span className="product-name-kr">{p.product_name ?? p.translated_name ?? '-'}</span>
                            {p.url && (
                              <button
                                className="btn-icon"
                                style={{ width: 24, height: 24 }}
                                aria-label="원본 페이지 열기"
                                onClick={e => {
                                  e.stopPropagation()
                                  window.open(p.url!, '_blank')
                                }}
                              >
                                <IconExternal />
                              </button>
                            )}
                          </div>
                          <div className="product-id-meta">{p.product_id} · {p.size || 'Size N/A'}</div>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="tnum" style={{ fontWeight: 500 }}>{fmt(p.price)}</div>
                        <div className="tnum" style={{ fontSize: 12, color: 'var(--muted)' }}>{(p.sale_date || p.list_date)?.slice(0, 10) || '-'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="table-footer">
                <div className="table-footer__meta">페이지 {currentPage} / {totalPages}</div>
                <div className="table-footer__nav">
                  <button className="btn btn--secondary btn--sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>이전</button>
                  <button className="btn btn--secondary btn--sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>다음</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── 프로젝트 상세 (화면 2) ──────────────────────────────────────────────

function ProjectDetail({
  project,
  onBack,
  addToast,
  onOpenTokenModal,
}: {
  project: ProjectSummary
  onBack: () => void
  addToast: (msg: string, type: Toast['type']) => void
  onOpenTokenModal: () => void
}) {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all')
  const [collectPlatform, setCollectPlatform] = useState<CollectiblePlatform>('kream')
  const [products, setProducts] = useState<ProjectItemResult[]>([])

  // 수집 관련
  const [collecting, setCollecting] = useState(false)
  const [kreamMode, setKreamMode] = useState<'keyword' | 'id'>('keyword')
  const [kreamInput, setKreamInput] = useState('')
  const [maxPages, setMaxPages] = useState(3)

  // 모달 및 뷰 제어
  const [showPreview, setShowPreview] = useState(false)
  const [previewData, setPreviewData] = useState<ProductPreview | null>(null)
  const [showDashboard, setShowDashboard] = useState(false)
  const [selectedCondition, setSelectedCondition] = useState<string>('all')
  const [showConditionDropdown, setShowConditionDropdown] = useState(false)
  const [loading, setLoading] = useState(true)

  // 통계
  const [stats, setStats] = useState<ProjectStats | null>(null)
  const [selectedSizePlatform, setSelectedSizePlatform] = useState<string>('overall')
  const [selectedTimeframe, setSelectedTimeframe] = useState<Timeframe>('7d')

  const [sortConfig, setSortConfig] = useState<{ key: keyof ProjectItemResult; direction: 'asc' | 'desc' } | null>(null)
  const [deleteDataTarget, setDeleteDataTarget] = useState<number | null>(null)

  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 50

  // 시세 필터 및 대량 선택 상태
  const [filterMinPrice, setFilterMinPrice] = useState<number | ''>('')
  const [filterMaxPrice, setFilterMaxPrice] = useState<number | ''>('')
  const [filterKeyword, setFilterKeyword] = useState('')
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [bulkTargets, setBulkTargets] = useState<ProjectItemResult[]>([])
  const [bulkModalTitle, setBulkModalTitle] = useState('')
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const fetchProducts = useCallback(async () => {
    try {
      const data = await apiFetch<ProjectItemResult[]>(`/api/projects/${project.id}/results`)
      setProducts(data)
    } catch {
      addToast('프로젝트 상세 정보를 불러올 수 없습니다.', 'error')
    }
  }, [project.id, addToast])

  const fetchStats = useCallback(async () => {
    try {
      const data = await apiFetch<ProjectStats>(`/api/projects/${project.id}/stats`)
      setStats(data)
    } catch (e) {
      console.warn('통계 정보 로드 실패:', e)
      addToast('통계 정보를 불러오는 중 오류가 발생했습니다.', 'error')
    }
  }, [project.id, addToast])

  useEffect(() => {
    const init = async () => {
      setLoading(true)
      await Promise.all([fetchProducts(), fetchStats()])
      setLoading(false)
    }
    init()
  }, [fetchProducts, fetchStats])

  const handleSelectPlatformTab = (plat: string) => {
    setSelectedPlatform(plat)
    if (isCollectiblePlatform(plat)) {
      setCollectPlatform(plat)
      if (plat !== 'kream') setKreamMode('keyword')
    }
  }

  const openPreview = async (platform: CollectiblePlatform, inputId?: string) => {
    setCollecting(true)
    try {
      const data = await apiFetch<ProductPreview>(
        `/api/projects/${project.id}/preview-collect?platform=${platform}&max_pages=${maxPages}${inputId ? `&product_id=${encodeURIComponent(inputId)}` : ''}`,
        { method: 'POST' }
      )
      setPreviewData(data)
      setShowPreview(true)
    } catch (e: unknown) {
      const err = e as Error & { status?: number }
      if (err.status === 401) {
        addToast('KREAM 토큰이 만료되었습니다. 다시 설정해주세요.', 'error')
        onOpenTokenModal()
      } else {
        addToast(err.message ?? '미리보기 수집 실패', 'error')
      }
    } finally {
      setCollecting(false)
    }
  }

  const handleCommit = async (selectedSales: SalePreview[]) => {
    if (!previewData) return
    setCollecting(true)
    try {
      await apiFetch(`/api/projects/${project.id}/commit-results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: project.id,
          platform: previewData.platform,
          product_id: previewData.product_id,
          product_info: previewData.extra_info,
          sales: selectedSales,
        }),
      })
      addToast(`${selectedSales.length}건 저장 완료`, 'success')
      setShowPreview(false)
      setPreviewData(null)
      await Promise.all([fetchProducts(), fetchStats()])
    } catch (e: unknown) {
      addToast(e instanceof Error ? e.message : '저장 실패', 'error')
    } finally {
      setCollecting(false)
    }
  }

  const collectAll = async () => {
    setCollecting(true)
    try {
      const res = await apiFetch<{ results: { platform: string; sales_collected: number; message: string }[] }>(
        `/api/projects/${project.id}/collect?max_pages=10`,
        { method: 'POST' }
      )
      const parts = res.results.map(r => `${PLATFORM_LABELS[r.platform] || r.platform}: ${r.sales_collected}건`)
      addToast(`수집 완료 (${parts.join(', ')})`, 'success')
      await Promise.all([fetchProducts(), fetchStats()])
    } catch (e: unknown) {
      addToast(e instanceof Error ? e.message : '일괄 수집 실패', 'error')
    } finally {
      setCollecting(false)
    }
  }

  const handleUpdateSale = async (saleId: number, field: string, value: string) => {
    setProducts(prev => prev.map(p => (p.sale_id === saleId ? { ...p, [field]: value || null } : p)))
    try {
      await apiFetch(`/api/sales/${saleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })
      await fetchStats()
    } catch (e: unknown) {
      addToast('저장 실패: ' + (e instanceof Error ? e.message : '오류'), 'error')
      await fetchProducts()
    }
  }

  const handleDeleteSale = (e: React.MouseEvent, saleId: number) => {
    e.stopPropagation()
    e.preventDefault()
    setDeleteDataTarget(saleId)
  }

  const executeDeleteSale = async () => {
    if (deleteDataTarget === null) return
    const saleId = deleteDataTarget
    setDeleteDataTarget(null)

    const original = [...products]
    setProducts(prev => prev.filter(p => p.sale_id !== saleId))

    try {
      await apiFetch(`/api/sales/${saleId}`, { method: 'DELETE' })
      addToast('매물이 삭제되었습니다.', 'success')
      await fetchStats()
    } catch (e: unknown) {
      addToast('삭제 실패: ' + (e instanceof Error ? e.message : '오류'), 'error')
      setProducts(original)
    }
  }

  const handleToggleFavorite = async (e: React.MouseEvent, item: ProjectItemResult) => {
    e.stopPropagation()
    const newValue = item.is_favorite === 1 ? 0 : 1
    setProducts(prev => prev.map(p => (p.sale_id === item.sale_id ? { ...p, is_favorite: newValue } : p)))

    try {
      await apiFetch(`/api/sales/${item.sale_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: newValue }),
      })
    } catch (e: unknown) {
      addToast('즐겨찾기 업데이트 실패: ' + (e instanceof Error ? e.message : '오류'), 'error')
      setProducts(prev => prev.map(p => (p.sale_id === item.sale_id ? { ...p, is_favorite: item.is_favorite } : p)))
    }
  }

  const openBulkDelete = () => {
    if (filterMinPrice === '' && filterMaxPrice === '') {
      addToast('최저 또는 최고 시세를 입력해주세요.', 'info')
      return
    }
    const targets = products.filter(p => {
      const price = p.price || 0
      const belowMin = filterMinPrice !== '' && price < filterMinPrice
      const aboveMax = filterMaxPrice !== '' && price > filterMaxPrice
      return belowMin || aboveMax
    })
    if (targets.length === 0) {
      addToast('설정한 범위 밖의 매물이 없습니다.', 'success')
      return
    }
    setBulkTargets(targets)
    setBulkModalTitle('시세 범위 밖 매물 정리')
    setShowBulkModal(true)
  }

  const openKeywordBulkDelete = () => {
    if (!filterKeyword.trim()) {
      addToast('검색할 키워드를 입력해주세요.', 'info')
      return
    }
    const kw = filterKeyword.toLowerCase()
    const targets = products.filter(
      p =>
        p.product_name?.toLowerCase().includes(kw) ||
        p.translated_name?.toLowerCase().includes(kw) ||
        p.product_id?.toLowerCase().includes(kw)
    )
    if (targets.length === 0) {
      addToast(`'${filterKeyword}' 키워드를 포함한 매물이 없습니다.`, 'info')
      return
    }
    setBulkTargets(targets)
    setBulkModalTitle(`키워드 기반 매물 정리 ('${filterKeyword}')`)
    setShowBulkModal(true)
  }

  const executeBulkDelete = async (ids: number[]) => {
    try {
      setIsBulkDeleting(true)
      await apiFetch('/api/sales/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sale_ids: ids }),
      })
      addToast(`${ids.length}건이 삭제되었습니다.`, 'success')
      setProducts(prev => prev.filter(p => !ids.includes(p.sale_id)))
      setShowBulkModal(false)
    } catch {
      addToast('대량 삭제에 실패했습니다.', 'error')
    } finally {
      setIsBulkDeleting(false)
      fetchStats()
    }
  }

  const requestSort = (key: keyof ProjectItemResult) => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const filteredProducts = useMemo(() => {
    let items = products
    if (selectedPlatform === 'favorites') {
      items = items.filter(p => p.is_favorite === 1)
    } else if (selectedPlatform !== 'all') {
      items = items.filter(p => p.platform === selectedPlatform)
    }

    if (selectedCondition !== 'all') {
      if (selectedCondition === 'none') {
        items = items.filter(p => !p.user_condition || p.user_condition === '')
      } else {
        items = items.filter(p => p.user_condition === selectedCondition)
      }
    }
    return items
  }, [products, selectedPlatform, selectedCondition])

  const sortedProducts = useMemo(() => {
    const items = [...filteredProducts]
    if (sortConfig) {
      items.sort((a, b) => {
        const aVal = a[sortConfig.key]
        const bVal = b[sortConfig.key]
        if (aVal === null || aVal === undefined) return 1
        if (bVal === null || bVal === undefined) return -1
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }
    return items
  }, [filteredProducts, sortConfig])

  const totalAvailable = sortedProducts.length
  const totalPages = Math.ceil(totalAvailable / pageSize)
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedProducts.slice(start, start + pageSize)
  }, [sortedProducts, currentPage])

  useEffect(() => {
    setCurrentPage(1)
  }, [selectedPlatform, selectedCondition, sortConfig])

  const statsSummary = useMemo(() => {
    const prices = sortedProducts.map(p => p.price).filter((p): p is number => !!p)
    const min = prices.length ? Math.min(...prices) : null
    const max = prices.length ? Math.max(...prices) : null
    const avg = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : null
    return { min, max, avg }
  }, [sortedProducts])

  const { min: minPrice, max: maxPrice, avg: avgPrice } = statsSummary

  const reactiveSales90d = useMemo(() => {
    if (!stats) return 0
    if (selectedPlatform === 'all' || selectedPlatform === 'favorites') return stats.sales_90d
    return stats.trend_stats.sales?.['90d']?.[selectedPlatform] || 0
  }, [stats, selectedPlatform])

  const downloadExcel = () => {
    if (products.length === 0) return
    const headers = '상품명,상태,현재 상태,등록일,가격,플랫폼,사이즈,구성품,체결일,상품 링크'
    const rows = products.map(p => {
      const pName = (p.product_name ?? p.translated_name ?? '-').replace(/,/g, ' ')
      const condition = (p.user_condition ?? p.condition ?? '').replace(/,/g, ' ')
      const currentStatus = p.sale_date ? '판매' : '등록'
      const listDate = p.list_date ?? ''
      const price = p.price || 0
      const platform = PLATFORM_LABELS[p.platform] || p.platform
      const size = (p.user_size ?? p.size ?? '').replace(/,/g, ' ')
      const components = (p.user_components ?? p.components ?? '').replace(/,/g, ' ')
      const saleDate = p.sale_date ?? ''
      const url = p.url ?? ''
      return `${pName},${condition},${currentStatus},${listDate},${price},${platform},${size},${components},${saleDate},${url}`
    })

    const csvContent = [headers, ...rows].join('\n')
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${project.name}_리서치결과.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const getPlatformUrl = (platform: string, keyword: string | null) => {
    if (!keyword) return '#'
    if (platform === 'kream') return `https://kream.co.kr/search?keyword=${encodeURIComponent(keyword)}`
    if (platform === 'bunjang') return `https://m.bunjang.co.kr/search/products?q=${encodeURIComponent(keyword)}`
    if (platform === 'joonggonara') return `https://web.joongna.com/search/${encodeURIComponent(keyword)}`
    if (platform === 'gugus') return `https://www.gugus.co.kr/look/search.asp?search_word=${encodeURIComponent(keyword)}`
    if (platform === 'fruits') return `https://www.fruitsfamily.com/search/${encodeURIComponent(keyword)}`
    return '#'
  }

  const SortIcon = ({ k }: { k: keyof ProjectItemResult }) => {
    const active = sortConfig?.key === k
    return <IconSort active={active} direction={active ? sortConfig?.direction : undefined} />
  }

  // 차트 공통 옵션
  const chartFont = { family: '"Geist", "Noto Sans KR", sans-serif', size: 11 }
  const barChartOptions = useMemo(
    () => ({
      maintainAspectRatio: false,
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1f3038',
          padding: 10,
          cornerRadius: 6,
          titleFont: { ...chartFont, size: 12 },
          bodyFont: chartFont,
        },
      },
      scales: {
        x: {
          ticks: { color: '#5d6b72', font: chartFont },
          grid: { display: false },
          border: { color: 'rgba(31, 48, 56, 0.12)' },
        },
        y: {
          beginAtZero: true,
          ticks: { color: '#5d6b72', stepSize: 1, font: chartFont },
          grid: { color: 'rgba(31, 48, 56, 0.07)' },
          border: { display: false },
        },
      },
    }),
    []
  )

  const chartPlatforms = stats?.platform_distribution.map(s => s.platform.toLowerCase()) || []

  const doughnutData = {
    labels: stats?.platform_distribution.map(s => PLATFORM_LABELS[s.platform.toLowerCase()] || s.platform.toUpperCase()) || [],
    datasets: [
      {
        label: '매물 수',
        data: stats?.platform_distribution.map(s => s.count) || [],
        backgroundColor: chartPlatforms.map(p => PLATFORM_COLORS[p] || PLATFORM_COLORS.overall),
        hoverOffset: 8,
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  }

  const sizeChartData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] }
    const rawDist =
      selectedSizePlatform === 'overall'
        ? stats.size_distribution.overall
        : stats.size_distribution.by_platform[selectedSizePlatform] || {}

    const dist: Record<string, number> = {}
    Object.entries(rawDist).forEach(([size, count]) => {
      const label = size === 'N/A' || size === '' || size === 'null' || size?.toLowerCase() === 'free' ? 'FREE' : size
      dist[label] = (dist[label] || 0) + count
    })

    const labels = Object.keys(dist).sort((a, b) => {
      if (a === 'FREE') return -1
      if (b === 'FREE') return 1
      const aNum = parseInt(a, 10)
      const bNum = parseInt(b, 10)
      if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum
      return a.localeCompare(b)
    })

    const baseColor = PLATFORM_COLORS[selectedSizePlatform] || PLATFORM_COLORS.overall
    return {
      labels,
      datasets: [
        {
          label: '매물 수',
          data: labels.map(l => dist[l]),
          backgroundColor: baseColor + 'cc',
          borderColor: baseColor,
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    }
  }, [stats, selectedSizePlatform])

  const priceTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] }
    const dataMap = stats.trend_stats.avg_prices?.[selectedTimeframe] || {}
    const keys = Object.keys(dataMap)
    return {
      labels: keys.map(k => PLATFORM_LABELS[k.toLowerCase()] || k.toUpperCase()),
      datasets: [
        {
          label: '평균 가격 (원)',
          data: Object.values(dataMap),
          backgroundColor: keys.map(k => (PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall) + 'cc'),
          borderColor: keys.map(k => PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall),
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    }
  }, [stats, selectedTimeframe])

  const salesTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] }
    const dataMap = stats.trend_stats.sales[selectedTimeframe] || {}
    const keys = Object.keys(dataMap)
    return {
      labels: keys.map(k => PLATFORM_LABELS[k.toLowerCase()] || k.toUpperCase()),
      datasets: [
        {
          label: '체결 수',
          data: Object.values(dataMap),
          backgroundColor: keys.map(k => (PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall) + 'cc'),
          borderColor: keys.map(k => PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall),
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    }
  }, [stats, selectedTimeframe])

  const listingsTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] }
    const dataMap = stats.trend_stats.listings[selectedTimeframe] || {}
    const keys = Object.keys(dataMap)
    return {
      labels: keys.map(k => PLATFORM_LABELS[k.toLowerCase()] || k.toUpperCase()),
      datasets: [
        {
          label: '등록 수',
          data: Object.values(dataMap),
          backgroundColor: keys.map(k => (PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall) + 'cc'),
          borderColor: keys.map(k => PLATFORM_COLORS[k.toLowerCase()] || PLATFORM_COLORS.overall),
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    }
  }, [stats, selectedTimeframe])

  const pageStart = totalAvailable === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const pageEnd = Math.min(currentPage * pageSize, totalAvailable)

  return (
    <main className="content">
      <div className="wrap">
        <div className="detail-head">
          <div className="detail-head__left">
            <button className="back-link" onClick={onBack}>
              <IconChevronLeft /> 프로젝트 목록으로
            </button>
            <div className="detail-head__title-row">
              <h1 className="page-title">{project.name}</h1>
              <span className="keyword-tag">
                <span>검색어</span>
                <strong>{project.keyword}</strong>
              </span>
            </div>
          </div>

          <div className="detail-head__actions">
            <div className="segmented" role="tablist" aria-label="화면 전환">
              <button
                role="tab"
                aria-selected={!showDashboard}
                className={`segmented__btn ${!showDashboard ? 'is-active' : ''}`}
                onClick={() => setShowDashboard(false)}
              >
                매물 목록
              </button>
              <button
                role="tab"
                aria-selected={showDashboard}
                className={`segmented__btn ${showDashboard ? 'is-active' : ''}`}
                onClick={() => setShowDashboard(true)}
              >
                통계 대시보드
              </button>
            </div>

            <button className="btn btn--secondary" onClick={downloadExcel} disabled={products.length === 0}>
              <IconDownload /> CSV 내보내기
            </button>

            <button className="btn btn--primary" onClick={collectAll} disabled={collecting}>
              {collecting ? (
                <>
                  <span className="spinner-small" /> 수집 중...
                </>
              ) : (
                <>
                  <IconRefresh /> 전체 플랫폼 조회
                </>
              )}
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '72px 0', display: 'flex', justifyContent: 'center' }}>
            <div className="spinner" aria-label="로딩 중" />
          </div>
        ) : showDashboard && stats ? (
          <div>
            <div className="dashboard-bar">
              <div className="segmented" role="group" aria-label="집계 기간 선택">
                {(['7d', '30d', '90d'] as const).map(tf => (
                  <button
                    key={tf}
                    className={`segmented__btn ${selectedTimeframe === tf ? 'is-active' : ''}`}
                    onClick={() => setSelectedTimeframe(tf)}
                  >
                    {tf === '7d' ? '최근 7일' : tf === '30d' ? '최근 30일' : '최근 90일'}
                  </button>
                ))}
              </div>

              <div className="dashboard-bar__summary">
                <div className="mini-kpi">
                  <span className="mini-kpi__label">7일 체결</span>
                  <span className="mini-kpi__val">{fmtNum(stats.sales_7d)}건</span>
                </div>
                <div className="mini-kpi">
                  <span className="mini-kpi__label">30일 체결</span>
                  <span className="mini-kpi__val">{fmtNum(stats.sales_30d)}건</span>
                </div>
                <div className="mini-kpi">
                  <span className="mini-kpi__label">90일 체결</span>
                  <span className="mini-kpi__val">{fmtNum(stats.sales_90d)}건</span>
                </div>
              </div>
            </div>

            <div className="dashboard-grid">
              <section className="chart-card">
                <div className="chart-card__head">
                  <h2 className="chart-card__title">플랫폼별 평균 가격</h2>
                </div>
                <div className="chart-card__body">
                  <Bar
                    data={priceTrendData}
                    options={{
                      ...barChartOptions,
                      scales: {
                        ...barChartOptions.scales,
                        y: {
                          ...barChartOptions.scales.y,
                          ticks: {
                            color: '#5d6b72',
                            font: chartFont,
                            callback: v => Number(v).toLocaleString('ko-KR') + '원',
                          },
                        },
                      },
                    }}
                  />
                </div>
              </section>

              <section className="chart-card">
                <div className="chart-card__head">
                  <h2 className="chart-card__title">플랫폼별 체결 수</h2>
                </div>
                <div className="chart-card__body">
                  <Bar data={salesTrendData} options={barChartOptions} />
                </div>
              </section>

              <section className="chart-card">
                <div className="chart-card__head">
                  <h2 className="chart-card__title">플랫폼별 등록 수</h2>
                </div>
                <div className="chart-card__body">
                  <Bar data={listingsTrendData} options={barChartOptions} />
                </div>
              </section>

              <section className="chart-card">
                <div className="chart-card__head">
                  <h2 className="chart-card__title">플랫폼별 매물 비중</h2>
                </div>
                <div className="chart-card__body" style={{ display: 'flex', justifyContent: 'center' }}>
                  <Doughnut
                    data={doughnutData}
                    options={{
                      maintainAspectRatio: false,
                      responsive: true,
                      cutout: '72%',
                      plugins: {
                        legend: {
                          position: 'bottom',
                          labels: {
                            color: '#5d6b72',
                            padding: 14,
                            usePointStyle: true,
                            pointStyleWidth: 8,
                            font: chartFont,
                          },
                        },
                        tooltip: {
                          backgroundColor: '#1f3038',
                          padding: 10,
                          cornerRadius: 6,
                        },
                      },
                    }}
                  />
                </div>
              </section>

              <section className="chart-card chart-card--wide">
                <div className="chart-card__head">
                  <h2 className="chart-card__title">사이즈별 매물 분포</h2>
                  <div className="pill-tabs">
                    {['overall', 'bunjang', 'joonggonara', 'kream', 'gugus', 'fruits'].map(p => {
                      const hasData =
                        p === 'overall' ||
                        (stats.size_distribution.by_platform[p] &&
                          Object.keys(stats.size_distribution.by_platform[p]).length > 0)
                      if (!hasData) return null
                      return (
                        <button
                          key={p}
                          className={`pill-tab ${selectedSizePlatform === p ? 'is-active' : ''}`}
                          onClick={() => setSelectedSizePlatform(p)}
                        >
                          {p === 'overall' ? '전체' : PLATFORM_LABELS[p] || p.toUpperCase()}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="chart-card__body">
                  <Bar data={sizeChartData} options={barChartOptions} />
                </div>
              </section>
            </div>
          </div>
        ) : (
          <>
            {/* 4열 KPI 요약 */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-card__label">조회 매물 수</div>
                <div className="stat-card__value">{fmtNum(totalAvailable)}건</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__label">평균 시세</div>
                <div className="stat-card__value stat-card__value--accent">{fmt(avgPrice)}</div>
              </div>
              <div className="stat-card">
                <div className="stat-card__label">최저 · 최고가</div>
                <div className="stat-card__value stat-card__value--range">
                  {minPrice ? `${fmtNum(minPrice)} ~ ${fmtNum(maxPrice)}원` : '-'}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-card__label">최근 90일 체결</div>
                <div className="stat-card__value">{stats ? `${fmtNum(reactiveSales90d)}건` : '-'}</div>
              </div>
            </div>

            {/* 필터 및 수집 바 */}
            <div className="controls-stack">
              <div className="filter-bar">
                <div className="platform-tabs" role="tablist" aria-label="플랫폼 필터">
                  {(['all', 'bunjang', 'joonggonara', 'kream', 'gugus', 'fruits', 'favorites'] as const).map(plat => (
                    <button
                      key={plat}
                      role="tab"
                      aria-selected={selectedPlatform === plat}
                      className={`tab-btn ${selectedPlatform === plat ? 'is-active' : ''}`}
                      onClick={() => handleSelectPlatformTab(plat)}
                    >
                      {plat === 'all' ? '전체' : plat === 'favorites' ? '즐겨찾기' : PLATFORM_LABELS[plat]}
                    </button>
                  ))}
                </div>

                <div className="cleanup-controls">
                  <div className="inline-group">
                    <span className="inline-group__label">키워드 정리</span>
                    <div className="input-search-wrap">
                      <input
                        type="text"
                        placeholder="제외/포함 단어..."
                        className="input input--sm"
                        style={{ width: 146 }}
                        value={filterKeyword}
                        onChange={e => setFilterKeyword(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && openKeywordBulkDelete()}
                      />
                      {filterKeyword && (
                        <button
                          className="input-search-wrap__action"
                          onClick={() => setFilterKeyword('')}
                          aria-label="키워드 지우기"
                        >
                          <IconX />
                        </button>
                      )}
                    </div>
                    <button className="btn btn--secondary btn--sm" onClick={openKeywordBulkDelete}>
                      조회
                    </button>
                  </div>

                  <div className="inline-group">
                    <span className="inline-group__label">시세 범위</span>
                    <input
                      type="text"
                      placeholder="최저가"
                      className="input input--sm tnum"
                      style={{ width: 92 }}
                      value={filterMinPrice === '' ? '' : filterMinPrice.toLocaleString('ko-KR')}
                      onChange={e => {
                        const val = e.target.value.replace(/,/g, '')
                        if (val === '' || !isNaN(Number(val))) setFilterMinPrice(val === '' ? '' : Number(val))
                      }}
                    />
                    <span className="inline-group__tilde">~</span>
                    <input
                      type="text"
                      placeholder="최고가"
                      className="input input--sm tnum"
                      style={{ width: 92 }}
                      value={filterMaxPrice === '' ? '' : filterMaxPrice.toLocaleString('ko-KR')}
                      onChange={e => {
                        const val = e.target.value.replace(/,/g, '')
                        if (val === '' || !isNaN(Number(val))) setFilterMaxPrice(val === '' ? '' : Number(val))
                      }}
                    />
                    <button className="btn btn--secondary btn--sm" onClick={openBulkDelete}>
                      범위 밖 조회
                    </button>
                  </div>
                </div>
              </div>

              <div className="collect-bar">
                <span className="collect-bar__title">개별 수집</span>

                <select
                  className="select"
                  style={{ width: 124 }}
                  aria-label="수집 플랫폼 선택"
                  value={collectPlatform}
                  onChange={e => {
                    const plat = e.target.value as CollectiblePlatform
                    setCollectPlatform(plat)
                    setSelectedPlatform(plat)
                    if (plat !== 'kream') setKreamMode('keyword')
                  }}
                >
                  <option value="bunjang">번개장터</option>
                  <option value="joonggonara">중고나라</option>
                  <option value="kream">KREAM</option>
                  <option value="gugus">구구스</option>
                  <option value="fruits">후르츠</option>
                </select>

                <div className="segmented" role="group" aria-label="수집 방식">
                  <button
                    className={`segmented__btn ${kreamMode === 'keyword' ? 'is-active' : ''}`}
                    onClick={() => setKreamMode('keyword')}
                  >
                    키워드
                  </button>
                  <button
                    className={`segmented__btn ${kreamMode === 'id' ? 'is-active' : ''}`}
                    disabled={collectPlatform !== 'kream'}
                    onClick={() => {
                      if (collectPlatform === 'kream') setKreamMode('id')
                    }}
                  >
                    상품 ID
                  </button>
                </div>

                <input
                  type="text"
                  className="input collect-bar__input"
                  placeholder={
                    kreamMode === 'keyword'
                      ? `검색어 입력 (기본값: ${project.keyword})`
                      : 'KREAM 상품 고유 번호 (숫자)'
                  }
                  value={kreamInput}
                  onChange={e => setKreamInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') openPreview(collectPlatform, kreamInput)
                  }}
                />

                <div className={`pages-box ${collectPlatform === 'kream' ? 'is-disabled' : ''}`}>
                  <span className="pages-box__label">수집 분량</span>
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    className="input input--sm tnum"
                    disabled={collectPlatform === 'kream'}
                    style={{ width: 64, textAlign: 'center', fontWeight: 500 }}
                    value={maxPages}
                    onChange={e => {
                      const val = parseInt(e.target.value, 10) || 1
                      setMaxPages(Math.max(1, Math.min(10000, val)))
                    }}
                  />
                  <span className="pages-box__hint">
                    {collectPlatform === 'kream'
                      ? '페이지 (전체)'
                      : collectPlatform === 'gugus'
                      ? '페이지 (20건/p)'
                      : '페이지 (50건/p)'}
                  </span>
                </div>

                <button
                  className="btn btn--primary"
                  onClick={() => openPreview(collectPlatform, kreamInput)}
                  disabled={collecting}
                >
                  {collecting ? (
                    <>
                      <span className="spinner-small" /> 수집 중
                    </>
                  ) : (
                    <>
                      <IconSearch /> 수집 미리보기
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 매물 테이블 */}
            <div className="table-card">
              <div className="table-scroll">
                <table style={{ tableLayout: 'fixed', minWidth: 940 }}>
                  <thead>
                    <tr>
                      <th className="is-sortable" style={{ width: 96, textAlign: 'center' }} onClick={() => requestSort('platform')}>
                        플랫폼 <SortIcon k="platform" />
                      </th>
                      <th className="is-sortable" style={{ width: 250 }} onClick={() => requestSort('product_name')}>
                        상품 정보 <SortIcon k="product_name" />
                      </th>
                      <th className="is-sortable" style={{ width: 108, textAlign: 'right' }} onClick={() => requestSort('price')}>
                        가격 <SortIcon k="price" />
                      </th>
                      <th style={{ width: 92, textAlign: 'center' }}>
                        <div className="th-filter-wrap">
                          <span style={{ cursor: 'pointer' }} onClick={() => requestSort('user_condition')}>
                            상태 <SortIcon k="user_condition" />
                          </span>
                          <button
                            className="btn-icon"
                            style={{
                              width: 22,
                              height: 22,
                              color: selectedCondition !== 'all' ? 'var(--accent)' : 'var(--muted)',
                            }}
                            onClick={e => {
                              e.stopPropagation()
                              setShowConditionDropdown(!showConditionDropdown)
                            }}
                            aria-label="상태 등급 필터"
                            title="상태 등급 필터"
                          >
                            <IconFilter />
                          </button>

                          {showConditionDropdown && (
                            <>
                              <div className="dropdown-backdrop" onClick={() => setShowConditionDropdown(false)} />
                              <div className="dropdown-menu" role="menu">
                                {[
                                  { val: 'all', label: '전체' },
                                  { val: 'S', label: 'S급' },
                                  { val: 'A', label: 'A급' },
                                  { val: 'B', label: 'B급' },
                                  { val: 'C', label: 'C급' },
                                  { val: 'none', label: '미정' },
                                ].map(opt => (
                                  <button
                                    key={opt.val}
                                    role="menuitem"
                                    className={`dropdown-item ${selectedCondition === opt.val ? 'is-active' : ''}`}
                                    onClick={() => {
                                      setSelectedCondition(opt.val)
                                      setShowConditionDropdown(false)
                                    }}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </th>
                      <th style={{ width: 76, textAlign: 'center' }}>사이즈</th>
                      <th style={{ width: 92, textAlign: 'center' }}>구성품</th>
                      <th className="is-sortable" style={{ width: 86, textAlign: 'center' }} onClick={() => requestSort('list_date')}>
                        등록일 <SortIcon k="list_date" />
                      </th>
                      <th className="is-sortable" style={{ width: 86, textAlign: 'center' }} onClick={() => requestSort('sale_date')}>
                        체결일 <SortIcon k="sale_date" />
                      </th>
                      <th style={{ width: 90, textAlign: 'center' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '56px 20px', color: 'var(--muted)' }}>
                          조건에 맞는 수집된 매물이 없습니다. 상단에서 플랫폼별 수집을 실행해보세요.
                        </td>
                      </tr>
                    ) : (
                      paginatedProducts.map(p => (
                        <tr
                          key={p.sale_id}
                          className="clickable-row"
                          onClick={() => window.open(p.url || getPlatformUrl(p.platform, p.product_id), '_blank')}
                        >
                          <td style={{ textAlign: 'center' }}>
                            <PlatformBadge platform={p.platform} />
                          </td>
                          <td>
                            <div className="product-cell">
                              <div className="product-thumb-wrap">
                                {p.image_url ? (
                                  <img
                                    src={p.image_url}
                                    alt={p.product_name || ''}
                                    className="product-image"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <span className="product-no-img">No Img</span>
                                )}
                              </div>
                              <div className="product-info">
                                <div className="product-name-row">
                                  <span className="product-name-kr">{p.product_name ?? p.translated_name ?? '-'}</span>
                                  <IconExternal />
                                </div>
                                <div className="product-id-meta">{p.product_id}</div>
                              </div>
                            </div>
                          </td>
                          <td className="tnum" style={{ textAlign: 'right', fontWeight: 500 }}>
                            {fmt(p.price)}
                          </td>
                          <td onClick={e => e.stopPropagation()}>
                            <select
                              className="cell-select"
                              aria-label="상품 상태 등급"
                              value={p.user_condition || ''}
                              onChange={e => handleUpdateSale(p.sale_id, 'user_condition', e.target.value)}
                            >
                              <option value="">미정</option>
                              <option value="S">S급</option>
                              <option value="A">A급</option>
                              <option value="B">B급</option>
                              <option value="C">C급</option>
                            </select>
                          </td>
                          <td onClick={e => e.stopPropagation()}>
                            <input
                              className="cell-input"
                              aria-label="사이즈"
                              placeholder="-"
                              value={p.user_size || p.size || ''}
                              onChange={e => handleUpdateSale(p.sale_id, 'user_size', e.target.value)}
                            />
                          </td>
                          <td onClick={e => e.stopPropagation()}>
                            <input
                              className="cell-input"
                              aria-label="구성품"
                              placeholder="-"
                              value={p.user_components || p.components || ''}
                              onChange={e => handleUpdateSale(p.sale_id, 'user_components', e.target.value)}
                            />
                          </td>
                          <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                            {p.list_date?.slice(2, 10) ?? '-'}
                          </td>
                          <td className="tnum" style={{ textAlign: 'center', color: p.sale_date ? 'var(--ink)' : 'var(--muted)' }}>
                            {p.sale_date?.slice(2, 10) ?? '-'}
                          </td>
                          <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <button
                                className={`btn-icon btn-icon--star ${p.is_favorite === 1 ? 'is-active' : ''}`}
                                onClick={e => handleToggleFavorite(e, p)}
                                aria-label={p.is_favorite === 1 ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                                title="즐겨찾기"
                              >
                                <IconStar fill={p.is_favorite === 1} />
                              </button>
                              <button
                                className="btn btn--danger btn--sm"
                                style={{ padding: '0 8px', height: 26, fontSize: 12 }}
                                onClick={e => handleDeleteSale(e, p.sale_id)}
                              >
                                삭제
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {totalAvailable > 0 && (
                <div className="table-footer">
                  <div className="table-footer__meta">
                    총 {fmtNum(totalAvailable)}건 중 {fmtNum(pageStart)}–{fmtNum(pageEnd)}건 표시
                  </div>
                  {totalPages > 1 && (
                    <div className="table-footer__nav">
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(p => p - 1)}
                      >
                        이전
                      </button>
                      <span className="page-indicator">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage(p => p + 1)}
                      >
                        다음
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showBulkModal && (
        <BulkDeleteModal
          items={bulkTargets}
          title={bulkModalTitle}
          onConfirm={executeBulkDelete}
          onCancel={() => setShowBulkModal(false)}
          isDeleting={isBulkDeleting}
        />
      )}

      {showPreview && previewData && (
        <CollectionPreviewModal
          data={previewData}
          projectKeyword={project.keyword}
          onConfirm={handleCommit}
          onCancel={() => {
            setShowPreview(false)
            setPreviewData(null)
          }}
        />
      )}

      {deleteDataTarget !== null && (
        <ConfirmModal
          title="매물 데이터 삭제"
          message="이 매물 데이터를 정말 삭제하시겠습니까?"
          confirmText="삭제하기"
          onConfirm={executeDeleteSale}
          onCancel={() => setDeleteDataTarget(null)}
        />
      )}
    </main>
  )
}

// ── 화면 1: 앱 메인 (프로젝트 목록) ──────────────────────────────────────────

export default function App() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastIdRef = useRef(0)

  const [newKeyword, setNewKeyword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [selectedProject, setSelectedProject] = useState<ProjectSummary | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showTokenModal, setShowTokenModal] = useState(false)
  const [appStatus, setAppStatus] = useState<'ON' | 'OFF' | 'checking'>('checking')

  const [deleteProjectTarget, setDeleteProjectTarget] = useState<{ id: number; name: string } | null>(null)

  const [currentPage, setCurrentPage] = useState(1)
  const [sortConfig, setSortConfig] = useState<{ key: keyof ProjectSummary; direction: 'asc' | 'desc' } | null>({
    key: 'name',
    direction: 'asc',
  })

  const ITEMS_PER_PAGE = 10

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = ++toastIdRef.current
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  const fetchProjects = useCallback(async () => {
    try {
      const data = await apiFetch<ProjectSummary[]>('/api/projects')
      setProjects(data)
    } catch {
      addToast('프로젝트를 불러올 수 없습니다. 서버 연결을 확인하세요.', 'error')
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await apiFetch<{ status: string }>('/api/app-status')
        setAppStatus(res.status === 'OFF' ? 'OFF' : 'ON')
      } catch (e) {
        console.error('Status check failed:', e)
        setAppStatus('OFF')
      }
    }
    checkStatus()
    fetchProjects()
  }, [fetchProjects])

  const createProject = async () => {
    const kw = newKeyword.trim()
    if (!kw) return
    setSubmitting(true)
    try {
      const p = await apiFetch<ProjectSummary>('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: kw, keyword: kw }),
      })
      addToast(`프로젝트 "${kw}" 생성 완료`, 'success')
      setNewKeyword('')
      await fetchProjects()
      setSelectedProject(p)
    } catch (e: unknown) {
      addToast(e instanceof Error ? e.message : '생성 실패', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredProjects = useMemo(() => {
    if (!searchQuery.trim()) return projects
    const q = searchQuery.toLowerCase()
    return projects.filter(p => p.name.toLowerCase().includes(q) || p.keyword.toLowerCase().includes(q))
  }, [projects, searchQuery])

  const sortedProjects = useMemo(() => {
    const sortable = [...filteredProjects]
    if (sortConfig !== null) {
      sortable.sort((a, b) => {
        const aVal = a[sortConfig.key]
        const bVal = b[sortConfig.key]
        if (aVal === null || aVal === undefined) return 1
        if (bVal === null || bVal === undefined) return -1
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }
    return sortable
  }, [filteredProjects, sortConfig])

  const paginatedProjects = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return sortedProjects.slice(start, start + ITEMS_PER_PAGE)
  }, [sortedProjects, currentPage])

  const totalPages = Math.ceil(sortedProjects.length / ITEMS_PER_PAGE)

  const requestSort = (key: keyof ProjectSummary) => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
    setCurrentPage(1)
  }

  const SortIndicator = ({ k }: { k: keyof ProjectSummary }) => {
    const active = sortConfig?.key === k
    return <IconSort active={active} direction={active ? sortConfig?.direction : undefined} />
  }

  const deleteProject = (e: React.MouseEvent, id: number, name: string) => {
    e.stopPropagation()
    e.preventDefault()
    setDeleteProjectTarget({ id, name })
  }

  const executeDeleteProject = async () => {
    if (!deleteProjectTarget) return
    const { id } = deleteProjectTarget
    setDeleteProjectTarget(null)
    try {
      await apiFetch(`/api/projects/${id}`, { method: 'DELETE' })
      addToast('프로젝트가 삭제되었습니다.', 'success')
      setProjects(prev => prev.filter(p => p.id !== id))
    } catch (e: unknown) {
      addToast(e instanceof Error ? e.message : '삭제 실패', 'error')
    }
  }

  if (appStatus === 'checking') {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div className="spinner" aria-label="서버 상태 확인 중" />
      </div>
    )
  }

  if (appStatus === 'OFF') {
    return (
      <div className="blocked-overlay">
        <div className="blocked-card">
          <div className="blocked-icon-wrap" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h1 className="blocked-title">프로그램 사용이 일시 중지되었습니다</h1>
          <p className="blocked-desc">
            보안 정책 또는 시스템 점검으로 인해 현재 연결이 제한된 상태입니다.
            <br />
            잠시 후 다시 시도하시거나 관리자에게 문의해 주세요.
          </p>
          <button className="btn btn--primary" onClick={() => window.location.reload()}>
            다시 시도하기
          </button>
        </div>
      </div>
    )
  }

  const projStart = sortedProjects.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1
  const projEnd = Math.min(currentPage * ITEMS_PER_PAGE, sortedProjects.length)

  return (
    <div className="app">
      <header className="app-header">
        <div className="wrap app-header__inner">
          <button className="brand" onClick={() => setSelectedProject(null)}>
            <span className="brand__mark">
              <BrandMark />
            </span>
            <span className="brand__text">
              <span className="brand__name">ResaleTracker</span>
              <span className="brand__desc">멀티 플랫폼 시세·회전율 리서치</span>
            </span>
          </button>

          <div className="app-header__actions">
            <button className="btn btn--secondary btn--sm" onClick={() => setShowTokenModal(true)}>
              <IconSettings /> KREAM 인증
            </button>
          </div>
        </div>
      </header>

      {selectedProject ? (
        <ProjectDetail
          project={selectedProject}
          onBack={() => {
            setSelectedProject(null)
            fetchProjects()
          }}
          addToast={addToast}
          onOpenTokenModal={() => setShowTokenModal(true)}
        />
      ) : (
        <main className="content">
          <div className="wrap">
            <div className="workspace-head">
              <div className="workspace-head__title-group">
                <h1 className="page-title">리서치 프로젝트</h1>
                <span className="count-pill">{fmtNum(sortedProjects.length)}개</span>
              </div>

              <div className="workspace-toolbar">
                <div className="input-search-wrap">
                  <input
                    type="text"
                    placeholder="프로젝트 검색..."
                    className="input"
                    style={{ width: 210 }}
                    value={searchQuery}
                    onChange={e => {
                      setSearchQuery(e.target.value)
                      setCurrentPage(1)
                    }}
                  />
                  {searchQuery ? (
                    <button
                      className="input-search-wrap__action"
                      onClick={() => {
                        setSearchQuery('')
                        setCurrentPage(1)
                      }}
                      aria-label="검색어 지우기"
                    >
                      <IconX />
                    </button>
                  ) : (
                    <span className="input-search-wrap__action" style={{ pointerEvents: 'none' }}>
                      <IconSearch />
                    </span>
                  )}
                </div>

                <div className="create-form">
                  <input
                    type="text"
                    className="input"
                    placeholder="새 프로젝트 (예: 샤넬 클래식 플랩)"
                    value={newKeyword}
                    onChange={e => setNewKeyword(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && createProject()}
                    style={{ width: 240 }}
                  />
                  <button
                    className="btn btn--primary"
                    onClick={createProject}
                    disabled={submitting || !newKeyword.trim()}
                  >
                    {submitting ? '생성 중...' : '프로젝트 생성'}
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: '72px 0', display: 'flex', justifyContent: 'center' }}>
                <div className="spinner" aria-label="로딩 중" />
              </div>
            ) : sortedProjects.length === 0 ? (
              <div className="empty-state">
                <h2 className="empty-state__title">
                  {searchQuery ? '검색 결과가 없습니다' : '생성된 리서치 프로젝트가 없습니다'}
                </h2>
                <p className="empty-state__desc">
                  {searchQuery
                    ? `"${searchQuery}"와 일치하는 프로젝트가 없습니다. 다른 키워드로 검색해 보세요.`
                    : '우측 상단 입력창에 분석할 상품명이나 모델 번호를 입력해 새 프로젝트를 시작하세요.'}
                </p>
                {searchQuery && (
                  <button className="btn btn--secondary btn--sm" onClick={() => setSearchQuery('')}>
                    검색 초기화
                  </button>
                )}
              </div>
            ) : (
              <div className="table-card">
                <div className="table-scroll">
                  <table style={{ tableLayout: 'fixed', minWidth: 820 }}>
                    <thead>
                      <tr>
                        <th className="is-sortable" onClick={() => requestSort('name')} style={{ width: '28%' }}>
                          프로젝트명 <SortIndicator k="name" />
                        </th>
                        <th className="is-sortable" onClick={() => requestSort('keyword')} style={{ width: '22%' }}>
                          검색 키워드 <SortIndicator k="keyword" />
                        </th>
                        <th className="is-sortable" onClick={() => requestSort('product_count')} style={{ width: '14%', textAlign: 'right' }}>
                          총 매물 수 <SortIndicator k="product_count" />
                        </th>
                        <th style={{ width: '16%', textAlign: 'center' }}>수집 상태</th>
                        <th className="is-sortable" onClick={() => requestSort('created_at')} style={{ width: '13%', textAlign: 'center' }}>
                          최근 활동 <SortIndicator k="created_at" />
                        </th>
                        <th style={{ width: 88, textAlign: 'right' }}>관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedProjects.map(p => (
                        <tr
                          key={p.id}
                          className="clickable-row"
                          onClick={() => setSelectedProject(p)}
                        >
                          <td style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {p.name}
                          </td>
                          <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {p.keyword}
                          </td>
                          <td className="tnum" style={{ textAlign: 'right', fontWeight: 500 }}>
                            {fmtNum(p.product_count)}건
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {p.platform_count > 0 ? (
                              <span className="status-chip status-chip--ok">{p.platform_count}개 플랫폼 완료</span>
                            ) : (
                              <span className="status-chip status-chip--pending">수집 전</span>
                            )}
                          </td>
                          <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                            {p.last_collected ? p.last_collected.slice(2, 16) : p.created_at.slice(2, 16)}
                          </td>
                          <td style={{ textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                            <button
                              className="btn btn--danger btn--sm"
                              style={{ padding: '0 8px', height: 26, fontSize: 12 }}
                              onClick={e => deleteProject(e, p.id, p.name)}
                            >
                              삭제
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="table-footer">
                  <div className="table-footer__meta">
                    총 {fmtNum(sortedProjects.length)}개 중 {fmtNum(projStart)}–{fmtNum(projEnd)}개 표시
                  </div>
                  {totalPages > 1 && (
                    <div className="table-footer__nav">
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(p => p - 1)}
                      >
                        이전
                      </button>
                      <span className="page-indicator">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        className="btn btn--secondary btn--sm"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage(p => p + 1)}
                      >
                        다음
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {showTokenModal && (
        <KreamTokenModal
          onSave={() => setShowTokenModal(false)}
          onCancel={() => setShowTokenModal(false)}
          addToast={addToast}
        />
      )}

      {deleteProjectTarget && (
        <ConfirmModal
          title="프로젝트 삭제"
          message={`"${deleteProjectTarget.name}" 프로젝트를 정말로 삭제하시겠습니까? 수집된 매물 데이터가 모두 삭제됩니다.`}
          confirmText="프로젝트 삭제"
          onConfirm={executeDeleteProject}
          onCancel={() => setDeleteProjectTarget(null)}
        />
      )}

      <ToastContainer toasts={toasts} />
    </div>
  )
}
