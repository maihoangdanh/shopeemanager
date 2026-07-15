import { useState } from 'react';
import { useApi, Card, KPI, ChartBox, Loading, fmtVND, fmtNum, fmtPct, TOOLTIP } from '../components/ui';

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, loading } = useApi(`/analytics?days=${days}`, [days]);
  if (loading || !data) return <Loading />;

  const { series, byCategory, byPayment, byCarrier, funnel, cancelRate } = data;
  const aovSeries = series.map((s) => (s.orders ? Math.round(s.revenue / s.orders) : 0));
  const conv = funnel.visits ? funnel.orders / funnel.visits : 0;
  const buyerConv = funnel.visits ? funnel.buyers / funnel.visits : 0;

  return (
    <>
      <div className="page-head" style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1 }}><h1>Phân tích bán hàng</h1><p>Hành vi mua và cơ cấu doanh thu {days} ngày</p></div>
        <div className="range" style={{ margin: 0 }}>
          {[7, 30, 90].map((d) => <button key={d} className={days === d ? 'active' : ''} onClick={() => setDays(d)}>{d} ngày</button>)}
        </div>
      </div>

      <div className="kpi-grid">
        <KPI hero label="Tỷ lệ chuyển đổi" value={fmtPct(conv)} sub={`${fmtNum(funnel.orders)} đơn / ${fmtNum(funnel.visits)} lượt xem`} />
        <KPI label="Khách mua" value={fmtNum(funnel.buyers)} sub={fmtPct(buyerConv) + ' lượt xem thành khách'} />
        <KPI label="Đơn / khách" value={(funnel.orders / (funnel.buyers || 1)).toFixed(1).replace('.', ',')} sub="Tần suất mua lại" />
        <KPI label="Tỷ lệ hủy / hoàn" value={fmtPct(cancelRate)} d={-0.004} sub="Ngưỡng an toàn < 2,5%" />
        <KPI label="Ngành hàng dẫn đầu" value={byCategory[0]?.category || '—'} sub={fmtVND(byCategory[0]?.revenue || 0)} />
      </div>

      <div className="grid g-two">
        <Card title="Giá trị trung bình / đơn theo ngày" sub="AOV trend">
          <ChartBox height={240} config={{
            type: 'line',
            data: {
              labels: series.map((s) => s.date.slice(5).split('-').reverse().join('/')),
              datasets: [{ data: aovSeries, borderColor: '#EE4D2D', backgroundColor: 'rgba(238,77,45,.12)', fill: true, tension: .38, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 5 }],
            },
            options: {
              responsive: true, maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' AOV: ' + fmtVND(c.raw) } } },
              scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => fmtVND(v) } } },
            },
          }} />
        </Card>
        <Card title="Phễu chuyển đổi" sub="Lượt xem → khách mua → đơn hàng">
          {[
            ['Lượt truy cập', funnel.visits, 100],
            ['Khách mua', funnel.buyers, buyerConv * 100],
            ['Đơn hàng', funnel.orders, conv * 100],
          ].map(([label, val, pct], i) => (
            <div className="funnel-step" key={i}>
              <div className="funnel-bar" style={{ width: Math.max(24, pct) + '%' }}>{fmtNum(val)}</div>
              <div className="funnel-meta"><b>{label}</b>{i > 0 ? pct.toFixed(2).replace('.', ',') + '% lượt xem' : 'Điểm vào'}</div>
            </div>
          ))}
          <div style={{ marginTop: 14, padding: '10px 13px', background: '#F7F8FA', borderRadius: 10, fontSize: 12.5, color: 'var(--ink-2)' }}>
            Chuyển đổi hiện tại <b>{fmtPct(conv)}</b> — cao hơn mức trung bình ngành mỹ phẩm trên sàn (~2,6%).
          </div>
        </Card>
      </div>

      <div className="grid g-three">
        <Card title="Doanh thu theo ngành hàng">
          <ChartBox height={220} config={{
            type: 'doughnut',
            data: { labels: byCategory.map((c) => c.category), datasets: [{ data: byCategory.map((c) => c.revenue), backgroundColor: ['#EE4D2D', '#131C26', '#F5A623', '#0E8A6B', '#2563AE', '#8B97A3'], borderWidth: 3, borderColor: '#fff' }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, padding: 8, font: { size: 11 } } }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' ' + fmtVND(c.raw) } } } },
          }} />
        </Card>
        <Card title="Phương thức thanh toán">
          <ChartBox height={220} config={{
            type: 'pie',
            data: { labels: byPayment.map((p) => p.payment_method), datasets: [{ data: byPayment.map((p) => p.n), backgroundColor: ['#EE4D2D', '#F5744F', '#131C26', '#8B97A3'], borderWidth: 3, borderColor: '#fff' }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, padding: 8, font: { size: 11 } } }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' ' + fmtNum(c.raw) + ' đơn' } } } },
          }} />
        </Card>
        <Card title="Đơn vị vận chuyển" sub="Đơn đã giao / đang giao">
          <ChartBox height={220} config={{
            type: 'bar',
            data: { labels: byCarrier.map((c) => c.shipping_carrier), datasets: [{ data: byCarrier.map((c) => c.n), backgroundColor: '#EE4D2D', borderRadius: 6, barThickness: 18 }] },
            options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' ' + fmtNum(c.raw) + ' đơn' } } }, scales: { x: { border: { display: false }, grid: { color: '#F0F2F5' } }, y: { grid: { display: false } } } },
          }} />
        </Card>
      </div>
    </>
  );
}
