import { useEffect, useState } from 'react';
import { useApi, Card, KPI, Tag, Loading, Empty, fmtVND, fmtNum, fmtDate } from '../components/ui';

const S_LABEL = { ONGOING: ['Đang diễn ra', 'ok'], UPCOMING: ['Sắp diễn ra', 'info'], ENDED: ['Đã kết thúc', 'muted'] };

function Countdown({ to }) {
  const [left, setLeft] = useState(to - Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setLeft(to - Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, [to]);
  if (left <= 0) return <span className="countdown">Đã kết thúc</span>;
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return <span className="countdown">{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</span>;
}

export default function FlashSale() {
  const { data, loading } = useApi('/flash-sales', []);
  if (loading || !data) return <Loading />;
  const rows = data.rows;
  if (!rows.length) return <Empty>Chưa đăng ký khung Flash Sale nào.</Empty>;

  const ongoing = rows.find((f) => f.status === 'ONGOING');
  const ended = rows.filter((f) => f.status === 'ENDED');
  const totalGMV = ended.reduce((a, b) => a + b.gmv, 0) + (ongoing?.gmv || 0);

  return (
    <>
      <div className="page-head"><h1>Flash Sale</h1><p>Các khung giờ Flash Sale shop đã đăng ký</p></div>

      <div className="kpi-grid">
        <KPI hero label="GMV từ Flash Sale" value={fmtVND(totalGMV)} sub={`${rows.length} khung đã đăng ký`} />
        <KPI label="Đang diễn ra" value={rows.filter((f) => f.status === 'ONGOING').length} />
        <KPI label="Sắp diễn ra" value={rows.filter((f) => f.status === 'UPCOMING').length} />
        <KPI label="Đơn từ Flash Sale" value={fmtNum(rows.reduce((a, b) => a + b.orders, 0))} />
        <KPI label="GMV / khung đã chạy" value={fmtVND(ended.length ? Math.round(totalGMV / (ended.length + (ongoing ? 1 : 0))) : 0)} />
      </div>

      {ongoing && (
        <Card style={{ background: 'linear-gradient(135deg,#1B2430,#131C26)', border: 'none', color: '#fff', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 30 }}>⚡</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '.08em', color: '#8B97A3', fontWeight: 600 }}>Đang diễn ra</div>
              <div style={{ fontSize: 17, fontWeight: 800 }}>{ongoing.name}</div>
              <div style={{ fontSize: 12.5, color: '#8B97A3' }}>{ongoing.item_count} sản phẩm · {fmtNum(ongoing.orders)} đơn · GMV {fmtVND(ongoing.gmv)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11.5, color: '#8B97A3' }}>Kết thúc sau</div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 26, fontWeight: 600 }}><Countdown to={ongoing.end_time} /></div>
            </div>
          </div>
        </Card>
      )}

      <Card title="Tất cả khung Flash Sale">
        <table>
          <thead><tr><th>Khung</th><th>Trạng thái</th><th>Bắt đầu</th><th>Kết thúc</th><th className="num">SP tham gia</th><th className="num">Đơn</th><th className="num">GMV</th></tr></thead>
          <tbody>
            {rows.map((f) => {
              const [l, k] = S_LABEL[f.status];
              return (
                <tr key={f.id}>
                  <td><b style={{ fontSize: 13 }}>{f.name}</b></td>
                  <td><Tag kind={k}>{l}</Tag></td>
                  <td style={{ color: 'var(--ink-3)', fontSize: 12 }}>{fmtDate(f.start_time)}</td>
                  <td style={{ color: 'var(--ink-3)', fontSize: 12 }}>{f.status === 'ONGOING' ? <Countdown to={f.end_time} /> : fmtDate(f.end_time)}</td>
                  <td className="num">{f.item_count}</td>
                  <td className="num">{f.orders ? fmtNum(f.orders) : '—'}</td>
                  <td className="num"><b>{f.gmv ? fmtVND(f.gmv) : '—'}</b></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
