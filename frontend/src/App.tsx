import { useState, useEffect, useCallback, useRef } from 'react'
import './index.css'

// ── 타입 ──────────────────────────────────────────────────────────────────────

interface ProductSummary {
  platform: string
  product_id: string
  name: string | null
  translated_name: string | null
  brand: string | null
  model_number: string | null
  last_sale_price: number | null
  lowest_ask: number | null
  highest_bid: number | null
  total_sales: number | null
  change_value: number | null
  change_percentage: number | null
  price_premium: number | null
  price_premium_pct: number | null
  wish_count: number | null
  sales_30d: number
  sales_7d: number
  sales_today: number
  avg_price_30d: number
  turnover_rate: number
  last_collected: string | null
  updated_at: string | null
}

interface SizeOption {
  size: string | null
  lowest_ask: number | null
  highest_bid: number | null
  lowest_95: number | null
  lowest_100: number | null
  lowest_normal: number | null
}

interface SaleRecord {
  sale_date: string
  size: string | null
  price: number
  fast_delivery: number
  url?: string
}

interface ProductDetail extends ProductSummary {
  category: string | null
  release_date: string | null
  original_price: number | null
  last_price_normal: number | null
  last_price_fast: number | null
  review_count: number | null
  size_options: SizeOption[]
  recent_sales: SaleRecord[]
}

// ── API ───────────────────────────────────────────────────────────────────────

const API = 'http://127.0.0.1:8000'

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? `HTTP ${res.status}`)
  }
  return res.json()
}

// ── 유틸 ─────────────────────────────────────────────────────────────────────

const fmt = (n: number | null | undefined) =>
  n != null ? n.toLocaleString('ko-KR') + '원' : '-'

const fmtNum = (n: number | null | undefined) =>
  n != null ? n.toLocaleString('ko-KR') : '-'

const fmtChange = (v: number | null, pct: number | null) => {
  if (v == null) return { text: '-', cls: 'change-zero' }
  const sign = v > 0 ? '+' : ''
  const text = `${sign}${v.toLocaleString('ko-KR')}원 (${sign}${pct?.toFixed(2) ?? '?'}%)`
  return { text, cls: v > 0 ? 'change-pos' : v < 0 ? 'change-neg' : 'change-zero' }
}

// ── Toast ─────────────────────────────────────────────────────────────────────

interface Toast { id: number; message: string; type: 'success' | 'error' | 'info' }

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>{t.message}</div>
      ))}
    </div>
  )
}

// ── 정렬 헤더 ─────────────────────────────────────────────────────────────────

type SortKey = 'translated_name' | 'last_sale_price' | 'lowest_ask' | 'highest_bid'
  | 'change_percentage' | 'total_sales' | 'sales_30d' | 'sales_7d'
  | 'sales_today' | 'avg_price_30d' | 'turnover_rate' | 'updated_at'

interface SortState { key: SortKey; dir: 'asc' | 'desc' }

function Th({
  label, sortKey, sort, onSort
}: {
  label: string
  sortKey: SortKey
  sort: SortState
  onSort: (k: SortKey) => void
}) {
  const active = sort.key === sortKey
  return (
    <th
      className={`sortable${active ? ' sort-active' : ''}`}
      onClick={() => onSort(sortKey)}
    >
      {label}
      <span className="sort-icon">
        {active ? (sort.dir === 'asc' ? '↑' : '↓') : '⇅'}
      </span>
    </th>
  )
}

// ── 상세 패널 ─────────────────────────────────────────────────────────────────

