import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

Chart.defaults.font.family = "'Be Vietnam Pro', sans-serif";
Chart.defaults.font.size = 11.5;
Chart.defaults.color = '#8B97A3';

/* ---------- API ---------- */
export async function api(path, opts) {
  const res = await fetch('/api' + path, opts);
  if (!res.ok) throw new Error((await res.json()).error || 'Lỗi API');
  return res.json();
}

export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api(path)
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => (alive = false);
  }, deps); // eslint-disable-line
  return { data, loading, error };
}

/* ---------- FORMAT ---------- */
export const fmtVND = (v) =>
  v >= 1e9 ? (v / 1e9).toFixed(2).replace('.', ',') + ' tỷ'
  : v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' tr'
  : (v || 0).toLocaleString('vi-VN') + ' ₫';
export const fmtFull = (v) => (v || 0).toLocaleString('vi-VN') + ' ₫';
export const fmtNum = (v) => (v || 0).toLocaleString('vi-VN');
export const fmtDate = (epoch) =>
  new Date(epoch * 1000).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const fmtPct = (v, digits = 1) => (v * 100).toFixed(digits).replace('.', ',') + '%';
export const delta = (cur, prev) => (prev ? (cur - prev) / prev : 0);

export const ORDER_STATUS = {
  UNPAID: ['Chờ thanh toán', 'muted'],
  READY_TO_SHIP: ['Chờ lấy hàng', 'low'],
  PROCESSED: ['Đang xử lý', 'info'],
  SHIPPED: ['Đang giao', 'brand'],
  COMPLETED: ['Hoàn tất', 'ok'],
  CANCELLED: ['Đã hủy', 'out'],
  TO_RETURN: ['Trả hàng/hoàn tiền', 'out'],
};

/* ---------- UI ---------- */
export const Card = ({ title, sub, right, children, style }) => (
  <div className="card" style={style}>
    {(title || right) && (
      <div className="card-head">
        <div>{title && <h3>{title}</h3>}{sub && <small>{sub}</small>}</div>
        {right}
      </div>
    )}
    {children}
  </div>
);

export const KPI = ({ label, value, d, sub, hero }) => (
  <div className={'kpi' + (hero ? ' hero' : '')}>
    <div className="kpi-label">{label}</div>
    <div className="kpi-value">{value}</div>
    {d != null && (
      <span className={'kpi-delta ' + (d >= 0 ? 'up' : 'down')}>
        {d >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(d))}
      </span>
    )}
    {sub && <div className="kpi-sub">{sub}</div>}
  </div>
);

export const Tag = ({ kind, children }) => <span className={'tag ' + kind}>{children}</span>;

export const StatusTag = ({ status }) => {
  const [label, kind] = ORDER_STATUS[status] || [status, 'muted'];
  return <Tag kind={kind}>{label}</Tag>;
};

export function ChartBox({ config, height = 260 }) {
  const ref = useRef(null);
  const key = JSON.stringify(config.data.datasets.map((d) => d.data)) + JSON.stringify(config.data.labels);
  useEffect(() => {
    const chart = new Chart(ref.current, config);
    return () => chart.destroy();
  }, [key]); // eslint-disable-line
  return (
    <div className="chart-wrap" style={{ height }}>
      <canvas ref={ref} />
    </div>
  );
}

export const Loading = () => <div className="loading">Đang tải dữ liệu…</div>;
export const Empty = ({ children = 'Không có dữ liệu.' }) => <div className="empty">{children}</div>;

export const TOOLTIP = {
  backgroundColor: '#131C26', padding: 12, cornerRadius: 10, titleFont: { weight: '700' },
};
