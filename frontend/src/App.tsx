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
}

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
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}><path d="M12.22 2a1.49 1.49 0 0 0-.19 0 1.49 1.49 0 0 0-1.4 1.13l-.15.65a2.12 2.12 0 0 1-1.4 1.58 2.12 2.12 0 0 1-2.11-.47l-.54-.48a1.49 1.49 0 0 0-2.11.09 1.49 1.49 0 0 0 .1 2.11l.54.48a2.12 2.12 0 0 1 .47 2.11 2.12 2.12 0 0 1-1.58 1.4l-.65.15A1.49 1.49 0 0 0 2 10.78a1.49 1.49 0 0 0 0 .44 1.49 1.49 0 0 0 1.13 1.4l.65.15a2.12 2.12 0 0 1 1.58 1.4 2.12 2.12 0 0 1-.47 2.11l-.54.48a1.49 1.49 0 0 0-.09 2.11 1.49 1.49 0 0 0 2.11-.1l.54-.48a2.12 2.12 0 0 1 2.11-.47 2.12 2.12 0 0 1 1.4 1.58l.15.65a1.49 1.49 0 0 0 1.4 1.13 1.49 1.49 0 0 0 .44 0 1.49 1.49 0 0 0 1.4-1.13l.15-.65a2.12 2.12 0 0 1 1.4-1.58 2.12 2.12 0 0 1 2.11.47l.54.48a1.49 1.49 0 0 0 2.1-.1 1.49 1.49 0 0 0-.1-2.11l-.54-.48a2.12 2.12 0 0 1-.47-2.11 2.12 2.12 0 0 1 1.58-1.4l.65-.15A1.49 1.49 0 0 0 22 11.22a1.49 1.49 0 0 0 0-.44 1.49 1.49 0 0 0-1.13-1.4l-.65-.15a2.12 2.12 0 0 1-1.58-1.4 2.12 2.12 0 0 1 .47-2.11l.54-.48a1.49 1.49 0 0 0 .09-2.11 1.49 1.49 0 0 0-2.11.1l-.54.48a2.12 2.12 0 0 1-2.11.47 2.12 2.12 0 0 1-1.4-1.58l-.15-.65A1.49 1.49 0 0 0 12.22 2z"/><circle cx="12" cy="12" r="3"/></svg>
)


