import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import './index.css'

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

import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js'
import { Doughnut, Bar } from 'react-chartjs-2'

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title)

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
  }
}

type Timeframe = '7d' | '30d' | '90d';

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
  extra_info?: any
}

const API = 'http://127.0.0.1:8000'
async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? `HTTP ${res.status}`)
  }
  return res.json()
}

const fmt = (n: number | null | undefined) => n != null ? Math.round(n).toLocaleString('ko-KR') + '원' : '-'
const fmtNum = (n: number | null | undefined) => n != null ? n.toLocaleString('ko-KR') : '-'

// ── SVG 아이콘 ─────────────────────────────────────────────────────────────

const IconSettings = ({ style }: { style?: React.CSSProperties }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
)


const IconFilter = ({ style }: { style?: React.CSSProperties }) => (
  <svg style={style} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 3H2m3.38 5.91L10 15v5l4 2v-7l4.62-6.09a1 1 0 0 0-.12-1.28A1 1 0 0 0 17.75 3H6.25a1 1 0 0 0-.87.91z"/></svg>
)

const IconX = ({ style }: { style?: React.CSSProperties }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
)

const IconTrash = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
)


const IconChevronLeft = ({ style }: { style?: React.CSSProperties }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={style}><polyline points="15 18 9 12 15 6"/></svg>
)

const IconExternal = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 4 }}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
)

const IconSearch = ({ style }: { style?: React.CSSProperties }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
)

const IconStar = ({ fill, style }: { fill?: boolean, style?: React.CSSProperties }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
  </svg>
)

const IconSort = ({ active, direction }: { active?: boolean, direction?: 'asc' | 'desc' }) => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 4, opacity: active ? 1 : 0.3 }}>
    {!active ? (
      <path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>
    ) : direction === 'asc' ? (
      <path d="m18 15-6-6-6 6"/>
    ) : (
      <path d="m6 9 6 6 6-6"/>
    )}
  </svg>
)

// ── 컴포넌트 ─────────────────────────────────────────────────────────────────

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
      ))}
    </div>
  )
}

function ConfirmModal({ 
  message, 
  title = "확인", 
  confirmText = "삭제", 
  onConfirm, 
  onCancel 
}: { 
  message: string, 
  title?: string, 
  confirmText?: string, 
  onConfirm: () => void, 
  onCancel: () => void 
}) {
  return (
    <div className="modal-overlay" onClick={onCancel} style={{ zIndex: 11000 }}>
      <div className="modal-content glass-card" style={{ maxWidth: 400, padding: 0 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ fontWeight: 600 }}>{title}</div>
          <button className="back-btn" onClick={onCancel}><IconX /></button>
        </div>
        <div className="modal-body" style={{ padding: '24px 20px' }}>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.5 }}>
            {message}
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel}>취소</button>
          <button className="btn btn-primary" onClick={onConfirm} style={{ background: 'var(--red)', borderColor: 'var(--red)' }}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

function PlatformBadge({ platform }: { platform: string }) {
  const map: Record<string, string> = {
    'kream': 'KREAM',
    'bunjang': '번개장터',
    'joonggonara': '중고나라',
    'gugus': '구구스',
    'fruits': '후르츠'
  }
  return <span className={`badge platform-${platform}`}>{map[platform] || platform}</span>
}

// ── 수집 미리보기 모달 ──────────────────────────────────────────────────

function CollectionPreviewModal({ data, onConfirm, onCancel, projectKeyword }: {
  data: ProductPreview,
  onConfirm: (selectedSales: SalePreview[]) => void,
  onCancel: () => void,
  projectKeyword: string
}) {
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
    <div className="modal-overlay">
      <div className="modal-content glass-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <PlatformBadge platform={data.platform} />
            <div style={{ fontWeight: 600 }}>
              "{projectKeyword}" 수집 결과 미리보기 ({data.sales.length}건)
            </div>
          </div>
          <button className="back-btn" onClick={onCancel} style={{ fontSize: 20 }}>✕</button>
        </div>

        <div className="modal-body">
          <div style={{ marginBottom: 16, padding: '12px', background: 'var(--bg-card)', borderRadius: 8, fontSize: 13 }}>
            <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>데이터 상세</div>
            <div style={{ fontWeight: 600 }}>{data.name || '알 수 없는 상품'}</div>
            {data.brand && <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{data.brand}</div>}
          </div>

          <table className="preview-table">
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>
                  <input type="checkbox" checked={selectedIdxs.size === data.sales.length && data.sales.length > 0} onChange={toggleAll} />
                </th>
                <th style={{ width: 60 }}>이미지</th>
                <th>상품명</th>
                <th style={{ width: 140, textAlign: 'center' }}>가격</th>
                <th style={{ textAlign: 'center', fontSize: 12 }}>등록일</th>
                <th style={{ textAlign: 'center', fontSize: 12 }}>체결일</th>
                {data.platform === 'kream' && <th style={{ textAlign: 'center' }}>사이즈</th>}
              </tr>
            </thead>
            <tbody>
              {paginatedSales.map(({ sale: s, originalIdx: i }) => (
                <tr key={i} className="preview-row" onClick={() => toggleOne(i)} style={{ cursor: 'pointer' }}>
                  <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                    <input type="checkbox" checked={selectedIdxs.has(i)} onChange={() => toggleOne(i)} />
                  </td>
                  <td>
                    {s.image_url ? (
                      <img 
                        src={s.image_url} 
                        className="product-image" 
                        style={{ width: 40, height: 40 }} 
                        referrerPolicy="no-referrer" 
                      />
                    ) : (
                      <div className="product-image" style={{ width: 40, height: 40 }} />
                    )}
                  </td>
                  <td>
                    <div className="product-name-kr" style={{ fontSize: 12, WebkitLineClamp: 1, lineClamp: 1 }}>{s.name || data.name}</div>
                    {s.url && <div style={{ fontSize: 10, color: 'var(--blue)', marginTop: 2 }}>{s.url.substring(0, 40)}...</div>}
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{fmt(s.price)}</td>
                  <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 11 }}>{s.list_date?.substring(2, 10) || '-'}</td>
                  <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 11 }}>{s.sale_date?.substring(2, 10) || '-'}</td>
                  {data.platform === 'kream' && <td style={{ textAlign: 'center' }}>{s.size || '-'}</td>}
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>이전</button>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{currentPage} / {totalPages}</span>
              <button className="btn btn-secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>다음</button>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div style={{ flex: 1, color: 'var(--text-secondary)', fontSize: 13 }}>
            {selectedIdxs.size} / {data.sales.length} 개 선택됨
          </div>
          <button className="btn btn-secondary" onClick={onCancel}>취소</button>
          <button 
            className="btn btn-primary" 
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

