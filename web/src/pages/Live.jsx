import { useApi, Card, KPI, ChartBox, Loading, Empty, fmtVND, fmtNum, fmtDate, fmtPct, TOOLTIP } from '../components/ui';

export default function Live() {
  const { data, loading } = useApi('/live', []);
  if (loading || !data) return <Loading />;
  const rows = data.rows;
  if (!rows.length) return <Empty>Chưa có phiên live nào.</Empty>;

  const totGMV = rows.reduce((a, b) => a + b.gmv, 0);
  const totViewers = rows.reduce((a, b) => a + b.viewers, 0);
  const totOrders = rows.reduce((a, b) => a + b.orders, 0);
  const sorted = [...rows].sort((a, b) => a.start_time - b.start_time);

  return (
    <>
      <div className="page-head"><h1>Shopee Live</h1><p>Hiệu suất các phiên livestream 30 ngày gần nhất</p></div>

      <div className="kpi-grid">
        <KPI hero label="GMV từ Live" value={fmtVND(totGMV)} sub={`${rows.length} phiên live`} />
        <KPI label="Tổng lượt xem" value={fmtNum(totViewers)} sub={`TB ${fmtNum(Math.round(totViewers / rows.length))}/phiên`} />
        <KPI label="Đơn từ Live" value={fmtNum(totOrders)} sub={`Tỷ lệ chốt ${fmtPct(totOrders / totViewers, 2)}`} />
        <KPI label="GMV / phiên" value={fmtVND(Math.round(totGMV / rows.length))} />
        <KPI label="Giá trị / đơn Live" value={fmtVND(Math.round(totGMV / totOrders))} />
      </div>

      <div className="grid g-two">
        <Card title="GMV theo phiên" sub="Thứ tự thời gian">
          <ChartBox height={250} config={{
            type: 'bar',
            data: {
              labels: sorted.map((l) => new Date(l.start_time * 1000).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })),
              datasets: [
                { type: 'bar', label: 'GMV', data: sorted.map((l) => l.gmv), backgroundColor: '#EE4D2D', borderRadius: 6, barThickness: 22, yAxisID: 'y' },
                { type: 'line', label: 'Lượt xem', data: sorted.map((l) => l.viewers), borderColor: '#131C26', borderWidth: 1.8, borderDash: [5, 4], tension: .35, pointRadius: 3, yAxisID: 'y1' },
              ],
            },
            options: {
              responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
              plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => c.datasetIndex === 0 ? ' GMV: ' + fmtVND(c.raw) : ' Lượt xem: ' + fmtNum(c.raw) } } },
              scales: { x: { grid: { display: false } }, y: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => fmtVND(v) } }, y1: { position: 'right', grid: { display: false }, border: { display: false } } },
            },
          }} />
        </Card>
        <Card title="Phiên hiệu quả nhất" sub="Theo GMV">
          {[...rows].sort((a, b) => b.gmv - a.gmv).slice(0, 4).map((l, i) => (
            <div className="feed-item" key={l.id}>
              <div className="feed-ico" style={{ background: i === 0 ? 'var(--brand-soft)' : '#EDF0F3' }}>{i === 0 ? '🏆' : '📺'}</div>
              <div><b>{l.title}</b><small>{fmtNum(l.viewers)} xem · {fmtNum(l.orders)} đơn · {l.duration_min} phút</small></div>
              <div className="feed-amt">{fmtVND(l.gmv)}</div>
            </div>
          ))}
        </Card>
      </div>

      <Card title="Tất cả phiên live">
        <table>
          <thead><tr><th>Phiên live</th><th>Bắt đầu</th><th className="num">Thời lượng</th><th className="num">Lượt xem</th><th className="num">CCU đỉnh</th><th className="num">Bình luận</th><th className="num">Đơn</th><th className="num">GMV</th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td><b style={{ fontSize: 13 }}>{l.title}</b></td>
                <td style={{ color: 'var(--ink-3)', fontSize: 12 }}>{fmtDate(l.start_time)}</td>
                <td className="num">{l.duration_min}p</td>
                <td className="num">{fmtNum(l.viewers)}</td>
                <td className="num">{fmtNum(l.peak_ccu)}</td>
                <td className="num">{fmtNum(l.comments)}</td>
                <td className="num">{fmtNum(l.orders)}</td>
                <td className="num"><b>{fmtVND(l.gmv)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
