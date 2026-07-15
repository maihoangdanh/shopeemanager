import { useApi, Card, KPI, Tag, ChartBox, Loading, fmtVND, fmtFull, TOOLTIP } from '../components/ui';

const T_LABEL = { ESCROW: ['Quyết toán đơn', 'ok'], WITHDRAWAL: ['Rút tiền', 'info'], ADS_CHARGE: ['Phí quảng cáo', 'low'], ADJUSTMENT: ['Điều chỉnh', 'muted'] };

export default function Finance() {
  const { data, loading } = useApi('/finance', []);
  if (loading || !data) return <Loading />;
  const { tx, balance, pending, escrow30, adsSpend } = data;
  const escrowTotal = escrow30.reduce((a, b) => a + b.amt, 0);

  return (
    <>
      <div className="page-head"><h1>Doanh thu &amp; Ví</h1><p>Số dư ví Shopee, quyết toán và lịch sử giao dịch</p></div>

      <div className="kpi-grid">
        <KPI hero label="Số dư ví hiện tại" value={fmtVND(balance)} sub={fmtFull(balance)} />
        <KPI label="Chờ quyết toán" value={fmtVND(pending)} sub="Đơn đã giao chờ đối soát" />
        <KPI label="Quyết toán 30 ngày" value={fmtVND(escrowTotal)} sub={`${escrow30.length} đợt quyết toán`} />
        <KPI label="Phí Ads 30 ngày" value={fmtVND(adsSpend)} sub="Trừ trực tiếp từ ví" />
        <KPI label="Thực nhận / GMV" value="91,2%" sub="Sau phí sàn + vận chuyển" />
      </div>

      <div className="grid g-two">
        <Card title="Dòng tiền quyết toán 30 ngày" sub="Tiền về ví theo ngày">
          <ChartBox height={250} config={{
            type: 'bar',
            data: {
              labels: escrow30.map((e) => e.d.slice(5).split('-').reverse().join('/')),
              datasets: [{ data: escrow30.map((e) => e.amt), backgroundColor: '#0E8A6B', borderRadius: 5, barThickness: 12 }],
            },
            options: {
              responsive: true, maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ' Quyết toán: ' + fmtFull(c.raw) } } },
              scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { border: { display: false }, grid: { color: '#F0F2F5' }, ticks: { callback: (v) => fmtVND(v) } } },
            },
          }} />
        </Card>
        <Card title="Cơ cấu khấu trừ" sub="Ước tính trên mỗi đơn hoàn tất">
          {[
            ['Giá bán (GMV)', 100, '#131C26'],
            ['Phí cố định sàn', -4, '#EE4D2D'],
            ['Phí thanh toán', -2.5, '#F5744F'],
            ['Phí dịch vụ (Freeship Xtra…)', -2.3, '#F5A623'],
            ['Thực nhận', 91.2, '#0E8A6B'],
          ].map(([label, pct, color], i) => (
            <div className="r-row" key={i} style={{ marginBottom: 10 }}>
              <span style={{ width: 180, fontSize: 12.5 }}>{label}</span>
              <div className="r-track"><div style={{ height: '100%', borderRadius: 5, width: Math.abs(pct) + '%', background: color }} /></div>
              <div className="r-pct" style={{ width: 52 }}>{pct > 0 ? '' : '−'}{Math.abs(pct).toFixed(1).replace('.', ',')}%</div>
            </div>
          ))}
          <div style={{ marginTop: 12, padding: '10px 13px', background: '#F7F8FA', borderRadius: 10, fontSize: 12.5, color: 'var(--ink-2)' }}>
            Nối API <b>payment/get_escrow_detail</b> để lấy số khấu trừ chính xác từng đơn thay vì ước tính.
          </div>
        </Card>
      </div>

      <Card title="Lịch sử giao dịch" sub="40 giao dịch gần nhất">
        <table>
          <thead><tr><th>Loại</th><th>Nội dung</th><th>Trạng thái</th><th>Thời gian</th><th className="num">Số tiền</th></tr></thead>
          <tbody>
            {tx.map((t) => {
              const [l, k] = T_LABEL[t.type] || [t.type, 'muted'];
              return (
                <tr key={t.id}>
                  <td><Tag kind={k}>{l}</Tag></td>
                  <td>{t.description}</td>
                  <td><Tag kind={t.status === 'PENDING' ? 'low' : 'ok'}>{t.status === 'PENDING' ? 'Đang xử lý' : 'Hoàn tất'}</Tag></td>
                  <td style={{ color: 'var(--ink-3)', fontSize: 12 }}>{new Date(t.create_time * 1000).toLocaleDateString('vi-VN')}</td>
                  <td className="num" style={{ color: t.amount >= 0 ? 'var(--pos)' : 'var(--neg)', fontWeight: 600 }}>
                    {t.amount >= 0 ? '+' : ''}{fmtFull(t.amount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
