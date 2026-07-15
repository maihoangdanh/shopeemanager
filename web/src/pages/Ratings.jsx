import { useState } from 'react';
import { useApi, api, Card, Tag, Loading, Empty, fmtNum } from '../components/ui';

export default function Ratings() {
  const [stars, setStars] = useState('');
  const [unreplied, setUnreplied] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [replying, setReplying] = useState(null);
  const [replyText, setReplyText] = useState('');
  const { data, loading } = useApi(`/reviews?stars=${stars}&unreplied=${unreplied ? 1 : 0}`, [stars, unreplied, refresh]);

  const sendReply = async (id) => {
    if (!replyText.trim()) return;
    await api(`/reviews/${id}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply: replyText }),
    });
    setReplying(null); setReplyText(''); setRefresh((r) => r + 1);
  };

  const total = data ? data.dist.reduce((a, b) => a + b.n, 0) : 0;

  return (
    <>
      <div className="page-head"><h1>Đánh giá Shop</h1><p>Phản hồi trực tiếp — lưu thẳng vào database</p></div>

      <div className="grid g-two">
        <Card>
          <div className="tabs" style={{ marginBottom: 12 }}>
            <button className={stars === '' ? 'active' : ''} onClick={() => setStars('')}>Tất cả</button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button key={s} className={stars === String(s) ? 'active' : ''} onClick={() => setStars(String(s))}>
                {s}★ <span className="n">{data?.dist.find((d) => d.rating === s)?.n || 0}</span>
              </button>
            ))}
            <button className={unreplied ? 'active' : ''} onClick={() => setUnreplied(!unreplied)}>Chưa phản hồi</button>
          </div>

          {loading ? <Loading /> : !data?.rows.length ? <Empty>Không có đánh giá khớp bộ lọc.</Empty> : data.rows.map((r) => (
            <div className="review" key={r.id}>
              <div className="review-head">
                <div className="avatar">{r.buyer[0].toUpperCase()}</div>
                <div>
                  <b style={{ fontSize: 13 }}>{r.buyer}</b>
                  <div className="stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                </div>
                <span style={{ marginLeft: 'auto', color: 'var(--ink-3)', fontSize: 11.5 }}>
                  {new Date(r.create_time * 1000).toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 4 }}>{r.item_name}</div>
              <div style={{ fontSize: 13.5 }}>{r.comment}</div>
              {r.reply ? (
                <div className="review-reply"><b>Phản hồi của Shop:</b> {r.reply}</div>
              ) : replying === r.id ? (
                <div className="reply-box">
                  <input autoFocus value={replyText} onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendReply(r.id)}
                    placeholder="Viết phản hồi cho khách…" />
                  <button className="btn sm" onClick={() => sendReply(r.id)}>Gửi</button>
                  <button className="btn ghost sm" onClick={() => setReplying(null)}>Hủy</button>
                </div>
              ) : (
                <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => { setReplying(r.id); setReplyText(''); }}>
                  Phản hồi
                </button>
              )}
            </div>
          ))}
        </Card>

        <div>
          <Card title="Tổng quan đánh giá">
            <div className="rating-big">
              <b>{data ? data.avg.toFixed(1).replace('.', ',') : '—'}</b>
              <span>★★★★★</span>
              <small>{fmtNum(total)} đánh giá</small>
            </div>
            {[5, 4, 3, 2, 1].map((star) => {
              const n = data?.dist.find((d) => d.rating === star)?.n || 0;
              const pct = total ? Math.round((n / total) * 100) : 0;
              return (
                <div className="r-row" key={star}>
                  <span>{star}★</span>
                  <div className="r-track"><div className="r-fill" style={{ width: pct + '%' }} /></div>
                  <div className="r-pct">{pct}%</div>
                </div>
              );
            })}
          </Card>
          <Card style={{ marginTop: 14 }} title="Mẹo giữ điểm sao">
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.7 }}>
              Phản hồi đánh giá 1–2★ trong vòng 24 giờ, xin lỗi và mời khách inbox để xử lý riêng. Với đánh giá 4–5★, cảm ơn ngắn gọn giúp tăng tỷ lệ mua lại. <Tag kind="brand">Điểm phản hồi ảnh hưởng hiển thị tìm kiếm</Tag>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