function KreamTokenModal({ onSave, onCancel, addToast }: {
  onSave: (token: string, deviceId?: string) => void,
  onCancel: () => void,
  addToast: (msg: string, type: any) => void
}) {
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
        body: JSON.stringify({ token: finalToken, device_id: deviceId.trim() || undefined })
      })
      onSave(finalToken, deviceId.trim())
      addToast('KREAM 인증 정보가 저장되었습니다.', 'success')
      onCancel()
    } catch (e: any) {
      addToast(e.message ?? '토큰 저장 실패', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content glass-card" style={{ maxWidth: 450 }}>
        <div className="modal-header">
          <div style={{ fontWeight: 600 }}>KREAM 인증 토큰 설정</div>
          <button className="back-btn" onClick={onCancel}><IconX /></button>
        </div>
        <div className="modal-body">
          <div className="settings-guide">
            <strong>토큰 획득 방법:</strong><br/>
            1. KREAM 로그인 후 개발자 도구(F12) 열기<br/>
            2. Network 탭에서 `items` 검색<br/>
            3. `items?screen...` 으로 되어있는 것 클릭<br/>
            4. Headers에서 조금 내리면 <code>Authorization: Bearer</code> 하단에 긴 텍스트 복사 붙여넣기<br/>
            5. 디바이스 ID는 더 밑에 내리면 <code>X-Kream-Device-Id: web;값...</code> 복사 붙여넣기
          </div>
          <div style={{ fontSize: 13, marginBottom: 8, color: 'var(--text-secondary)' }}>Bearer 토큰 또는 Authorization 헤더 전체 입력</div>
          <textarea 
            className="edit-input" 
            style={{ width: '100%', height: 120, fontSize: 12, padding: 12, borderRadius: 8, fontFamily: 'monospace' }}
            placeholder={"예시:\nAuthorization: Bearer eyJhbGciOiJIUzI1...\n\n또는 토큰값만 입력"}
            value={token}
            onChange={e => setToken(e.target.value)}
          />
          <div style={{ fontSize: 11, marginTop: 8, color: 'var(--accent)', fontWeight: 500 }}>
            * 헤더 전체를 붙여넣어도 자동으로 토큰만 추출하여 저장합니다.
          </div>

          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize: 13, marginBottom: 8, color: 'var(--text-secondary)' }}>디바이스 ID (Device ID, 선택사항)</div>
            <input 
              className="edit-input" 
              style={{ width: '100%', fontSize: 12, padding: '10px 12px', borderRadius: 8 }}
              placeholder="예: web;340c907e-fb6c-4c19-b547-..."
              value={deviceId}
              onChange={e => setDeviceId(e.target.value)}
            />
            <div style={{ fontSize: 11, marginTop: 6, color: 'var(--text-muted)' }}>
              미입력 시 기본 디바이스 ID가 사용됩니다.
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel}>취소</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !token.trim()}>
            {saving ? '저장 중...' : '토큰 저장하기'}
          </button>
        </div>
      </div>
    </div>
  )
}