function DetailPanel({ platform, productId, onClose }: {
  platform: string
  productId: string
  onClose: () => void
}) {
  const [detail, setDetail] = useState<ProductDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiFetch<ProductDetail>(`/api/products/${platform}/${productId}`)
      .then(setDetail)
      .finally(() => setLoading(false))
  }, [platform, productId])

  return (
    <>
      <div className="detail-overlay" onClick={onClose} />
      <div className="detail-panel">
        <div className="detail-header">
          <div style={{ flex: 1 }}>
            <div className="detail-title">
              {detail?.translated_name ?? detail?.name ?? '로딩 중...'}
            </div>
            <div className="detail-brand">{detail?.brand} · {detail?.category}</div>
          </div>
          <button className="btn btn-ghost" onClick={onClose} style={{ padding: '0 10px', height: 32 }}>✕</button>
        </div>

        {loading && <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><div className="spinner" /></div>}

        {detail && (
          <>
            {/* 주요 지표 */}
            <div className="detail-section">
              <div className="detail-section-title">마켓 지표</div>
              <div className="kv-grid">
                <div className="kv">
                  <div className="kv-label">최근 거래가</div>
                  <div className="kv-value">{fmt(detail.last_sale_price)}</div>
                </div>
                <div className="kv">
                  <div className="kv-label">즉시구매가</div>
                  <div className="kv-value">{fmt(detail.lowest_ask)}</div>
                </div>
                <div className="kv">
                  <div className="kv-label">즉시판매가</div>
                  <div className="kv-value">{fmt(detail.highest_bid)}</div>
                </div>
                <div className="kv">
                  <div className="kv-label">발매가</div>
                  <div className="kv-value">{fmt(detail.original_price)}</div>
                </div>
                <div className="kv">
                  <div className="kv-label">프리미엄</div>
                  <div className="kv-value" style={{ color: 'var(--green)' }}>
                    {detail.price_premium_pct != null ? `+${detail.price_premium_pct.toFixed(1)}%` : '-'}
                  </div>
                </div>
                <div className="kv">
                  <div className="kv-label">누적 체결</div>
                  <div className="kv-value">{fmtNum(detail.total_sales)}건</div>
                </div>
              </div>
            </div>

            {/* 수집 통계 */}
            <div className="detail-section">
              <div className="detail-section-title">수집 통계</div>
              <div className="kv-grid">
                <div className="kv">
                  <div className="kv-label">30일 체결</div>
                  <div className="kv-value">{detail.sales_30d}건</div>
                </div>
                <div className="kv">
                  <div className="kv-label">7일 체결</div>
                  <div className="kv-value">{detail.sales_7d}건</div>
                </div>
                <div className="kv">
                  <div className="kv-label">오늘 체결</div>
                  <div className="kv-value">{detail.sales_today}건</div>
                </div>
                <div className="kv">
                  <div className="kv-label">30일 평균가</div>
                  <div className="kv-value">{fmt(detail.avg_price_30d)}</div>
                </div>
                <div className="kv">
                  <div className="kv-label">회전율</div>
                  <div className="kv-value" style={{ color: 'var(--accent)' }}>
                    {detail.turnover_rate.toFixed(2)}%
                  </div>
                </div>
                <div className="kv">
                  <div className="kv-label">마지막 수집</div>
                  <div className="kv-value" style={{ fontSize: 11 }}>
                    {detail.last_collected?.slice(0, 16) ?? '-'}
                  </div>
                </div>
              </div>
            </div>

            {/* 사이즈별 가격 */}
            {detail.size_options.length > 0 && (
              <div className="detail-section">
                <div className="detail-section-title">사이즈별 가격</div>
                <table className="size-table">
                  <thead>
                    <tr>
                      <th>사이즈</th>
                      <th>즉시구매</th>
                      <th>즉시판매</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.size_options
                      .filter(s => s.lowest_ask || s.highest_bid)
                      .map(s => (
                        <tr key={s.size}>
                          <td>{s.size}</td>
                          <td>{fmt(s.lowest_ask)}</td>
                          <td>{fmt(s.highest_bid)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* 최근 체결 */}
            {detail.recent_sales.length > 0 && (
              <div className="detail-section">
                <div className="detail-section-title">최근 체결 내역</div>
                <div className="sales-list">
                  {detail.recent_sales.map((s, i) => {
                    const content = (
                      <>
                        <span className="sales-date">{s.sale_date}</span>
                        <span className="sales-size">{s.size ?? '-'}</span>
                        <span className="sales-price">{fmt(s.price)}</span>
                        {platform === 'kream' && (
                          <span className={s.fast_delivery ? 'sales-fast' : 'sales-normal'}>
                            {s.fast_delivery ? '빠른' : '일반'}
                          </span>
                        )}
                      </>
                    );
                    return s.url ? (
                      <a key={i} href={s.url} target="_blank" rel="noreferrer" className="sales-item clickable" style={{textDecoration:'none', color:'inherit'}}>
                        {content}
                      </a>
                    ) : (
                      <div key={i} className="sales-item">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}

// ── 앱 ───────────────────────────────────────────────────────────────────────

const PLATFORMS = ['kream', 'bunjang', 'joonggonara', 'mustit', 'gugus', 'trenbe', 'balaan']

export default function App() {
  const [products, setProducts] = useState<ProductSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [collecting, setCollecting] = useState<string | null>(null)
  const [sort, setSort] = useState<SortState>({ key: 'updated_at', dir: 'desc' })
  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState('kream')
  const [inputId, setInputId] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [detail, setDetail] = useState<{ platform: string; id: string } | null>(null)
  const toastIdRef = useRef(0)

  const [maxPages, setMaxPages] = useState<number | ''>(3)

  // 토스트
  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = ++toastIdRef.current
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])

  // 목록 조회
  const fetchProducts = useCallback(async () => {
    try {
      const data = await apiFetch<ProductSummary[]>('/api/products')
      setProducts(data)
    } catch {
      addToast('서버 연결 실패. FastAPI가 실행 중인지 확인하세요.', 'error')
    } finally {
      setLoading(false)
    }
  }, [addToast])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  // 수집
  const collect = async () => {
    const id = inputId.trim()
    if (!id) return
    const key = `${platform}/${id}`
    setCollecting(key)
    try {
      const result = await apiFetch<{ product_name: string; sales_collected: number; message: string }>(
        `/api/products/${platform}/${id}/collect?max_pages=${maxPages}`,
        { method: 'POST' }
      )
      addToast(`✓ ${result.product_name} — ${result.message} (${result.sales_collected}건 신규)`, 'success')
      setInputId('')
      await fetchProducts()
    } catch (e: unknown) {
      addToast((e as Error).message ?? '수집 실패', 'error')
    } finally {
      setCollecting(null)
    }
  }

  // 재수집
  const recollect = async (p: ProductSummary) => {
    const key = `${p.platform}/${p.product_id}`
    setCollecting(key)
    try {
      // 재수집은 기본 3페이지로 빠른 업데이트 수행
      const result = await apiFetch<{ product_name: string; sales_collected: number; message: string }>(
        `/api/products/${p.platform}/${p.product_id}/collect?max_pages=3`,
        { method: 'POST' }
      )
      addToast(`↻ ${result.product_name} 재수집 완료 (${result.sales_collected}건 신규)`, 'success')
      await fetchProducts()
    } catch (e: unknown) {
      addToast((e as Error).message ?? '재수집 실패', 'error')
    } finally {
      setCollecting(null)
    }
  }

  // 삭제
  const remove = async (p: ProductSummary) => {
    if (!confirm(`"${p.translated_name ?? p.name}"을(를) 삭제할까요?`)) return
    try {
      await apiFetch(`/api/products/${p.platform}/${p.product_id}`, { method: 'DELETE' })
      addToast('삭제 완료', 'success')
      setProducts(prev => prev.filter(x => !(x.platform === p.platform && x.product_id === p.product_id)))
    } catch (e: unknown) {
      addToast((e as Error).message ?? '삭제 실패', 'error')
    }
  }

  // 모델코드 복사
  const copyModel = async (code: string) => {
    await navigator.clipboard.writeText(code)
    addToast(`모델코드 "${code}" 복사됨`, 'info')
  }

  // 정렬 토글
  const toggleSort = (key: SortKey) => {
    setSort(prev =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' }
    )
  }

  // 필터 + 정렬된 목록
  const displayed = products
    .filter(p => {
      const q = search.toLowerCase()
      return !q ||
        p.translated_name?.toLowerCase().includes(q) ||
        p.name?.toLowerCase().includes(q) ||
        p.brand?.toLowerCase().includes(q) ||
        p.model_number?.toLowerCase().includes(q) ||
        p.product_id.includes(q)
    })
    .sort((a, b) => {
      const av = a[sort.key] ?? (sort.dir === 'asc' ? Infinity : -Infinity)
      const bv = b[sort.key] ?? (sort.dir === 'asc' ? Infinity : -Infinity)
      if (typeof av === 'string' && typeof bv === 'string')
        return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      return sort.dir === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number)
    })

  // 헤더 집계
  const totalProducts = products.length
  const totalSales30 = products.reduce((s, p) => s + p.sales_30d, 0)
  const avgTurnover = products.length
    ? (products.reduce((s, p) => s + p.turnover_rate, 0) / products.length).toFixed(2)
    : '0'
  const totalToday = products.reduce((s, p) => s + p.sales_today, 0)
  
  // Placeholder 동적 변경 로직
  const getPlaceholder = () => {
    if (platform === 'kream') return '상품 ID (예: 83900)'
    if (platform === 'bunjang') return '검색어/모델코드 (예: 시카고)'
    if (platform === 'joonggonara') return '검색어/모델코드 (예: 닌텐도)'
    return '검색어 또는 ID 입력'
  }

  return (
    <div className="app">
      {/* 헤더 */}
      <header className="header">
        <div>
          <div className="header-logo">ResaleTracker</div>
          <div className="header-subtitle">리세일 플랫폼 회전율 분석</div>
        </div>
        <div className="header-spacer" />

        {/* 상품 추가 폼 */}
        <div className="add-form">
          <select value={platform} onChange={e => setPlatform(e.target.value)}>
            {PLATFORMS.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder={getPlaceholder()}
            value={inputId}
            onChange={e => setInputId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && collect()}
            style={{ minWidth: '220px' }}
          />
          {(platform === 'bunjang' || platform === 'joonggonara') && (
            <input
              type="number"
              className="input-number"
              min="1"
              max="50"
              value={maxPages}
              onChange={e => {
                const val = e.target.value
                if (val === '') setMaxPages('')
                else setMaxPages(Math.max(1, Math.min(50, Number(val))))
              }}
              title="탐색 페이지 수"
            />
          )}
          <button
            className="btn btn-primary"
            onClick={collect}
            disabled={!inputId.trim() || collecting !== null}
          >
            {collecting && collecting === `${platform}/${inputId.trim()}`
              ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 1.5 }} /> 수집 중</>
              : '+ 수집'}
          </button>
          <button className="btn btn-ghost" onClick={fetchProducts}>↻</button>
        </div>
      </header>

      <div className="content">
        {/* 통계 카드 */}
        <div className="stats-bar">
          <div className="stat-card">
            <div className="stat-label">추적 상품</div>
            <div className="stat-value">{totalProducts}개</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">30일 총 체결</div>
            <div className="stat-value">{totalSales30.toLocaleString()}건</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">평균 회전율</div>
            <div className="stat-value">{avgTurnover}%</div>
            <div className="stat-sub">30일 체결 / 누적 체결</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">오늘 체결</div>
            <div className="stat-value">{totalToday.toLocaleString()}건</div>
          </div>
        </div>

        {/* 필터 */}
        <div className="filter-bar">
          <input
            type="text"
            placeholder="🔍  상품명, 브랜드, 모델코드 검색"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <span className="filter-count">{displayed.length} / {products.length}개</span>
        </div>

        {/* 테이블 */}
        <div className="table-wrap">
          {loading ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : products.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📦</div>
              <div className="empty-title">수집된 상품이 없습니다</div>
              <div className="empty-desc">
                상단에서 플랫폼과 상품 ID를 입력해 첫 번째 상품을 추가해보세요.<br />
                예) KREAM · 83900 (Jordan 1 Chicago)
              </div>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <Th label="상품명" sortKey="translated_name" sort={sort} onSort={toggleSort} />
                  <Th label="최근 거래가" sortKey="last_sale_price" sort={sort} onSort={toggleSort} />
                  <Th label="즉시구매" sortKey="lowest_ask" sort={sort} onSort={toggleSort} />
                  <Th label="즉시판매" sortKey="highest_bid" sort={sort} onSort={toggleSort} />
                  <Th label="변동" sortKey="change_percentage" sort={sort} onSort={toggleSort} />
                  <Th label="30일 체결" sortKey="sales_30d" sort={sort} onSort={toggleSort} />
                  <Th label="7일 체결" sortKey="sales_7d" sort={sort} onSort={toggleSort} />
                  <Th label="오늘" sortKey="sales_today" sort={sort} onSort={toggleSort} />
                  <Th label="30일 평균가" sortKey="avg_price_30d" sort={sort} onSort={toggleSort} />
                  <Th label="회전율" sortKey="turnover_rate" sort={sort} onSort={toggleSort} />
                  <th>액션</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map(p => {
                  const change = fmtChange(p.change_value, p.change_percentage)
                  const isCollecting = collecting === `${p.platform}/${p.product_id}`
                  return (
                    <tr key={`${p.platform}-${p.product_id}`} onClick={() => setDetail({ platform: p.platform, id: p.product_id })} style={{ cursor: 'pointer' }}>
                      <td>
                        <div className="product-name">{p.translated_name ?? p.name}</div>
                        <div className="product-model">{p.model_number || p.product_id}</div>
                      </td>
                      <td style={{ textAlign: 'center' }} className="num-primary">{fmt(p.last_sale_price)}</td>
                      <td style={{ textAlign: 'center' }} className="num-secondary">{fmt(p.lowest_ask)}</td>
                      <td style={{ textAlign: 'center' }} className="num-secondary">{fmt(p.highest_bid)}</td>
                      <td style={{ textAlign: 'center' }} className={change.cls}>{change.text}</td>
                      <td style={{ textAlign: 'center' }} className="num-primary">
                        {p.sales_30d.toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'center' }} className="num-secondary">
                        {p.sales_7d.toLocaleString()}건
                      </td>
                      <td style={{ textAlign: 'center' }} className={p.sales_today > 0 ? 'change-pos' : 'change-zero'}>
                        {p.sales_today.toLocaleString()}건
                      </td>
                      <td style={{ textAlign: 'center' }} className="num-primary">{p.avg_price_30d ? Math.round(p.avg_price_30d).toLocaleString() : '-'}</td>
                      <td className="turnover-cell" style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <span className="num-primary">{p.turnover_rate}%</span>
                          <div className="turnover-bar-wrap">
                            <div className="turnover-bar" style={{ width: `${Math.min(100, Math.max(0, p.turnover_rate))}%` }} />
                          </div>
                        </div>
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="btn btn-ghost"
                            style={{ height: 28, padding: '0 8px', fontSize: 12 }}
                            disabled={isCollecting}
                            onClick={() => recollect(p)}
                            title="재수집"
                          >
                            {isCollecting ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 1.5 }} /> : '↻'}
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ height: 28, padding: '0 8px', fontSize: 12 }}
                            onClick={() => remove(p)}
                            title="삭제"
                          >✕</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 상세 패널 */}
      {detail && (
        <DetailPanel
          platform={detail.platform}
          productId={detail.id}
          onClose={() => setDetail(null)}
        />
      )}

      {/* 토스트 */}
      <ToastContainer toasts={toasts} />
    </div>
  )
}