const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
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
            2. Network 탭에서 API 요청 하나 클릭<br/>
            3. Request Headers 내 'Authorization: Bearer ...' 값 복사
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
  const [loading, setLoading] = useState(true)
  
  // 통계
  const [stats, setStats] = useState<ProjectStats | null>(null)
  
  const [sortConfig, setSortConfig] = useState<{ key: keyof ProjectItemResult, direction: 'asc' | 'desc' } | null>(null)
  
  // 페이지네이션 상태
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 50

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
    if (!confirm('이 매물 데이터를 삭제하시겠습니까?')) return
    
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

  const requestSort = (key: keyof ProjectItemResult) => {
    let direction: 'asc' | 'desc' = 'asc'
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  // 필터링 및 정렬 적용 (useMemo로 최적화)
  const filteredProducts = useMemo(() => {
    return selectedPlatform === 'all' 
      ? products 
      : products.filter(p => p.platform === selectedPlatform)
  }, [products, selectedPlatform])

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

  const downloadExcel = () => {
    if (products.length === 0) return
    let csv = '플랫폼,상품명,가격,판매일,상태,사이즈,구성품\n'
    products.forEach(p => {
      const pName = (p.translated_name ?? p.product_name)?.replace(/,/g, '') || ''
      const price = p.price || 0
      const date = p.sale_date || ''
      const cond = p.user_condition || p.condition || ''
      const size = p.user_size || p.size || ''
      const comp = p.user_components || p.components || ''
      csv += `${p.platform},${pName},${price},${date},${cond},${size},${comp}\n`
    })

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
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

  // 차트 데이터 준비
  const doughnutData = {
    labels: stats?.platform_distribution.map(s => s.platform.toUpperCase()) || [],
    datasets: [{
      label: '매물 수',
      data: stats?.platform_distribution.map(s => s.count) || [],
      backgroundColor: [
        'rgba(108, 99, 255, 0.8)', // accent
        'rgba(72, 191, 255, 0.8)', // blue
        'rgba(45, 217, 138, 0.8)', // green
        'rgba(255, 209, 102, 0.8)', // yellow
        'rgba(255, 95, 109, 0.8)',  // red
      ],
      hoverOffset: 15,
      borderWidth: 0,
    }]
  }

  const barData = {
    labels: stats?.platform_distribution.map(s => s.platform.toUpperCase()) || [],
    datasets: [{
      label: '평균 가격 (원)',
      data: stats?.platform_distribution.map(s => s.avg_price) || [],
      backgroundColor: 'rgba(108, 99, 255, 0.5)',
      borderColor: '#6c63ff',
      borderWidth: 1,
      borderRadius: 8,
      borderSkipped: false as const,
    }]
  }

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
        <div style={{ display: 'flex', gap: '8px' }}>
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
              <div className="stats-grid">
                <div className="stat-card glass-card stagger-1">
                  <div className="stat-label">최근 7일 판매 수</div>
                  <div className="stat-value large gradient-text">{fmtNum(stats.sales_7d)}건</div>
                </div>
                <div className="stat-card glass-card stagger-2">
                  <div className="stat-label">최근 30일 판매 수</div>
                  <div className="stat-value large gradient-text">{fmtNum(stats.sales_30d)}건</div>
                </div>
                <div className="stat-card glass-card stagger-3">
                  <div className="stat-label">최근 90일 판매 수</div>
                  <div className="stat-value large gradient-text">{fmtNum(stats.sales_90d)}건</div>
                </div>
                <div className="stat-card glass-card stagger-4">
                  <div className="stat-label">전체 수집 매물</div>
                  <div className="stat-value large" style={{ color: 'var(--blue)' }}>{fmtNum(products.length)}건</div>
                </div>
              </div>

              <div className="dashboard-grid">
                <div className="card glass-card stagger-2">
                  <div className="chart-title">플랫폼별 매물 비중</div>
                  <div style={{ height: '280px', display: 'flex', justifyContent: 'center' }}>
                    <Doughnut 
                      data={doughnutData} 
                      options={{ 
                        maintainAspectRatio: false,
                        cutout: '75%',
                        plugins: { 
                          legend: { 
                            position: 'bottom', 
                            labels: { 
                              color: '#94a3b8',
                              padding: 20,
                              usePointStyle: true,
                              font: { size: 11, family: 'Inter' }
                            } 
                          } 
                        } 
                      }} 
                    />
                  </div>
                </div>
                <div className="card glass-card stagger-3">
                  <div className="chart-title">플랫폼별 평균 가격 비교</div>
                  <div style={{ height: '280px' }}>
                    <Bar 
                      data={barData} 
                      options={{ 
                        maintainAspectRatio: false,
                        indexAxis: 'y' as const,
                        plugins: { 
                          legend: { display: false },
                          tooltip: {
                            backgroundColor: 'rgba(15, 17, 26, 0.9)',
                            padding: 12,
                            titleFont: { size: 13 },
                            bodyFont: { size: 12 },
                            cornerRadius: 8,
                            displayColors: false
                          }
                        },
                        scales: { 
                          y: { 
                            ticks: { color: '#94a3b8', font: { size: 11 } }, 
                            grid: { display: false } 
                          },
                          x: { 
                            ticks: { 
                              color: '#94a3b8',
                              callback: (v) => v.toLocaleString() + '원'
                            },
                            grid: { color: 'rgba(148, 163, 184, 0.1)' }
                          }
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
                  <div className="stat-value large">{stats ? fmtNum(stats.sales_90d) : '-'}건</div>
                </div>
              </div>

              {/* 플랫폼 필터 */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                {['all', 'bunjang', 'joonggonara', 'kream', 'gugus', 'fruits'].map(plat => (
                  <button 
                    key={plat}
                    className={`btn ${selectedPlatform === plat ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedPlatform(plat)}
                    style={{ textTransform: 'capitalize' }}
                  >
                    {plat === 'all' ? '전체' : (plat === 'bunjang' ? '번개장터' : (plat === 'joonggonara' ? '중고나라' : plat.toUpperCase()))}
                  </button>
                ))}
              </div>

              {/* 통합 수집 바 섹션 */}
              <div style={{ marginBottom: 40, borderTop: '1px solid var(--border)', paddingTop: 24 }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 12, 
                  background: 'var(--bg-surface)', 
                  padding: '12px 20px', 
                  borderRadius: 16, 
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)'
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
                    <IconSettings /> KREAM 인증 관리
                  </button>
                </div>
              </div>

              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 100, cursor: 'pointer' }} onClick={() => requestSort('platform')}>플랫폼 <SortIcon k="platform" /></th>
                      <th style={{ width: 400, cursor: 'pointer' }} onClick={() => requestSort('product_name')}>상품 정보 <SortIcon k="product_name" /></th>
                      <th style={{ textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('price')}>가격 <SortIcon k="price" /></th>
                      <th style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('user_condition')}>상태 <SortIcon k="user_condition" /></th>
                      <th className="text-center" style={{ width: 80 }}>사이즈</th>
                      <th className="text-center" style={{ width: 160 }}>구성품</th>
                      <th style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('list_date' as keyof ProjectItemResult)}>등록일 <SortIcon k={'list_date' as keyof ProjectItemResult} /></th>
                      <th style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => requestSort('sale_date')}>체결일 <SortIcon k="sale_date" /></th>
                      <th style={{ width: 60, textAlign: 'right' }}>관리</th>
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
                        <td><PlatformBadge platform={p.platform} /></td>
                        <td>
                          <div className="product-cell">
                            {p.image_url ? <img src={p.image_url} alt={p.product_name || ''} className="product-image" referrerPolicy="no-referrer" /> : <div className="product-image" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555', fontSize: 10 }}>No Img</div>}
                            <div className="product-info">
                              <div className="product-name-kr" style={{ maxWidth: 460, display: 'flex', alignItems: 'center', gap: 4 }}>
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
                              <div className="product-name-en">{p.product_id}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(p.price)}</td>
                        <td onClick={e => e.stopPropagation()}><select className="edit-select" value={p.user_condition || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_condition', e.target.value)} style={{ width: '100%' }}><option value="">미정</option><option value="S">S급</option><option value="A">A급</option><option value="B">B급</option><option value="C">C급</option></select></td>
                        <td className="text-center" onClick={e => e.stopPropagation()}><input className="edit-input input-center" placeholder="사이즈" value={p.user_size || p.size || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_size', e.target.value)} style={{ width: 60 }} /></td>
                        <td className="text-center" onClick={e => e.stopPropagation()}><input className="edit-input input-center" placeholder="구성품" value={p.user_components || p.components || ''} onChange={e => handleUpdateSale(p.sale_id, 'user_components', e.target.value)} style={{ width: 140 }} /></td>
                        <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{p.list_date?.slice(2,10) ?? '-'}</div>
                        </td>
                        <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{p.sale_date?.slice(2,10) ?? '-'}</div>
                        </td>
                        <td style={{ textAlign: 'right' }}><button className="btn btn-secondary" style={{ padding: '0px 8px', height: 26, fontSize: 11, border: '1px solid var(--red)', color: 'var(--red)' }} onClick={(e) => handleDeleteSale(e, p.sale_id)}>삭제</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 페이지네이션 UI */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '24px', paddingBottom: '40px' }}>
                  <button className="btn btn-secondary" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} style={{ padding: '4px 12px' }}>이전</button>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>{currentPage} / {totalPages} 페이지</span>
                  <button className="btn btn-secondary" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} style={{ padding: '4px 12px' }}>다음</button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {showPreview && previewData && (
        <CollectionPreviewModal 
          data={previewData} 
          projectKeyword={project.keyword}
          onConfirm={handleCommit}
          onCancel={() => { setShowPreview(false); setPreviewData(null); }}
        />
      )}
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
  const [showTokenModal, setShowTokenModal] = useState(false)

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

  useEffect(() => { fetchProjects() }, [fetchProjects])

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

  const deleteProject = async (e: React.MouseEvent, id: number, name: string) => {
    e.stopPropagation()
    if (!confirm(`"${name}" 프로젝트를 삭제할까요?`)) return
    try {
      await apiFetch(`/api/projects/${id}`, { method: 'DELETE' })
      addToast('삭제 완료', 'success')
      setProjects(prev => prev.filter(p => p.id !== id))
    } catch (e: any) {
      addToast(e.message ?? '삭제 실패', 'error')
    }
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
          <div className="add-form">
            <input
              type="text"
              placeholder="상품명/키워드 (예: 샤넬 클래식 플랩)"
              value={newKeyword}
              onChange={e => setNewKeyword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createProject()}
              style={{ width: 260 }}
            />
            <button 
              className="btn btn-primary" 
              onClick={createProject} 
              disabled={submitting || !newKeyword.trim()}
            >
              프로젝트 생성
            </button>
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
          <div style={{ marginBottom: 24, fontSize: 20, fontWeight: 600 }}>내 리서치 프로젝트</div>
          {loading ? (
            <div className="spinner" style={{ margin: '40px auto' }} />
          ) : projects.length === 0 ? (
            <div style={{ textAlign: 'center', marginTop: 100, color: 'var(--text-muted)' }}>
              생성된 프로젝트가 없습니다. 우측 상단에서 상품명으로 시작해보세요.
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>프로젝트명</th>
                    <th>키워드</th>
                    <th style={{ textAlign: 'center' }}>총 매물 수</th>
                    <th style={{ textAlign: 'center' }}>수집 상태</th>
                    <th style={{ textAlign: 'center' }}>최근 수집 / 생성일</th>
                    <th style={{ textAlign: 'right', width: 80 }}>관리</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map(p => (
                    <tr 
                      key={p.id} 
                      className="clickable-row" 
                      onClick={() => setSelectedProject(p)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{p.keyword}</td>
                      <td style={{ textAlign: 'center', fontWeight: 'bold', color: 'var(--text-primary)' }}>
                        {fmtNum(p.product_count)}건
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {p.platform_count > 0 ? (
                          <span style={{ color: 'var(--accent)' }}>{p.platform_count}개 플랫폼 완료</span>
                        ) : (
                          <span style={{ color: 'var(--red)' }}>수집 전</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        {p.last_collected ? p.last_collected.slice(2, 16) : p.created_at.slice(2, 16)}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '0px 8px', height: 28, fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}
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

      <ToastContainer toasts={toasts} />
    </div>
  )
}
