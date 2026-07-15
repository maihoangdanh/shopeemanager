import { useState } from 'react';
import { useApi, Card, KPI, Tag, ChartBox, Loading, fmtVND, fmtFull, fmtNum, fmtDate, fmtPct, delta, TOOLTIP, ORDER_STATUS } from '../components/ui';

export default function Overview({ onNavigate }) {
  const [days, setDays] = useState(30);
  const { data, loading } = useApi(`/overview?days=${days}`, [days]);
  if (loading || !data) return <Loading />;

  const { series, totals, statusCounts, topProducts, latestOrders, hourly, rating, todo } = data;
  const aov = totals.orders ? Math.round(totals.revenue / totals.orders) : 0;
  const conv = totals.visits ? totals.orders / totals.visits : 0;
  const cancelled = statusCounts.filter((s) => ['CANCELLED', 'TO_RETURN'].includes(s.status)).reduce((a, b) => a + b.n, 0);
  const allN = statusCounts.reduce((a, b) => a + b.n, 0) || 1;
  const ratingTotal = rating.reduce((a, b) => a + b.n, 0) || 1;
  const ratingAvg = rating.reduce((a, b) => a + b.rating * b.n, 0) / ratingTotal;

  const hourMap = Array(12).fill(0);
  hourly.forEach((h) => (hourMap[Math.floor(h.h / 2)] += h.rev));
  const hourTotal = hourMap.reduce((a, b) => a + b, 0) || 1;
  const hourPct = hourMap.map((v) => Math.round((v / hourTotal) * 100));

  return (
    <>
      <div className="page-head" style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1 }}>
          <h1>Tổng quan hoạt động</h1>
          <p>Dữ liệu từ database nội bộ · đồng bộ Shopee API mỗi 30 phút</p>
        </div>
        <div className="range" style={{ margin: 0 }}>
          {[7, 30, 90].map((d) => (
            <button key={d} className={days === d ? 'active' : ''} onClick={() => setDays(d)}>{d} ngày</button>
          ))}
        </div>
      </div>

      <div className="todo-strip">
        <button className="todo alert" onClick={() => onNavigate('orders')}><b>{todo.unpaid}</b><span>Chờ thanh toán</span></button>
        <button className="todo alert" onClick={() => onNavigate('orders')}><b>{todo.readyToShip}</b><span>Chờ lấy hàng</span></button>
        <button className="todo" onClick={() => onNavigate('orders')}><b>{todo.returns}</b><span>Hoàn / hủy 7 ngày</span></button>
        <button className="todo" onClick={() => onNavigate('products')}><b>{todo.lowStock}</b><span>Sản phẩm sắp hết</span></button>
        <button className="todo" onClick={() => onNavigate('ratings')}><b>{todo.unrepliedReviews}</b><span>Đánh giá xấu chưa trả lời</span></button>
      </div>

      <div className="kpi-grid">
        <KPI hero label="Tổng doanh thu" value={fmtVND(totals.revenue)} d={delta(totals.revenue, totals.prevRevenue)} sub={`Kỳ trước: ${fmtVND(totals.prevRevenue)}`} />
        <KPI label="Đơn hàng" value={fmtNum(totals.orders)} d={delta(totals.orders, totals.prevOrders)} sub={`${fmtNum(totals.buyers)} khách mua`} />
        <KPI label="Lượt truy cập" value={fmtNum(totals.visits)} d={delta(totals.visits, totals.prevVisits)} sub="Từ daily stats" />
        <KPI label="Tỷ lệ chuyển đổi" value={fmtPct(conv)} sub="Đơn / lượt truy cập" />
        <KPI label="Giá trị TB / đơn" value={fmtVND(aov)} sub={`${fmtFull(aov)}`} />
      </div>

      <div className="grid g-main">
        <Card title="Doanh thu & đơn hàng" sub={`${days} ngày gần nhất`}
          right={<div className="legend"><span><i style={{ background: '#EE4D2D' }} />Doanh thu</span><span><i style={{ background: '#131C26' }} />Đơn hàng</span></div>}>
          <ChartBox height={265} config={{
            type: 'line',
            data: {
              labels: series.map((s) => s.date.slice(5).split('-').reverse().join('/')),
              datasets: [
                { label: 'Doanh thu', data: series.map((s) => s.revenue), borderColor: '#EE4D2D', backgroundColor: 'rgba(238,77,45,.15)', fill: true, tension: .38, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5, yAxisID: 'y' },
                { label: 'Đơn hàng', data: series.map((s) => s.orders), borderColor: '#131C26', borderDash: [5, 4], tension: .38, borderWidth: 1.8, pointRadius: 0, yAxisID: 'y1' },
              ],
            },
            options: {
              responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
              plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => c.datasetIndex === 0 ? ' Doanh thu: ' + fmtFull(c.raw) : ' Đơn hàng: ' + fmtNum(c.raw) } } },
              scales: {
                x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } },
                y: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => fmtVND(v) } },
                y1: { position: 'right', border: { display: false }, grid: { display: false } },
              },
            },
          }} />
        </Card>
        <Card title="Đơn hàng mới nhất" right={<span className="live-dot">Từ database</span>}>
          <div className="feed">
            {latestOrders.map((o) => (
              <div className="feed-item" key={o.order_sn}>
                <div className="feed-ico">🛒</div>
                <div><b>{o.buyer_username}</b><small>{o.first_item?.slice(0, 34)}… · {fmtDate(o.create_time)}</small></div>
                <div className="feed-amt">{fmtFull(o.total_amount)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid g-three">
        <Card title="Trạng thái đơn" sub={`${fmtNum(allN)} đơn kỳ này`}>
          <ChartBox height={210} config={{
            type: 'doughnut',
            data: {
              labels: statusCounts.map((s) => ORDER_STATUS[s.status]?.[0] || s.status),
              datasets: [{ data: statusCounts.map((s) => s.n), backgroundColor: ['#0E8A6B', '#EE4D2D', '#F5A623', '#8B97A3', '#2563AE', '#D63031', '#B8860B'], borderWidth: 3, borderColor: '#fff', hoverOffset: 6 }],
            },
            options: { responsive: true, maintainAspectRatio: false, cutout: '64%', plugins: { legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, padding: 8, font: { size: 11 } } }, tooltip: TOOLTIP } },
          }} />
        </Card>
        <Card title="Khung giờ vàng" sub="% doanh thu theo khung 2 giờ">
          <ChartBox height={210} config={{
            type: 'bar',
            data: { labels: ['0h', '2h', '4h', '6h', '8h', '10h', '12h', '14h', '16h', '18h', '20h', '22h'], datasets: [{ data: hourPct, backgroundColor: hourPct.map((v) => v >= Math.max(...hourPct) * 0.85 ? '#EE4D2D' : '#FBD9CD'), borderRadius: 5, barThickness: 13 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' ' + c.raw + '% doanh thu' } } }, scales: { x: { grid: { display: false } }, y: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => v + '%' } } } },
          }} />
        </Card>
        <Card title="Đánh giá shop" sub={`${fmtNum(ratingTotal)} đánh giá`}>
          <div className="rating-big"><b>{ratingAvg.toFixed(1).replace('.', ',')}</b><span>★★★★★</span></div>
          {[5, 4, 3, 2, 1].map((star) => {
            const n = rating.find((r) => r.rating === star)?.n || 0;
            const pct = Math.round((n / ratingTotal) * 100);
            return (
              <div className="r-row" key={star}>
                <span>{star}★</span>
                <div className="r-track"><div className="r-fill" style={{ width: pct + '%' }} /></div>
                <div className="r-pct">{pct}%</div>
              </div>
            );
          })}
        </Card>
      </div>

      <Card title="Top sản phẩm bán chạy" sub="Theo doanh thu kỳ này">
        <table>
          <thead><tr><th>Sản phẩm</th><th className="num">Đã bán</th><th className="num">Doanh thu</th><th>Tồn kho</th></tr></thead>
          <tbody>
            {topProducts.map((p, i) => {
              const st = p.stock === 0 ? ['out', 'Hết hàng'] : p.stock <= 15 ? ['low', 'Thấp'] : ['ok', 'Còn hàng'];
              return (
                <tr key={i}>
                  <td><div className="prod"><div className="prod-thumb">🧴</div><div><b>{p.name}</b><small>{p.sku || '—'}</small></div></div></td>
                  <td className="num">{fmtNum(p.sold)}</td>
                  <td className="num"><b>{fmtVND(p.revenue)}</b></td>
                  <td><Tag kind={st[0]}>{st[1]} · {p.stock ?? 0}</Tag></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
