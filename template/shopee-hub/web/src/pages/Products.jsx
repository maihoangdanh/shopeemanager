import { useState } from 'react';
import { useApi, Card, Tag, Loading, Empty, fmtFull, fmtVND, fmtNum } from '../components/ui';

export default function Products() {
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [qInput, setQInput] = useState('');
  const { data, loading } = useApi(`/products?filter=${filter}&q=${encodeURIComponent(q)}`, [filter, q]);

  const s = data?.summary;
  return (
    <>
      <div className="page-head"><h1>Sản phẩm</h1><p>Kho hàng đồng bộ từ Shopee — theo dõi tồn kho, giá bán và hiệu suất</p></div>

      <div className="tabs">
        <button className={filter === '' ? 'active' : ''} onClick={() => setFilter('')}>Tất cả {s && <span className="n">{s.total}</span>}</button>
        <button className={filter === 'low' ? 'active' : ''} onClick={() => setFilter('low')}>Sắp hết hàng {s && <span className="n">{s.low}</span>}</button>
        <button className={filter === 'out' ? 'active' : ''} onClick={() => setFilter('out')}>Hết hàng {s && <span className="n">{s.out}</span>}</button>
        <button className={filter === 'unlist' ? 'active' : ''} onClick={() => setFilter('unlist')}>Đã ẩn {s && <span className="n">{s.unlist}</span>}</button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <span>🔍</span>
          <input placeholder="Tìm tên hoặc SKU…" value={qInput} onChange={(e) => setQInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setQ(qInput)} />
        </div>
        <button className="btn ghost sm" onClick={() => setQ(qInput)}>Tìm kiếm</button>
      </div>

      <Card>
        {loading ? <Loading /> : !data?.rows.length ? <Empty /> : (
          <table>
            <thead><tr><th>Sản phẩm</th><th>Ngành hàng</th><th className="num">Giá bán</th><th className="num">Đã bán</th><th className="num">Lượt xem</th><th className="num">Đánh giá</th><th>Tồn kho</th></tr></thead>
            <tbody>
              {data.rows.map((p) => {
                const st = p.status === 'UNLIST' ? ['muted', 'Đã ẩn'] : p.stock === 0 ? ['out', 'Hết hàng'] : p.stock <= 15 ? ['low', 'Sắp hết'] : ['ok', 'Còn hàng'];
                const barColor = p.stock === 0 ? 'var(--neg)' : p.stock <= 15 ? 'var(--warn)' : 'var(--pos)';
                return (
                  <tr key={p.item_id}>
                    <td><div className="prod"><div className="prod-thumb">🧴</div><div><b>{p.name}</b><small>{p.sku}</small></div></div></td>
                    <td><Tag kind="muted">{p.category}</Tag></td>
                    <td className="num">{fmtFull(p.price)}</td>
                    <td className="num"><b>{fmtNum(p.sold)}</b></td>
                    <td className="num">{fmtVND(p.views).replace(' ₫', '')}</td>
                    <td className="num">{p.rating ? p.rating.toFixed(1) + ' ★' : '—'}</td>
                    <td>
                      <span className="stock-bar"><i style={{ width: Math.min(100, p.stock) + '%', background: barColor }} /></span>
                      <Tag kind={st[0]}>{st[1]} · {p.stock}</Tag>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