// ── 프로젝트 상세 (리팩토링) ──────────────────────────────────────────────
function ProjectDetail({ project, onBack, addToast, onOpenTokenModal }: { 
  project: ProjectSummary, 
  onBack: () => void, 
  addToast: (msg: string, type: any) => void,
  onOpenTokenModal: () => void
}) {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all')
  const [products, setProducts] = useState<ProjectItemResult[]>([])
  
  // 수집 관련
  const [collecting, setCollecting] = useState(false)
  const [kreamMode, setKreamMode] = useState<'keyword' | 'id'>('keyword')
  const [kreamInput, setKreamInput] = useState('')
  const [maxPages, setMaxPages] = useState(3)
  
  // 모달 제어
  const [showPreview, setShowPreview] = useState(false)
  const [previewData, setPreviewData] = useState<ProductPreview | null>(null)
  const [showDashboard, setShowDashboard] = useState(false)
  const [selectedCondition, setSelectedCondition] = useState<string>('all')
  const [showConditionDropdown, setShowConditionDropdown] = useState(false)
  const [loading, setLoading] = useState(true)
  
  // 통계
  const [stats, setStats] = useState<ProjectStats | null>(null)
  
  const [sortConfig, setSortConfig] = useState<{ key: keyof ProjectItemResult, direction: 'asc' | 'desc' } | null>(null)
  
  // 삭제 확인 모달 상태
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
    } catch (e: any) {
      console.warn('통계 정보 로드 실패:', e)
      addToast('통계 정보를 수집하는 중 오류가 발생했습니다. (잠시 후 다시 시도)', 'error')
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

  const openPreview = async (platform: string, inputId?: string) => {
    setCollecting(true)
    try {
      const data = await apiFetch<ProductPreview>(
        `/api/projects/${project.id}/preview-collect?platform=${platform}&max_pages=${maxPages}${inputId ? `&product_id=${encodeURIComponent(inputId)}` : ''}`
      , { method: 'POST' })
      setPreviewData(data)
      setShowPreview(true)
    } catch (e: any) {
      if (e.status === 401) {
        addToast('KREAM 토큰이 만료되었습니다. 다시 설정해주세요.', 'error')
        onOpenTokenModal()
      } else {
        addToast(e.message ?? '미리보기 수집 실패', 'error')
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
          sales: selectedSales
        })
      })
      addToast(`${selectedSales.length}건 저장 완료`, 'success')
      setShowPreview(false)
      setPreviewData(null)
      await Promise.all([fetchProducts(), fetchStats()])
    } catch (e: any) {
      addToast(e.message ?? '저장 실패', 'error')
    } finally {
      setCollecting(false)
    }
  }

  const collectAll = async () => {
    setCollecting(true)
    try {
      // KREAM 등에서 더 많은 데이터를 가져오기 위해 max_pages 상향 조정 (3 -> 10)
      const res = await apiFetch<{ results: { platform: string; sales_collected: number; message: string }[] }>(
        `/api/projects/${project.id}/collect?max_pages=10`, { method: 'POST' }
      )
      
      const parts = res.results.map(r => `${r.platform.substring(0,2)}: ${r.sales_collected}건`)
      addToast(`수집 완료 (${parts.join(', ')})`, 'success')
      await Promise.all([fetchProducts(), fetchStats()])
    } catch (e: any) {
      addToast(e.message ?? '일괄 수집 실패', 'error')
    } finally {
      setCollecting(false)
    }
  }

  const handleUpdateSale = async (saleId: number, field: string, value: string) => {
    setProducts(prev => prev.map(p => 
      p.sale_id === saleId ? { ...p, [field]: value || null } : p
    ))

    try {
      await apiFetch(`/api/sales/${saleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value })
      })
      await fetchStats() // 통계 재계산
    } catch (e: any) {
      addToast('저장 실패: ' + e.message, 'error')
      await fetchProducts()
    }
  }

  const handleDeleteSale = async (e: React.MouseEvent, saleId: number) => {
    e.stopPropagation()
    e.preventDefault()
    setDeleteDataTarget(saleId)
  }

  const executeDeleteSale = async () => {
    if (deleteDataTarget === null) return
    const saleId = deleteDataTarget
    setDeleteDataTarget(null)

    // 낙관적 업데이트
    const original = [...products]
    setProducts(prev => prev.filter(p => p.sale_id !== saleId))

    try {
      await apiFetch(`/api/sales/${saleId}`, { method: 'DELETE' })
      addToast('매물이 삭제되었습니다.', 'success')
      await fetchStats() // 통계 재계산
    } catch (e: any) {
      addToast('삭제 실패: ' + e.message, 'error')
      setProducts(original)
    }
  }

  const handleToggleFavorite = async (e: React.MouseEvent, item: ProjectItemResult) => {
    e.stopPropagation()
    const newValue = item.is_favorite === 1 ? 0 : 1
    
    // 낙관적 업데이트
    setProducts(prev => prev.map(p => 
      p.sale_id === item.sale_id ? { ...p, is_favorite: newValue } : p
    ))

    try {
      await apiFetch(`/api/sales/${item.sale_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: newValue })
      })
    } catch (e: any) {
      addToast('즐겨찾기 업데이트 실패: ' + e.message, 'error')
      // 원복
      setProducts(prev => prev.map(p => 
        p.sale_id === item.sale_id ? { ...p, is_favorite: item.is_favorite } : p
      ))
    }
  }

  const openBulkDelete = () => {
    if (filterMinPrice === '' && filterMaxPrice === '') {
      addToast('최저 또는 최고 시세를 입력해주세요.', 'info')
      return
    }

    // "범위 밖"의 매물들을 추출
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
    setBulkModalTitle('허위/광고 매물 정리 (시세 범위 밖)')
    setShowBulkModal(true)
  }

  const openKeywordBulkDelete = () => {
    if (!filterKeyword.trim()) {
      addToast('검색할 키워드를 입력해주세요.', 'info')
      return
    }
    const kw = filterKeyword.toLowerCase()
    const targets = products.filter(p => 
      (p.product_name?.toLowerCase().includes(kw)) || 
      (p.translated_name?.toLowerCase().includes(kw)) ||
      (p.product_id?.toLowerCase().includes(kw))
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
        body: JSON.stringify({ sale_ids: ids })
      })
      addToast(`${ids.length}건이 삭제되었습니다.`, 'success')
      setProducts(prev => prev.filter(p => !ids.includes(p.sale_id)))
      setShowBulkModal(false)
    } catch (e) {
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

  // 필터링 및 정렬 적용 (useMemo로 최적화)
  const filteredProducts = useMemo(() => {
    let items = products
    if (selectedPlatform === 'favorites') {
      items = items.filter(p => p.is_favorite === 1)
    } else if (selectedPlatform !== 'all') {
      items = items.filter(p => p.platform === selectedPlatform)
    }

    // 상태(등급) 필터링 추가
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
    let items = [...filteredProducts]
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

  // 페이지네이션 적용
  const totalAvailable = sortedProducts.length
  const totalPages = Math.ceil(totalAvailable / pageSize)
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedProducts.slice(start, start + pageSize)
  }, [sortedProducts, currentPage])

  // 페이지 변경 시 상단 스크롤 또는 상태 초기화 (플랫폼 변경 시 1페이지로)
  useEffect(() => { setCurrentPage(1) }, [selectedPlatform, sortConfig])

  // 통계 계산 (useMemo)
  const statsSummary = useMemo(() => {
    const prices = sortedProducts.map(p => p.price).filter((p): p is number => !!p)
    const min = prices.length ? Math.min(...prices) : null
    const max = prices.length ? Math.max(...prices) : null
    const avg = prices.length ? (prices.reduce((a, b) => a + b, 0) / prices.length) : null
    return { min, max, avg }
  }, [sortedProducts])
  
  const { min: minPrice, max: maxPrice, avg: avgPrice } = statsSummary
  
  const reactiveSales90d = useMemo(() => {
    if (!stats) return 0;
    if (selectedPlatform === 'all') return stats.sales_90d;
    return (stats.trend_stats as any).sales?.['90d']?.[selectedPlatform] || 0;
  }, [stats, selectedPlatform]);

  const downloadExcel = () => {
    if (products.length === 0) return
    
    // 플랫폼 한글 매핑
    const platformMap: Record<string, string> = {
      'kream': 'KREAM',
      'bunjang': '번개장터',
      'joonggonara': '중고나라',
      'gugus': '구구스',
      'fruits': '후르츠'
    }

    // 헤더 정의 (10개 필드)
    const headers = '상품명,상태,현재 상태,등록일,가격,플랫폼,사이즈,구성품,체결일,상품 링크'
    
    const rows = products.map(p => {
      const pName = (p.product_name ?? p.translated_name ?? '-').replace(/,/g, ' ')
      const condition = (p.user_condition ?? p.condition ?? '').replace(/,/g, ' ')
      const currentStatus = p.sale_date ? '판매' : '등록'
      const listDate = p.list_date ?? ''
      const price = p.price || 0
      const platform = platformMap[p.platform] || p.platform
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

  // 플랫폼별 전용 컬러맵
  const PLATFORM_COLORS: Record<string, string> = {
    'kream': '#48bfff',       // 라이트 블루
    'bunjang': '#ef4444',     // 레드
    'joonggonara': '#10b981', // 그린
    'gugus': '#6c63ff',       // 퍼플
    'fruits': '#f59e0b',      // 옐로우
    'overall': '#94a3b8'      // 기본/전체
  }

  const chartPlatforms = stats?.platform_distribution.map(s => s.platform.toLowerCase()) || []

  // 차트 데이터 준비
  const doughnutData = {
    labels: stats?.platform_distribution.map(s => s.platform.toUpperCase()) || [],
    datasets: [{
      label: '매물 수',
      data: stats?.platform_distribution.map(s => s.count) || [],
      backgroundColor: chartPlatforms.map(p => PLATFORM_COLORS[p] || PLATFORM_COLORS.overall),
      hoverOffset: 15,
      borderWidth: 0,
    }]
  }


  const [selectedSizePlatform, setSelectedSizePlatform] = useState<string>('overall')

  const sizeChartData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] };
    
    const rawDist = selectedSizePlatform === 'overall' 
      ? stats.size_distribution.overall 
      : (stats.size_distribution.by_platform[selectedSizePlatform] || {});
    
    // N/A, 빈값 등을 FREE로 통합하여 집계
    const dist: Record<string, number> = {};
    Object.entries(rawDist).forEach(([size, count]) => {
      const label = (size === 'N/A' || size === '' || size === 'null' || size?.toLowerCase() === 'free') ? 'FREE' : size;
      dist[label] = (dist[label] || 0) + count;
    });

    // 사이즈 정렬
    const labels = Object.keys(dist).sort((a, b) => {
      if (a === 'FREE') return -1;
      if (b === 'FREE') return 1;
      const aNum = parseInt(a);
      const bNum = parseInt(b);
      if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
      return a.localeCompare(b);
    });

    return {
      labels,
      datasets: [{
        label: '매물 수',
        data: labels.map(l => dist[l]),
        backgroundColor: (PLATFORM_COLORS[selectedSizePlatform] || PLATFORM_COLORS.overall) + '80',
        borderColor: PLATFORM_COLORS[selectedSizePlatform] || PLATFORM_COLORS.overall,
        borderWidth: 1,
        borderRadius: 6,
      }]
    };
  }, [stats, selectedSizePlatform]);

  const [selectedTimeframe, setSelectedTimeframe] = useState<Timeframe>('7d')

  const priceTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] };
    // backend에서 새로 보내주는 trend_stats.avg_prices 사용 (없으면 빈 객체)
    const dataMap = (stats.trend_stats as any).avg_prices?.[selectedTimeframe] || {};
    const labels = Object.keys(dataMap).map(l => l.toUpperCase());
    
    // 플랫폼별 고정 색상 적용
    const backgroundColors = labels.map(l => (PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall) + '80');
    const borderColors = labels.map(l => PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall);

    return {
      labels,
      datasets: [{
        label: '평균 가격 (원)',
        data: Object.values(dataMap),
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1,
        borderRadius: 8,
        borderSkipped: false as const,
      }]
    };
  }, [stats, selectedTimeframe]);

  const salesTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] };
    const dataMap = stats.trend_stats.sales[selectedTimeframe] || {};
    const labels = Object.keys(dataMap).map(l => l.toUpperCase());
    return {
      labels,
      datasets: [{
        label: '체결 수',
        data: Object.values(dataMap),
        backgroundColor: labels.map(l => (PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall) + '80'),
        borderColor: labels.map(l => PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall),
        borderWidth: 1,
        borderRadius: 6,
      }]
    };
  }, [stats, selectedTimeframe]);

  const listingsTrendData = useMemo(() => {
    if (!stats) return { labels: [], datasets: [] };
    const dataMap = stats.trend_stats.listings[selectedTimeframe] || {};
    const labels = Object.keys(dataMap).map(l => l.toUpperCase());
    return {
      labels,
      datasets: [{
        label: '등록 수',
        data: Object.values(dataMap),
        backgroundColor: labels.map(l => (PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall) + '80'),
        borderColor: labels.map(l => PLATFORM_COLORS[l.toLowerCase()] || PLATFORM_COLORS.overall),
        borderWidth: 1,
        borderRadius: 6,
      }]
    };
  }, [stats, selectedTimeframe]);

  return (
    <div className="content">
      <div className="detail-view-header">
        <div>
          <button className="back-btn" onClick={onBack}>
            <IconChevronLeft style={{ marginRight: 4 }} /> 뒤로 가기
          </button>
          <div className="project-detail-title" style={{ marginTop: 12 }}>{project.name}</div>
          <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            검색어: {project.keyword}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {showDashboard && stats && (
            <div style={{ display: 'flex', gap: 24, background: 'var(--bg-surface)', padding: '6px 16px', borderRadius: 14, border: '1px solid var(--border-light)', boxShadow: 'var(--shadow-sm)', alignItems: 'center', marginRight: 8 }}>
              {/* 통합 7일/30일/90일 버튼 */}
              <div style={{ display: 'flex', background: 'rgba(148, 163, 184, 0.1)', padding: 3, borderRadius: 10 }}>
                {(['7d', '30d', '90d'] as const).map(tf => (
                  <button 
                    key={tf}
                    onClick={() => setSelectedTimeframe(tf)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '7px',
                      fontSize: '11px',
                      fontWeight: 600,
                      border: 'none',
                      background: selectedTimeframe === tf ? 'var(--bg-surface)' : 'transparent',
                      color: selectedTimeframe === tf ? 'var(--accent)' : 'var(--text-muted)',
                      boxShadow: selectedTimeframe === tf ? 'var(--shadow-sm)' : 'none',
                      cursor: 'pointer',
                      transition: 'all 0.1s'
                    }}
                  >
                    {tf === '7d' ? '7일' : (tf === '30d' ? '30일' : '90일')}
                  </button>
                ))}
              </div>

              <div className="stat-item">
                <div className="stat-label" style={{ marginBottom: 1, fontSize: 10 }}>7일 판매</div>
                <div className="stat-value" style={{ fontSize: 14 }}>{fmtNum(stats.sales_7d)}<span style={{ fontSize: 10, marginLeft: 2 }}>건</span></div>
              </div>
              <div className="stat-item">
                <div className="stat-label" style={{ marginBottom: 1, fontSize: 10 }}>30일 판매</div>
                <div className="stat-value" style={{ fontSize: 14 }}>{fmtNum(stats.sales_30d)}<span style={{ fontSize: 10, marginLeft: 2 }}>건</span></div>
              </div>
            </div>
          )}
          <button 
            className={`btn ${showDashboard ? 'btn-primary' : 'btn-secondary'}`} 
            onClick={() => setShowDashboard(!showDashboard)}
          >
            <svg className="icon" viewBox="0 0 24 24"><path d="M18 20V10M12 20V4M6 20v-6"></path></svg>
            {showDashboard ? '목록 보기' : '통계 대시보드'}
          </button>
          <button className="btn btn-secondary" onClick={downloadExcel} disabled={products.length === 0}>
            <svg className="icon" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"></path></svg>
            CSV 다운로드
          </button>
          <button className="btn btn-primary" onClick={collectAll} disabled={collecting}>
            {collecting ? (
              <><span className="spinner-small" /> 수집 중...</>
            ) : (
              <><svg className="icon" viewBox="0 0 24 24"><path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg> 전체 플랫폼 조회</>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="spinner" style={{ margin: '40px auto' }} />
      ) : (
        <>
          {showDashboard && stats ? (
            <div className="dashboard-view">

              <div className="dashboard-grid">
                {/* 1열: 플랫폼별 평균 가격 */}
                <div className="card glass-card stagger-1">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 }}>
                    <div className="chart-title" style={{ marginBottom: 0 }}>플랫폼별 평균 가격</div>
                  </div>
                  <div style={{ height: '240px', width: '100%', overflow: 'hidden' }}>
                    <Bar 
                      data={priceTrendData} 
                      options={{ 
                        maintainAspectRatio: false,
                        responsive: true,
                        plugins: { 
                          legend: { display: false },
                          tooltip: { backgroundColor: 'rgba(15, 17, 26, 0.9)', padding: 10, cornerRadius: 8 }
                        },
                        scales: { 
                          x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
                          y: { 
                            ticks: { 
                              color: '#94a3b8', 
                              font: { size: 9 },
                              callback: (v) => (v as number).toLocaleString() + '원'
                            },
                            grid: { color: 'rgba(148, 163, 184, 0.1)' }
                          }
                        }
                      }} 
                    />
                  </div>
                </div>

                {/* 2열: 체결 수 트렌드 */}
                <div className="card glass-card stagger-2">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 }}>
                    <div className="chart-title" style={{ marginBottom: 0 }}>플랫폼별 체결 수</div>
                  </div>
                  <div style={{ height: '240px', width: '100%', overflow: 'hidden' }}>
                    <Bar 
                      data={salesTrendData} 
                      options={{ 
                        maintainAspectRatio: false,
                        responsive: true,
                        plugins: { legend: { display: false } },
                        scales: { 
                          y: { beginAtZero: true, ticks: { color: '#94a3b8', stepSize: 1, font: { size: 9 } }, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                          x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } }
                        }
                      }} 
                    />
                  </div>
                </div>

                {/* 3열: 등록 수 트렌드 */}
                <div className="card glass-card stagger-3">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 }}>
                    <div className="chart-title" style={{ marginBottom: 0 }}>플랫폼별 등록 수</div>
                  </div>
                  <div style={{ height: '240px', width: '100%', overflow: 'hidden' }}>
                    <Bar 
                      data={listingsTrendData} 
                      options={{ 
                        maintainAspectRatio: false,
                        responsive: true,
                        plugins: { legend: { display: false } },
                        scales: { 
                          y: { beginAtZero: true, ticks: { color: '#94a3b8', stepSize: 1, font: { size: 9 } }, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                          x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } }
                        }
                      }} 
                    />
                  </div>
                </div>

                {/* 4열: 플랫폼 분포 */}
                <div className="card glass-card stagger-4">
                  <div className="chart-title">플랫폼별 매물 비중</div>
                  <div style={{ height: '240px', display: 'flex', justifyContent: 'center', width: '100%', overflow: 'hidden' }}>
                    <Doughnut 
                      data={doughnutData} 
                      options={{ 
                        maintainAspectRatio: false,
                        responsive: true,
                        cutout: '75%',
                        plugins: { 
                          legend: { 
                            position: 'bottom', 
                            labels: { 
                              color: '#94a3b8',
                              padding: 15,
                              usePointStyle: true,
                              font: { size: 10, family: 'Inter' }
                            } 
                          } 
                        } 
                      }} 
                    />
                  </div>
                </div>

                {/* 5열: 사이즈 분포 */}
                <div className="card glass-card stagger-5">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 15 }}>
                    <div className="chart-title" style={{ marginBottom: 0 }}>사이즈별 매물 분포</div>
                    <div className="platform-filter-pills" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {['overall', 'bunjang', 'joonggonara', 'kream', 'gugus', 'fruits'].map(p => {
                        const hasData = p === 'overall' || (stats.size_distribution.by_platform[p] && Object.keys(stats.size_distribution.by_platform[p]).length > 0);
                        if (!hasData) return null;
                        return (
                          <button 
                            key={p}
                            className={`pill-btn ${selectedSizePlatform === p ? 'active' : ''}`}
                            onClick={() => setSelectedSizePlatform(p)}
                            style={{
                              padding: '2px 8px',
                              borderRadius: '20px',
                              fontSize: '9px',
                              fontWeight: 600,
                              border: '1px solid var(--border)',
                              background: selectedSizePlatform === p ? 'var(--accent)' : 'transparent',
                              color: selectedSizePlatform === p ? '#fff' : 'var(--text-muted)',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {p === 'overall' ? '전체' : (p === 'bunjang' ? '번장' : (p === 'joonggonara' ? '중나' : p.toUpperCase()))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ height: '240px', width: '100%', overflow: 'hidden' }}>
                    <Bar 
                      data={sizeChartData} 
                      options={{ 
                        maintainAspectRatio: false,
                        responsive: true,
                        plugins: { legend: { display: false } },
                        scales: { 
                          y: { beginAtZero: true, ticks: { color: '#94a3b8', stepSize: 1, font: { size: 9 } }, grid: { color: 'rgba(148, 163, 184, 0.1)' } },
                          x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } }
                        }
                      }} 
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="stats-grid" style={{ marginBottom: 24 }}>
                <div className="stat-card glass-card stagger-1">
                  <div className="stat-label">총 매물 수</div>
                  <div className="stat-value large">{fmtNum(totalAvailable)}건</div>
                </div>
                <div className="stat-card glass-card stagger-2">
                  <div className="stat-label">평균가</div>
                  <div className="stat-value large" style={{ color: 'var(--accent)' }}>{fmt(avgPrice)}</div>
                </div>
                <div className="stat-card glass-card stagger-3">
                  <div className="stat-label">최저 / 최고가</div>
                  <div className="stat-value large" style={{ fontSize: 28 }}>
                    {minPrice ? `${fmtNum(minPrice)} ~ ${fmtNum(maxPrice)}원` : '-'}
                  </div>
                </div>
                <div className="stat-card glass-card stagger-4">
                  <div className="stat-label">최근 90일 판매 수</div>
                  <div className="stat-value large">{stats ? fmtNum(reactiveSales90d) : '-'}건</div>
                </div>
              </div>

              {/* 플랫폼 필터 및 시세 범위 설정 */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {['all', 'bunjang', 'joonggonara', 'kream', 'gugus', 'fruits', 'favorites'].map(plat => (
                    <button 
                      key={plat}
                      className={`btn ${selectedPlatform === plat ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setSelectedPlatform(plat)}
                      style={{ textTransform: 'capitalize' }}
                    >
                      {plat === 'all' ? '전체' : (plat === 'favorites' ? '즐겨찾기' : (plat === 'bunjang' ? '번개장터' : (plat === 'joonggonara' ? '중고나라' : plat.toUpperCase())))}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg-surface)', padding: '6px 16px', borderRadius: 12, border: '1px solid var(--border-light)', boxShadow: 'var(--shadow-sm)' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>키워드 검색</span>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="text" 
                        placeholder="상품명 검색..." 
                        className="edit-input" 
                        style={{ width: 150, height: 32, fontSize: 12, padding: '0 30px 0 8px', borderRadius: 8 }}
                        value={filterKeyword}
                        onChange={e => setFilterKeyword(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && openKeywordBulkDelete()}
                      />
                      {filterKeyword && (
                        <button 
                          onClick={() => setFilterKeyword('')}
                          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
                        >
                          <IconX style={{ width: 14, height: 14 } as any} />
                        </button>
                      )}
                    </div>
                    <button 
                      className="btn btn-secondary" 
                      style={{ padding: '0 12px', height: 32, fontSize: 12, background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 8, fontWeight: 600 }}
                      onClick={openKeywordBulkDelete}
                    >
                      키워드 조회
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg-surface)', padding: '6px 16px', borderRadius: 12, border: '1px solid var(--border-light)', boxShadow: 'var(--shadow-sm)' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>시세 범위 설정</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input 
                        type="text" 
                        placeholder="최저가" 
                        className="edit-input" 
                        style={{ width: 100, height: 32, fontSize: 12, padding: '0 8px', borderRadius: 8 }}
                        value={filterMinPrice === '' ? '' : filterMinPrice.toLocaleString()}
                        onChange={e => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || !isNaN(Number(val))) {
                            setFilterMinPrice(val === '' ? '' : Number(val));
                          }
                        }}
                      />
                      <span style={{ color: 'var(--text-muted)' }}>~</span>
                      <input 
                        type="text" 
                        placeholder="최고가" 
                        className="edit-input" 
                        style={{ width: 100, height: 32, fontSize: 12, padding: '0 8px', borderRadius: 8 }}
                        value={filterMaxPrice === '' ? '' : filterMaxPrice.toLocaleString()}
                        onChange={e => {
                          const val = e.target.value.replace(/,/g, '');
                          if (val === '' || !isNaN(Number(val))) {
                            setFilterMaxPrice(val === '' ? '' : Number(val));
                          }
                        }}
                      />
                    </div>
                    <button 
                      className="btn btn-secondary" 
                      style={{ padding: '0 12px', height: 32, fontSize: 12, background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 8, fontWeight: 600 }}
                      onClick={openBulkDelete}
                    >
                      범위 밖 데이터 조회
                    </button>
                  </div>
                </div>
              </div>

              {/* 통합 수집 바 섹션 */}
              <div style={{ marginBottom: 40, borderTop: '1px solid var(--border)', paddingTop: 24, overflowX: 'auto' }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 12, 
                  background: 'var(--bg-surface)', 
                  padding: '12px 20px', 
                  borderRadius: 16, 
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                  minWidth: 'fit-content'
                }}>
                  {/* 플랫폼 선택 */}
                  <select 
                    className="edit-select" 
                    style={{ height: 40, padding: '0 12px', borderRadius: 10, width: 130, border: '1px solid var(--border-light)', background: 'var(--bg-base)' }}
                    value={selectedPlatform === 'all' ? 'kream' : selectedPlatform}
                    onChange={(e) => {
                      const plat = e.target.value;
                      setSelectedPlatform(plat);
                      if (plat !== 'kream') setKreamMode('keyword');
                    }}
                  >
                    <option value="bunjang">번개장터</option>
                    <option value="joonggonara">중고나라</option>
                    <option value="kream">KREAM</option>
                    <option value="gugus">구구스</option>
                    <option value="fruits">후르츠</option>
                  </select>

                  {/* 모드 선택 (KREAM 이외는 키워드 고정 및 ID 비활성화) */}
                  <div style={{ display: 'flex', background: '#f1f5f9', padding: 3, borderRadius: 10, border: '1px solid var(--border-light)', flexShrink: 0 }}>
                    <div 
                      style={{ 
                        fontSize: 12, fontWeight: 600, padding: '6px 14px', cursor: 'pointer', borderRadius: 8, transition: 'all 0.2s', 
                        background: kreamMode === 'keyword' ? 'var(--accent)' : 'transparent', 
                        color: kreamMode === 'keyword' ? '#fff' : 'var(--text-muted)' 
                      }} 
                      onClick={() => setKreamMode('keyword')}
                    >
                      키워드
                    </div>
                    <div 
                      style={{ 
                        fontSize: 12, fontWeight: 600, padding: '6px 14px', borderRadius: 8, transition: 'all 0.2s', 
                        cursor: (selectedPlatform === 'kream' || selectedPlatform === 'all') ? 'pointer' : 'not-allowed',
                        opacity: (selectedPlatform === 'kream' || selectedPlatform === 'all') ? 1 : 0.4,
                        background: kreamMode === 'id' ? 'var(--accent)' : 'transparent', 
                        color: kreamMode === 'id' ? '#fff' : 'var(--text-muted)' 
                      }} 
                      onClick={() => {
                        if (selectedPlatform === 'kream' || selectedPlatform === 'all') {
                          setKreamMode('id');
                        }
                      }}
                    >
                      상품 ID
                    </div>
                  </div>

                  {/* 입력창 */}
                  <input 
                    type="text" 
                    className="edit-input" 
                    style={{ flex: 1, height: 40, fontSize: 13, borderRadius: 10, background: 'var(--bg-base)', border: '1px solid var(--border-light)', padding: '0 16px', minWidth: 200 }} 
                    placeholder={kreamMode === 'keyword' ? `기본값: ${project.keyword}` : '상품 고유 번호 (숫자)를 입력하세요'}
                    value={kreamInput}
                    onChange={e => setKreamInput(e.target.value)}
                    onKeyDown={(e) => { if(e.key === 'Enter') openPreview(selectedPlatform === 'all' ? 'kream' : selectedPlatform, kreamInput); }}
                  />

                  {/* 수집 페이지 수 설정란 */}
                  <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 8, 
                    background: 'var(--bg-card)', 
                    padding: '0 12px', 
                    borderRadius: 10, 
                    height: 40, 
                    border: '1px solid var(--border)',
                    opacity: selectedPlatform === 'kream' ? 0.6 : 1
                  }}>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500, whiteSpace: 'nowrap' }}>수집 분량</span>
                    <input 
                      type="number" 
                      min="1" max="10000" 
                      className="edit-input" 
                      disabled={selectedPlatform === 'kream'}
                      style={{ 
                        width: 68, 
                        height: 28, 
                        textAlign: 'center', 
                        padding: '0 4px', 
                        borderRadius: 6, 
                        border: '1px solid var(--border-light)', 
                        background: selectedPlatform === 'kream' ? 'var(--bg-card)' : 'var(--bg-surface)', 
                        fontSize: 13, 
                        fontWeight: 600,
                        cursor: selectedPlatform === 'kream' ? 'not-allowed' : 'text'
                      }} 
                      value={maxPages} 
                      onChange={e => {
                        const val = parseInt(e.target.value) || 0;
                        setMaxPages(Math.max(1, Math.min(10000, val)));
                      }} 
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {selectedPlatform === 'kream' ? '페이지 (항상 전체 수집)' : '페이지 (페이지당 50개)'}
                    </span>
                  </div>

                  <button 
                    className="btn btn-primary" 
                    style={{ height: 40, padding: '0 24px', borderRadius: 10, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, opacity: collecting ? 0.7 : 1 }} 
                    onClick={(e) => { e.stopPropagation(); openPreview(selectedPlatform === 'all' ? 'kream' : selectedPlatform, kreamInput); }} 
                    disabled={collecting}
                  >
                    {collecting ? (
                      <><span className="spinner-small" style={{ margin: 0 }} /> 수집중</>
                    ) : (
                      <><IconSearch style={{ width: 16, height: 16 }} /> 수집</>
                    )}
                  </button>

                  {/* 인증 관리 버튼 */}
                  <button 
                    className="btn btn-secondary" 
                    style={{ height: 40, padding: '0 16px', background: 'transparent', border: '1px solid var(--border-light)', borderRadius: 10, fontSize: 12 }} 
                    onClick={(e) => { 
                      e.preventDefault();
                      e.stopPropagation(); 
                      onOpenTokenModal(); 
                    }}
                  >
                    <IconSettings style={{ transform: 'translate(-1px, 1px)', marginRight: 4 }} /> KREAM 인증 관리
                  </button>
                </div>
              </div>


              <div className="table-container">
                <table style={{ tableLayout: 'fixed', minWidth: '1210px' }}>
                  <thead>
                    <tr>
                      <th style={{ width: 85, minWidth: 85, textAlign: 'center', cursor: 'pointer', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onClick={() => requestSort('platform')}>플랫폼 <SortIcon k="platform" /></th>
                      <th style={{ width: 250, cursor: 'pointer', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onClick={() => requestSort('product_name')}>상품 정보 <SortIcon k="product_name" /></th>
                      <th style={{ width: 120, textAlign: 'right', cursor: 'pointer', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onClick={() => requestSort('price')}>가격 <SortIcon k="price" /></th>
                      <th style={{ width: 100, textAlign: 'center', position: 'relative' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                          <span style={{ cursor: 'pointer' }} onClick={() => requestSort('user_condition')}>상태</span>
                          <SortIcon k="user_condition" />
                          <button 
                            onClick={(e) => { e.stopPropagation(); setShowConditionDropdown(!showConditionDropdown); }}
                            style={{ 
                              background: 'transparent', 
                              border: 'none', 
                              padding: '2px', 
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              color: selectedCondition !== 'all' ? 'var(--accent)' : 'var(--text-muted)',
                              transition: 'all 0.2s'
                            }}
                            title="상태 필터"
                          >
                            <IconFilter style={{ width: 14, height: 14 }} />
                          </button>
                        </div>
                        
                        {showConditionDropdown && (
                          <>
                            <div 
                              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 998 }} 
                              onClick={() => setShowConditionDropdown(false)}
                            />
                            <div className="glass-card" style={{ 
                              position: 'absolute', 
                              top: '100%', 
                              right: 0, 
                              zIndex: 999, 
                              minWidth: 120, 
                              padding: '8px 4px', 
                              marginTop: 4,
                              boxShadow: 'var(--shadow-lg)',
                              border: '1px solid var(--border)',
                              textAlign: 'left'
                            }}>
                              {[
                                { val: 'all', label: '전체 (All)' },
                                { val: 'S', label: 'S급' },
                                { val: 'A', label: 'A급' },
                                { val: 'B', label: 'B급' },
                                { val: 'C', label: 'C급' },
                                { val: 'none', label: '미정' }
                              ].map(opt => (
                                <div 
                                  key={opt.val}
                                  className={`dropdown-item ${selectedCondition === opt.val ? 'active' : ''}`}
                                  style={{ 
                                    padding: '8px 12px', 
                                    cursor: 'pointer', 
                                    fontSize: 12, 
                                    fontWeight: selectedCondition === opt.val ? 700 : 500,
                                    color: selectedCondition === opt.val ? 'var(--accent)' : 'var(--text-primary)',
                                    borderRadius: 6,
                                    margin: '2px 4px'
                                  }}
                                  onClick={() => {
                                    setSelectedCondition(opt.val);
                                    setShowConditionDropdown(false);
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(148, 163, 184, 0.1)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                >
                                  {opt.label}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </th>
                      <th style={{ width: 80, textAlign: 'center', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} className="text-center">사이즈</th>
                      <th style={{ width: 100, textAlign: 'center', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} className="text-center">구성품</th>
                      <th style={{ width: 100, textAlign: 'center', cursor: 'pointer', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onClick={() => requestSort('list_date' as keyof ProjectItemResult)}>등록일 <SortIcon k={'list_date' as keyof ProjectItemResult} /></th>
                      <th style={{ width: 100, textAlign: 'center', cursor: 'pointer', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }} onClick={() => requestSort('sale_date')}>체결일 <SortIcon k="sale_date" /></th>
                      <th style={{ width: 80, textAlign: 'center' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProducts.length === 0 && (
                      <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>조건에 맞는 수집된 매물이 없습니다.</td></tr>
                    )}
                    {paginatedProducts.map((p) => (
                      <tr 
                        key={p.sale_id} 
                        className="clickable-row"
                        onClick={() => window.open(p.url || getPlatformUrl(p.platform, p.product_id), '_blank')}
                        style={{ cursor: 'pointer' }}
                      >
                        <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}><PlatformBadge platform={p.platform} /></td>
                        <td>
                          <div className="product-cell">
                            {p.image_url ? <img src={p.image_url} alt={p.product_name || ''} className="product-image" referrerPolicy="no-referrer" /> : <div className="product-image" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555', fontSize: 10 }}>No Img</div>}
                            <div className="product-info" style={{ overflow: 'hidden', flex: 1 }}>
                              <div className="product-name-kr" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <span style={{ 
                                  whiteSpace: 'nowrap', 
                                  overflow: 'hidden', 
                                  textOverflow: 'ellipsis',
                                  display: 'block',
                                  flex: 1
                                }}>
                                  {p.product_name ?? p.translated_name ?? '-'}
                                </span>
                                <IconExternal />
                              </div>
                              <div className="product-name-en" style={{ 
                                whiteSpace: 'nowrap', 
                                overflow: 'hidden', 
                                textOverflow: 'ellipsis',
                                fontSize: '10px'
                              }}>{p.product_id}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(p.price)}</td>
                        <td onClick={e => e.stopPropagation()}><select className="edit-select" value={p.user_condition || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_condition', e.target.value)} style={{ width: '100%' }}><option value="">미정</option><option value="S">S급</option><option value="A">A급</option><option value="B">B급</option><option value="C">C급</option></select></td>
                        <td className="text-center" onClick={e => e.stopPropagation()}><input className="edit-input input-center" placeholder="사이즈" value={p.user_size || p.size || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_size', e.target.value)} style={{ width: '100%' }} /></td>
                        <td className="text-center" onClick={e => e.stopPropagation()}><input className="edit-input input-center" placeholder="구성품" value={p.user_components || p.components || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_components', e.target.value)} style={{ width: '100%' }} /></td>
                        <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{p.list_date?.slice(2,10) ?? '-'}</div>
                        </td>
                        <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{p.sale_date?.slice(2,10) ?? '-'}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'center', alignItems: 'center' }}>
                            <button 
                              className={`btn-icon ${p.is_favorite === 1 ? 'active' : ''}`}
                              onClick={(e) => handleToggleFavorite(e, p)}
                              title="즐겨찾기"
                              style={{ 
                                color: p.is_favorite === 1 ? '#f59e0b' : 'var(--text-muted)',
                                padding: '6px',
                                borderRadius: '50%',
                                backgroundColor: p.is_favorite === 1 ? 'rgba(245, 158, 11, 0.1)' : 'transparent',
                                transition: 'all 0.2s ease',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                              onMouseOver={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.2)';
                                e.currentTarget.style.transform = 'scale(1.1)';
                              }}
                              onMouseOut={(e) => {
                                e.currentTarget.style.backgroundColor = p.is_favorite === 1 ? 'rgba(245, 158, 11, 0.1)' : 'transparent';
                                e.currentTarget.style.transform = 'scale(1)';
                              }}
                            >
                              <IconStar fill={p.is_favorite === 1} style={{ width: 16, height: 16 }} />
                            </button>
                            <button className="btn btn-secondary" style={{ padding: '0px 8px', height: 26, fontSize: 11, border: '1px solid var(--red)', color: 'var(--red)' }} onClick={(e) => handleDeleteSale(e, p.sale_id)}>삭제</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 페이지네이션 UI (고정형 플로팅) */}
              {totalPages > 1 && (
                <div className="sticky-pagination">
                  <button 
                    className="btn btn-secondary" 
                    disabled={currentPage === 1} 
                    onClick={() => setCurrentPage(p => p - 1)} 
                    style={{ padding: '4px 12px', height: 32, borderRadius: 16 }}
                  >
                    이전
                  </button>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', minWidth: 80, textAlign: 'center' }}>
                    {currentPage} / {totalPages}
                  </span>
                  <button 
                    className="btn btn-secondary" 
                    disabled={currentPage === totalPages} 
                    onClick={() => setCurrentPage(p => p + 1)} 
                    style={{ padding: '4px 12px', height: 32, borderRadius: 16 }}
                  >
                    다음
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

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
          onCancel={() => { setShowPreview(false); setPreviewData(null); }}
        />
      )}

      {showBulkModal && (
        <BulkDeleteModal 
          items={bulkTargets} 
          onConfirm={executeBulkDelete} 
          onCancel={() => setShowBulkModal(false)} 
          isDeleting={isBulkDeleting}
        />
      )}

      {deleteDataTarget !== null && (
        <ConfirmModal 
          title="데이터 삭제"
          message="이 매물 데이터를 정말 삭제하시겠습니까?"
          confirmText="삭제하기"
          onConfirm={executeDeleteSale}
          onCancel={() => setDeleteDataTarget(null)}
        />
      )}
    </div>
  )
}


// ── 허위 매물 관리 모달 (NEW) ──────────────────────────────────────────
function BulkDeleteModal({ items, onConfirm, onCancel, isDeleting, title }: {
  items: ProjectItemResult[],
  onConfirm: (ids: number[]) => void,
  onCancel: () => void,
  isDeleting: boolean,
  title?: string
}) {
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
      <div className="glass-card modal-content" onClick={e => e.stopPropagation()} style={{ width: '90%', maxWidth: 850, maxHeight: '90vh', display: 'flex', flexDirection: 'column', padding: '24px 32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 700 }}>{title || '허위/광고 매물 정리'}</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              조건에 맞는 {items.length}개의 매물을 찾았습니다.
            </p>
          </div>
          <button className="back-btn" onClick={onCancel} style={{ padding: 8 }}><IconX /></button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-base)', padding: '10px 16px', borderRadius: 12, marginBottom: 16, border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={selectedIds.size === items.length && items.length > 0} onChange={toggleAll} style={{ width: 16, height: 16 }} />
              전체 선택 ({selectedIds.size}/{items.length})
            </label>
          </div>
          <button 
            className="btn" 
            style={{ background: 'var(--red)', color: '#fff', border: 'none', padding: '0 20px', height: 36, fontSize: 13, borderRadius: 10, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 4px 12px rgba(239, 68, 68, 0.2)' }}
            onClick={() => onConfirm(Array.from(selectedIds))}
            disabled={selectedIds.size === 0 || isDeleting}
          >
           {isDeleting ? <span className="spinner-small" style={{ margin: 0, borderTopColor: '#fff' }} /> : <IconTrash />}
           {selectedIds.size}건 삭제하기
          </button>
        </div>

        <div className="table-container" style={{ flex: 1, overflowY: 'auto', border: '1px solid var(--border-light)', borderRadius: 12, background: 'var(--bg-surface)' }}>
          <table style={{ tableLayout: 'fixed', minWidth: '750px' }}>
            <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--bg-card)' }}>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>선택</th>
                <th style={{ width: 60, textAlign: 'center' }}>이미지</th>
                <th style={{ width: 90, textAlign: 'center' }}>플랫폼</th>
                <th>상품명</th>
                <th style={{ width: 130, textAlign: 'right' }}>가격</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map(p => (
                <tr 
                  key={p.sale_id} 
                  className={`clickable-row ${selectedIds.has(p.sale_id) ? 'selected-row' : ''}`}
                  onClick={() => toggleOne(p.sale_id)}
                  style={{ transition: 'background 0.2s' }}
                >
                  <td style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                    <input 
                      type="checkbox" 
                      checked={selectedIds.has(p.sale_id)} 
                      onChange={() => toggleOne(p.sale_id)} 
                      style={{ width: 15, height: 15 }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {p.image_url ? (
                      <img 
                        src={p.image_url} 
                        alt="" 
                        className="product-image"
                        style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover', cursor: 'pointer', border: '1px solid var(--border-light)' }} 
                        onClick={(e) => { e.stopPropagation(); window.open(p.url || '', '_blank'); }}
                      />
                    ) : (
                      <div style={{ width: 36, height: 36, background: 'var(--bg-base)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: 'var(--text-muted)' }}>No Img</div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}><PlatformBadge platform={p.platform} /></td>
                  <td>
                    <div style={{ paddingRight: 10 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {p.product_name}
                        <button 
                          className="btn-icon" 
                          style={{ padding: 4, background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer' }}
                          onClick={(e) => { e.stopPropagation(); window.open(p.url || '', '_blank'); }}
                        >
                          <IconExternal />
                        </button>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{p.product_id} | {p.size || 'Size N/A'}</div>
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>{fmtNum(p.price)}원</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{p.sale_date || p.list_date}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 20 }}>
            <button 
              className="btn btn-secondary" 
              disabled={currentPage === 1} 
              onClick={() => setCurrentPage(p => p - 1)}
              style={{ padding: '6px 16px', height: 32, borderRadius: 16, fontSize: 12 }}
            >
              이전
            </button>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
              {currentPage} / {totalPages}
            </span>
            <button 
              className="btn btn-secondary" 
              disabled={currentPage === totalPages} 
              onClick={() => setCurrentPage(p => p + 1)}
              style={{ padding: '6px 16px', height: 32, borderRadius: 16, fontSize: 12 }}
            >
              다음
            </button>
          </div>
        )}
      </div>
    </div>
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
  
  // 프로젝트 삭제 모달 상태
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<{ id: number, name: string } | null>(null)

  // 정렬 및 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1)
  const [sortConfig, setSortConfig] = useState<{ key: keyof ProjectSummary; direction: 'asc' | 'desc' } | null>({
    key: 'name',
    direction: 'asc'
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
      addToast('프로젝트를 불러올 수 없습니다. 서버를 확인하세요.', 'error')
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
        setAppStatus('OFF') // 오류 시 보안을 위해 기본 차단 (Fail-Secure)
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
        body: JSON.stringify({ name: kw, keyword: kw })
      })
      addToast(`프로젝트 "${kw}" 생성 완료`, 'success')
      setNewKeyword('')
      await fetchProjects()
      setSelectedProject(p) // 바로 상세로 이동
    } catch (e: any) {
      addToast(e.message ?? '생성 실패', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  // 검색어로 필터링된 프로젝트 목록
  const filteredProjects = useMemo(() => {
    if (!searchQuery.trim()) return projects
    const q = searchQuery.toLowerCase()
    return projects.filter(p => 
      p.name.toLowerCase().includes(q) || 
      p.keyword.toLowerCase().includes(q)
    )
  }, [projects, searchQuery])

  // 정렬된 프로젝트 목록
  const sortedProjects = useMemo(() => {
    let sortable = [...filteredProjects]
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

  // 페이지네이션된 프로젝트 목록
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
    setCurrentPage(1) // 정렬 시 1페이지로 이동
  }

  const SortIcon = ({ k }: { k: keyof ProjectSummary }) => {
    const active = sortConfig?.key === k
    if (!active) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>
    return <span style={{ marginLeft: 4, color: 'var(--accent)' }}>{sortConfig.direction === 'asc' ? '↑' : '↓'}</span>
  }

  const deleteProject = async (e: React.MouseEvent, id: number, name: string) => {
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
      addToast('삭제 완료', 'success')
      setProjects(prev => prev.filter(p => p.id !== id))
    } catch (e: any) {
      addToast(e.message ?? '삭제 실패', 'error')
    }
  }

  if (appStatus === 'checking') {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)' }}>
        <div className="spinner" />
      </div>
    )
  }

  if (appStatus === 'OFF') {
    return (
      <div className="blocked-overlay">
        <div className="blocked-card">
          <div className="blocked-icon-wrap">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <div className="blocked-title">프로그램 사용이 일시 중지되었습니다</div>
          <div className="blocked-desc">
            보안 정책 또는 시스템 업데이트로 인해 현재 프로그램 사용이 제한된 상태입니다.<br/>
            추후 공지가 있을 때까지 기다려 주시거나 관리자에게 문의해 주세요.
          </div>
          <button className="btn btn-secondary" onClick={() => window.location.reload()} style={{ padding: '0 32px', height: 44, borderRadius: 12 }}>
            다시 시도하기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="header">
        <div onClick={() => setSelectedProject(null)} style={{cursor: 'pointer'}}>
          <div className="header-logo">ResaleTracker</div>
          <div className="header-subtitle">지능형 멀티 플랫폼 리서치 도구</div>
        </div>
        <div className="header-spacer" />
        
        {!selectedProject && (
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <input 
                type="text" 
                placeholder="내 프로젝트 검색..." 
                className="edit-input" 
                style={{ width: 220, height: 36, padding: '0 36px 0 12px', borderRadius: 10, background: 'var(--bg-base)', border: '1px solid var(--border)' }}
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              />
              <div style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                {searchQuery ? (
                  <button onClick={() => setSearchQuery('')} style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 4, display: 'flex' }}>
                    <IconX style={{ width: 14, height: 14 }} />
                  </button>
                ) : (
                  <IconSearch style={{ width: 16, height: 16 }} />
                )}
              </div>
            </div>

            <div className="add-form">
              <input
                type="text"
                placeholder="새 프로젝트 (예: 샤넬 클래식 플랩)"
                value={newKeyword}
                onChange={e => setNewKeyword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && createProject()}
                style={{ width: 240, borderRadius: 10 }}
              />
              <button 
                className="btn btn-primary" 
                onClick={createProject} 
                disabled={submitting || !newKeyword.trim()}
                style={{ borderRadius: 10 }}
              >
                생성
              </button>
            </div>
          </div>
        )}
      </header>

      {selectedProject ? (
        <ProjectDetail 
          project={selectedProject} 
          onBack={() => { setSelectedProject(null); fetchProjects(); }} 
          addToast={addToast}
          onOpenTokenModal={() => setShowTokenModal(true)}
        />
      ) : (
        <div className="content">
          {loading ? (
            <div className="spinner" style={{ margin: '40px auto' }} />
          ) : sortedProjects.length === 0 ? (
            <div style={{ textAlign: 'center', marginTop: 100, color: 'var(--text-muted)' }}>
              생성된 프로젝트가 없습니다. 우측 상단에서 상품명으로 시작해보세요.
            </div>
          ) : (
            <>
              <div className="table-container" style={{ borderRadius: 16, overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1px solid var(--border-light)' }}>
                <table style={{ borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed', width: '100%' }}>
                  <thead style={{ background: 'var(--bg-surface)' }}>
                    <tr>
                      <th onClick={() => requestSort('name')} style={{ cursor: 'pointer', padding: '16px 20px', fontSize: 13, width: '25%' }}>
                        프로젝트명 <SortIcon k="name" />
                      </th>
                      <th onClick={() => requestSort('keyword')} style={{ cursor: 'pointer', padding: '16px 20px', fontSize: 13, width: '20%' }}>
                        키워드 <SortIcon k="keyword" />
                      </th>
                      <th onClick={() => requestSort('product_count')} style={{ cursor: 'pointer', textAlign: 'center', padding: '16px 20px', fontSize: 13, width: '15%' }}>
                        총 매물 수 <SortIcon k="product_count" />
                      </th>
                      <th style={{ textAlign: 'center', padding: '16px 20px', fontSize: 13, width: '20%' }}>수집 상태</th>
                      <th onClick={() => requestSort('created_at')} style={{ cursor: 'pointer', textAlign: 'center', padding: '16px 20px', fontSize: 13, width: '15%' }}>
                        수집/생성일 <SortIcon k="created_at" />
                      </th>
                      <th style={{ textAlign: 'right', width: 100, padding: '16px 20px' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody style={{ background: '#fff' }}>
                    {paginatedProjects.map(p => (
                      <tr 
                        key={p.id} 
                        className="clickable-row" 
                        onClick={() => setSelectedProject(p)}
                        style={{ cursor: 'pointer', transition: 'background 0.2s' }}
                      >
                        <td style={{ fontWeight: 600, fontSize: 14, padding: '16px 20px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</td>
                        <td style={{ color: 'var(--text-secondary)', padding: '16px 20px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.keyword}</td>
                        <td style={{ textAlign: 'center', padding: '16px 20px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--accent)', background: 'rgba(72, 191, 255, 0.1)', padding: '4px 10px', borderRadius: 20, fontSize: 12 }}>
                            {fmtNum(p.product_count)}건
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', padding: '16px 20px' }}>
                          {p.platform_count > 0 ? (
                            <span style={{ color: '#10b981', background: 'rgba(16, 185, 129, 0.1)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                              {p.platform_count}개 플랫폼 완료
                            </span>
                          ) : (
                            <span style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)', padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                              수집 전
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '16px 20px', fontSize: 13 }}>
                          {p.last_collected ? p.last_collected.slice(2, 16) : p.created_at.slice(2, 16)}
                        </td>
                        <td style={{ textAlign: 'right', padding: '16px 20px' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '0px 8px', height: 28, fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, borderRadius: 8, border: '1px solid #fee2e2', color: '#ef4444' }}
                              onClick={(e) => deleteProject(e, p.id, p.name)}
                            >
                              <IconTrash /> 삭제
                            </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 페이지네이션 UI (고정형 플로팅) */}
              {totalPages > 1 && (
                <div className="sticky-pagination">
                  <button 
                    className="btn btn-secondary" 
                    disabled={currentPage === 1} 
                    onClick={() => setCurrentPage(p => p - 1)} 
                    style={{ padding: '4px 12px', height: 32, borderRadius: 16 }}
                  >
                    이전
                  </button>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', minWidth: 80, textAlign: 'center' }}>
                    {currentPage} / {totalPages}
                  </span>
                  <button 
                    className="btn btn-secondary" 
                    disabled={currentPage === totalPages} 
                    onClick={() => setCurrentPage(p => p + 1)} 
                    style={{ padding: '4px 12px', height: 32, borderRadius: 16 }}
                  >
                    다음
                  </button>
                </div>
              )}
            </>
          )}
        </div>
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
          message={`"${deleteProjectTarget.name}" 프로젝트를 정말로 삭제하시겠습니까? 관련 데이터가 모두 지워집니다.`}
          confirmText="프로젝트 삭제"
          onConfirm={executeDeleteProject}
          onCancel={() => setDeleteProjectTarget(null)}
        />
      )}

      <ToastContainer toasts={toasts} />
    </div>
  )
}
