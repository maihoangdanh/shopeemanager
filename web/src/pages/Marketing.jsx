import { useApi, Card, KPI, Tag, ChartBox, Loading, fmtVND, fmtNum, fmtPct, TOOLTIP } from '../components/ui';

const TYPE_LABEL = { SEARCH_ADS: ['Đấu thầu từ khóa', 'brand'], DISCOVERY_ADS: ['Quảng cáo khám phá', 'info'], VOUCHER: ['Voucher', 'ok'], BUNDLE: ['Mua kèm deal', 'low'] };
const STATUS_LABEL = { ONGOING: ['Đang chạy', 'ok'], PAUSED: ['Tạm dừng', 'low'], ENDED: ['Đã kết thúc', 'muted'], SCHEDULED: ['Đã lên lịch', 'info'] };

export default function Marketing() {
  const { data, loading } = useApi('/marketing', []);
  if (loading || !data) return <Loading />;
  const rows = data.rows;
  const active = rows.filter((c) => c.status === 'ONGOING');
  const spend = rows.reduce((a, b) => a + b.spend, 0);
  const gmv = rows.reduce((a, b) => a + b.gmv, 0);
  const clicks = rows.reduce((a, b) => a + b.clicks, 0);
  const impressions = rows.reduce((a, b) => a + b.impressions, 0);
  const withGmv = rows.filter((c) => c.spend > 0);

  return (
    <>
      <div className="page-head"><h1>Kênh Marketing</h1><p>Shopee Ads, voucher và chương trình khuyến mãi</p></div>

      <div className="kpi-grid">
        <KPI hero label="ROAS tổng" value={spend ? (gmv / spend).toFixed(1).replace('.', ',') + 'x' : '—'} sub={`GMV ${fmtVND(gmv)} / Chi ${fmtVND(spend)}`} />
        <KPI label="Chiến dịch đang chạy" value={active.length} sub={`${rows.length} chiến dịch tổng`} />
        <KPI label="Tổng chi tiêu" value={fmtVND(spend)} sub="Tất cả chiến dịch" />
        <KPI label="CTR quảng cáo" value={impressions ? fmtPct(clicks / impressions, 2) : '—'} sub={`${fmtNum(clicks)} lượt nhấp`} />
        <KPI label="Đơn từ marketing" value={fmtNum(rows.reduce((a, b) => a + b.orders, 0))} />
      </div>

      <div className="grid g-two">
        <Card title="Chi tiêu vs GMV theo chiến dịch" sub="Chiến dịch đã phát sinh chi phí">
          <ChartBox height={250} config={{
            type: 'bar',
            data: {
              labels: withGmv.map((c) => c.name.length > 26 ? c.name.slice(0, 26) + '…' : c.name),
              datasets: [
                { label: 'Chi tiêu', data: withGmv.map((c) => c.spend), backgroundColor: '#131C26', borderRadius: 5, barThickness: 14 },
                { label: 'GMV', data: withGmv.map((c) => c.gmv), backgroundColor: '#EE4D2D', borderRadius: 5, barThickness: 14 },
              ],
            },
            options: {
              indexAxis: 'y', responsive: true, maintainAspectRatio: false,
              plugins: { legend: { position: 'top', labels: { boxWidth: 10, boxHeight: 10 } }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' ' + c.dataset.label + ': ' + fmtVND(c.raw) } } },
              scales: { x: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => fmtVND(v) } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } },
            },
          }} />
        </Card>
        <Card title="ROAS theo chiến dịch" sub="GMV / chi tiêu — cao hơn là tốt hơn">
          {withGmv.map((c) => {
            const roas = c.gmv / c.spend;
            return (
              <div className="r-row" key={c.id} style={{ marginBottom: 10 }}>
                <span style={{ width: 150, fontSize: 12 }}>{c.name.slice(0, 24)}…</span>
                <div className="r-track"><div className="r-fill" style={{ width: Math.min(100, roas * 4.5) + '%' }} /></div>
                <div className="r-pct" style={{ width: 46 }}>{roas.toFixed(1).replace('.', ',')}x</div>
              </div>
            );
          })}
          <div style={{ marginTop: 12, padding: '10px 13px', background: 'var(--brand-soft)', borderRadius: 10, fontSize: 12.5, color: 'var(--brand-deep)' }}>
            <b>Gợi ý:</b> chiến dịch ROAS dưới 8x với ngành mỹ phẩm nên xem lại từ khóa hoặc giá thầu.
          </div>
        </Card>
      </div>

      <Card title="Tất cả chiến dịch">
        <table>
          <thead><tr><th>Chiến dịch</th><th>Loại</th><th>Trạng thái</th><th className="num">Ngân sách</th><th className="num">Đã chi</th><th className="num">Hiển thị</th><th className="num">Nhấp</th><th className="num">Đơn</th><th className="num">GMV</th><th className="num">ROAS</th></tr></thead>
          <tbody>
            {rows.map((c) => {
              const [tl, tk] = TYPE_LABEL[c.type] || [c.type, 'muted'];
              const [sl, sk] = STATUS_LABEL[c.status] || [c.status, 'muted'];
              return (
                <tr key={c.id}>
                  <td><b style={{ fontSize: 13 }}>{c.name}</b></td>
                  <td><Tag kind={tk}>{tl}</Tag></td>
                  <td><Tag kind={sk}>{sl}</Tag></td>
                  <td className="num">{fmtVND(c.budget)}</td>
                  <td className="num">{fmtVND(c.spend)}</td>
                  <td className="num">{c.impressions ? fmtNum(c.impressions) : '—'}</td>
                  <td className="num">{c.clicks ? fmtNum(c.clicks) : '—'}</td>
                  <td className="num">{fmtNum(c.orders)}</td>
                  <td className="num"><b>{fmtVND(c.gmv)}</b></td>
                  <td className="num">{c.spend ? (c.gmv / c.spend).toFixed(1).replace('.', ',') + 'x' : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
