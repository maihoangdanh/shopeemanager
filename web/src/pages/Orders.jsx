import { useState } from 'react';
import { useApi, api, Card, StatusTag, Loading, Empty, fmtFull, fmtNum, fmtDate, ORDER_STATUS } from '../components/ui';

const TABS = ['', 'UNPAID', 'READY_TO_SHIP', 'PROCESSED', 'SHIPPED', 'COMPLETED', 'CANCELLED', 'TO_RETURN'];

export default function Orders() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [qInput, setQInput] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const { data, loading } = useApi(`/orders?status=${status}&q=${encodeURIComponent(q)}&page=${page}`, [status, q, page]);

  const openDetail = async (sn) => setDetail(await api('/orders/' + sn));

  return (
    <>
      <div className="page-head"><h1>Đơn hàng</h1><p>Quản lý toàn bộ đơn từ database — bấm vào đơn để xem chi tiết</p></div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={status === t ? 'active' : ''} onClick={() => { setStatus(t); setPage(1); }}>
            {t === '' ? 'Tất cả' : ORDER_STATUS[t][0]}
            {data && <span className="n">{t === '' ? Object.values(data.counts).reduce((a, b) => a + b, 0) : data.counts[t] || 0}</span>}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <span>🔍</span>
          <input placeholder="Tìm mã đơn hoặc người mua…" value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (setQ(qInput), setPage(1))} />
        </div>
        <button className="btn ghost sm" onClick={() => { setQ(qInput); setPage(1); }}>Tìm kiếm</button>
        {q && <button className="btn ghost sm" onClick={() => { setQ(''); setQInput(''); setPage(1); }}>Xóa lọc</button>}
      </div>

      <Card>
        {loading ? <Loading /> : !data?.rows.length ? <Empty>Không có đơn nào khớp bộ lọc.</Empty> : (
          <>
            <table>
              <thead><tr><th>Mã đơn</th><th>Người mua</th><th>Trạng thái</th><th className="num">SL</th><th className="num">Tổng tiền</th><th>Thanh toán</th><th>Vận chuyển</th><th>Thời gian</th></tr></thead>
              <tbody>
                {data.rows.map((o) => (
                  <tr key={o.order_sn} className="clickable" onClick={() => openDetail(o.order_sn)}>
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{o.order_sn}</td>
                    <td>{o.buyer_username}</td>
                    <td><StatusTag status={o.status} /></td>
                    <td className="num">{o.item_count}</td>
                    <td className="num"><b>{fmtFull(o.total_amount)}</b></td>
                    <td>{o.payment_method}</td>
                    <td>{o.shipping_carrier}</td>
                    <td style={{ color: 'var(--ink-3)', fontSize: 12 }}>{fmtDate(o.create_time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pagi">
              <span>{fmtNum(data.total)} đơn · trang {data.page}/{data.pages}</span>
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Trước</button>
              <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Sau ›</button>
            </div>
          </>
        )}
      </Card>

      {detail && (
        <>
          <div className="drawer-backdrop" onClick={() => setDetail(null)} />
          <div className="drawer">
            <button className="close" onClick={() => setDetail(null)}>✕</button>
            <h2>Đơn {detail.order_sn}</h2>
            <p style={{ marginBottom: 14 }}><StatusTag status={detail.status} /></p>
            <div className="kv"><span>Người mua</span><b>{detail.buyer_username}</b></div>
            <div className="kv"><span>Thanh toán</span><b>{detail.payment_method}</b></div>
            <div className="kv"><span>Vận chuyển</span><b>{detail.shipping_carrier}</b></div>
            <div className="kv"><span>Đặt lúc</span><b>{fmtDate(detail.create_time)}</b></div>
            <div className="kv"><span>Cập nhật</span><b>{fmtDate(detail.update_time)}</b></div>
            <h3 style={{ margin: '18px 0 8px', fontSize: 14 }}>Sản phẩm ({detail.items.length})</h3>
            {detail.items.map((it) => (
              <div className="kv" key={it.id}>
                <span style={{ maxWidth: 260, color: 'var(--ink)' }}>{it.item_name} ×{it.qty}</span>
                <b>{fmtFull(it.price * it.qty)}</b>
              </div>
            ))}
            <div className="kv" style={{ borderBottom: 'none', marginTop: 6 }}>
              <span style={{ fontWeight: 700, color: 'var(--ink)' }}>Tổng cộng</span>
              <b style={{ color: 'var(--brand)', fontSize: 15 }}>{fmtFull(detail.total_amount)}</b>
            </div>
          </div>
        </>
      )}
    </>
  );
}
